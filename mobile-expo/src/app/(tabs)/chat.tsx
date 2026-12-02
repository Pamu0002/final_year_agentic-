import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Screen } from '@/components/screen';
import { brand } from '@/constants/brand';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import type { DiningPreferences } from '@/types/mobile-types';

type RecommendationCard = {
  id?: string;
  restaurantId?: string;
  name?: string;
  area?: string;
  cuisine?: string;
  price?: number;
};

type Message = {
  id: number;
  from: 'user' | 'assistant';
  text: string;
  recommendations?: RecommendationCard[];
  guestLimitReached?: boolean;
};

type SavedChatSession = {
  id: string;
  title?: string | null;
  messages: { role: 'user' | 'assistant'; content: string }[];
};

const paymentUrlFrom = (text: string) =>
  text.match(/Payment link:\s*(https?:\/\/\S+)/i)?.[1] ??
  text.match(/https:\/\/checkout\.stripe\.com\/\S+/)?.[0];

const WELCOME_MESSAGE: Message = {
  id: 1,
  from: 'assistant',
  text: "Hello! I'm your AgentDine AI assistant. What are you craving today, or what occasion are you planning for?",
};

export default function ChatScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const { sessionId: requestedSessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const scrollRef = useRef<ScrollView>(null);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(() => Crypto.randomUUID());
  const [loadedSessionId, setLoadedSessionId] = useState<string | null>(null);
  const [resuming, setResuming] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [savedPreferences, setSavedPreferences] = useState<Partial<DiningPreferences>>({});

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setSavedPreferences({});
        return;
      }
      api<Partial<DiningPreferences>>('/api/users/me/preferences')
        .then(setSavedPreferences)
        .catch(() => undefined);
    }, [user]),
  );

  useEffect(() => {
    if (!user || !requestedSessionId || loadedSessionId === requestedSessionId) return;
    let active = true;
    setResuming(true);
    setResumeError(null);
    api<SavedChatSession[]>('/api/chat/history')
      .then((sessions) => {
        if (!active) return;
        const saved = sessions.find((item) => item.id === requestedSessionId);
        if (!saved) throw new Error('This saved conversation is no longer available.');
        const restored = Array.isArray(saved.messages)
          ? saved.messages
              .filter(
                (message) =>
                  (message.role === 'user' || message.role === 'assistant') &&
                  typeof message.content === 'string' &&
                  message.content.trim().length > 0,
              )
              .map(
                (message, index) =>
                  ({ id: index + 1, from: message.role, text: message.content }) satisfies Message,
              )
          : [];
        setMessages(
          restored.length > 0
            ? restored
            : [{ id: 1, from: 'assistant', text: 'Continue your dining conversation whenever you are ready.' }],
        );
        setSessionId(saved.id);
        setLoadedSessionId(saved.id);
      })
      .catch((error: Error) => active && setResumeError(error.message))
      .finally(() => active && setResuming(false));
    return () => {
      active = false;
    };
  }, [loadedSessionId, requestedSessionId, user]);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, loading]);

  const startNewConversation = () => {
    setSessionId(Crypto.randomUUID());
    setLoadedSessionId(null);
    setResumeError(null);
    setMessages([WELCOME_MESSAGE]);
    router.replace('/(tabs)/chat');
  };

  const userCuisines: string[] = Array.isArray(savedPreferences?.cuisines) ? savedPreferences.cuisines : [];
  const userDietary: string[] = Array.isArray(savedPreferences?.dietaryRestrictions)
    ? savedPreferences.dietaryRestrictions
    : [];
  const userBudget: string | undefined = savedPreferences?.budgetPreference;

  const dynamicSuggestions = (() => {
    const list: string[] = [];
    if (userCuisines.length > 0) {
      list.push(`Top ${userCuisines.slice(0, 2).join(' & ')} spots`);
    } else {
      list.push('Romantic dinner spots in Colombo');
    }

    if (userDietary.length > 0) {
      list.push(`${userDietary.join(', ')} friendly dining`);
    } else {
      list.push('Best vegetarian restaurants nearby');
    }

    if (userBudget) {
      const budgetStr =
        userBudget === 'BUDGET'
          ? 'budget-friendly'
          : userBudget === 'FINE_DINING'
            ? 'fine dining'
            : userBudget.toLowerCase();
      list.push(`Best ${budgetStr} places`);
    } else {
      list.push('Family dining under LKR 3000');
    }

    list.push('Where to get fresh seafood tonight?');
    return list;
  })();

  const send = async (customText?: string) => {
    const text = (customText || input).trim();
    if (!text || loading || resuming) return;

    const history = messages
      .filter((message) => message.text.trim().length > 0)
      .map((message) => ({ role: message.from, content: message.text }));

    setMessages((current) => [...current, { id: Date.now(), from: 'user', text }]);
    if (!customText) setInput('');
    setLoading(true);

    try {
      const response = await api<{ message: string; data?: unknown; guest_limit_reached?: boolean }>(
        user ? '/api/chat/message' : '/api/chat/guest',
        {
          method: 'POST',
          body: { message: text, sessionId, history },
        },
      );

      // Only show clickable restaurant cards for items that carry a valid restaurant ID
      const recs = Array.isArray(response.data)
        ? (response.data as RecommendationCard[]).filter(
            (item) => Boolean((item?.id || item?.restaurantId) && item?.name && item?.area),
          )
        : undefined;

      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          from: 'assistant',
          text: response.message || "Here's what I found for you!",
          recommendations: recs && recs.length > 0 ? recs : undefined,
          guestLimitReached: Boolean(response.guest_limit_reached),
        },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          from: 'assistant',
          text: 'Sorry, I ran into an error connecting to the AI dining engine. ' + msg,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll={false} style={styles.screenWrap}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        {/* Header */}
        <View style={styles.heading}>
          <View style={[styles.aiIcon, { backgroundColor: theme.primary }]}>
            <Ionicons name="sparkles" size={20} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>AI Dining Assistant</Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {user ? 'Personalized suggestions with saved history' : 'Guest mode · 3 free messages'}
            </Text>
          </View>
          {loadedSessionId && (
            <Pressable
              style={[styles.headerAction, { backgroundColor: theme.backgroundElement }]}
              onPress={startNewConversation}
              accessibilityLabel="Start a new conversation"
            >
              <Ionicons name="add" size={21} color={theme.primary} />
            </Pressable>
          )}
          {user && (
            <Pressable
              style={[styles.headerAction, { backgroundColor: theme.backgroundElement }]}
              onPress={() => router.push('/chat-history')}
              accessibilityLabel="Open chat history"
            >
              <Ionicons name="time-outline" size={23} color={theme.primary} />
            </Pressable>
          )}
        </View>

        {/* Connection Notice */}
        <View style={[styles.notice, { backgroundColor: theme.backgroundElement }]}>
          <Ionicons name="checkmark-circle-outline" size={16} color={theme.primary} />
          <Text style={[styles.noticeText, { color: theme.primary }]}>
            {loadedSessionId
              ? 'Saved conversation restored · new replies will continue here'
              : user
                ? 'AI Concierge: Active & saving this chat'
                : 'Try AI without an account'}
          </Text>
        </View>

        {resumeError && <Text style={styles.resumeError}>{resumeError}</Text>}

        {!user && (
          <Pressable style={styles.guestBanner} onPress={() => router.push('/sign-in')}>
            <Text style={styles.guestText}>
              Sign in for unlimited chat and personalised recommendations →
            </Text>
          </Pressable>
        )}

        {/* Suggestion Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.suggestionScroll}
          contentContainerStyle={styles.suggestionContainer}
        >
          {dynamicSuggestions.map((suggestion) => (
            <Pressable
              key={suggestion}
              style={[styles.suggestionChip, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={() => send(suggestion)}
              disabled={loading}
            >
              <Ionicons name="compass-outline" size={14} color={theme.primary} />
              <Text style={[styles.suggestionText, { color: theme.text }]}>{suggestion}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Messages List */}
        <ScrollView
          ref={scrollRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messages}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {resuming ? (
            <View style={styles.resumeLoading}>
              <ActivityIndicator color={theme.primary} />
              <Text style={[styles.bubbleText, { color: theme.text }]}>Restoring conversation…</Text>
            </View>
          ) : (
            messages.map((message) => {
              const payUrl = message.from === 'assistant' ? paymentUrlFrom(message.text) : undefined;
              return (
                <View
                  key={message.id}
                  style={[
                    styles.bubble,
                    message.from === 'user'
                      ? [styles.userBubble, { backgroundColor: theme.primary }]
                      : [styles.aiBubble, { backgroundColor: theme.card, borderColor: theme.border }],
                  ]}
                >
                  <Text
                    style={[
                      styles.bubbleText,
                      { color: message.from === 'user' ? theme.onPrimary : theme.text },
                    ]}
                  >
                    {message.text}
                  </Text>

                  {message.guestLimitReached && (
                    <Pressable
                      style={[styles.paymentAction, { backgroundColor: theme.primary }]}
                      onPress={() => router.push('/sign-in')}
                    >
                      <Ionicons name="log-in-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.paymentActionText}>Sign in to continue</Text>
                    </Pressable>
                  )}

                  {payUrl && (
                    <Pressable
                      style={[styles.paymentAction, { backgroundColor: theme.primary }]}
                      onPress={() => WebBrowser.openBrowserAsync(payUrl)}
                    >
                      <Ionicons name="card-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.paymentActionText}>Open secure payment</Text>
                    </Pressable>
                  )}

                  {message.recommendations && message.recommendations.length > 0 && (
                    <View style={styles.recsContainer}>
                      {message.recommendations.map((rec, idx) => {
                        const targetId = rec.id ?? rec.restaurantId;
                        if (!targetId) return null;
                        return (
                          <Pressable
                            key={`${targetId}-${idx}`}
                            style={[
                              styles.recCard,
                              { backgroundColor: theme.background, borderColor: theme.border },
                            ]}
                            onPress={() => router.push(`/restaurant/${targetId}` as never)}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.recName, { color: theme.text }]}>{rec.name}</Text>
                              <Text style={[styles.recArea, { color: theme.textSecondary }]}>
                                {rec.area}
                              </Text>
                            </View>
                            <Text style={[styles.recAction, { color: theme.primary }]}>Book →</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })
          )}

          {loading && (
            <View
              style={[
                styles.bubble,
                styles.aiBubble,
                {
                  flexDirection: 'row',
                  gap: 8,
                  alignItems: 'center',
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                },
              ]}
            >
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.bubbleText, { color: theme.text }]}>
                Finding top recommendations...
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Composer */}
        <View style={[styles.composer, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <TextInput
            style={[styles.input, { color: theme.text }]}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => send()}
            returnKeyType="send"
            placeholder="Ask about restaurants, menus, or tables..."
            placeholderTextColor={theme.textSecondary}
            selectionColor={theme.primary}
            cursorColor={theme.primary}
            editable={!loading && !resuming}
          />
          <Pressable
            style={[
              styles.send,
              { backgroundColor: theme.primary, opacity: loading || resuming || !input.trim() ? 0.5 : 1 },
            ]}
            onPress={() => send()}
            disabled={loading || resuming || !input.trim()}
          >
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenWrap: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: Platform.OS === 'ios' ? 96 : 86 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 8 },
  aiIcon: { width: 42, height: 42, borderRadius: 21, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700' },
  subtitle: { fontSize: 13, marginTop: 1 },
  headerAction: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  notice: {
    flexDirection: 'row',
    gap: 6,
    padding: 8,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 8,
  },
  noticeText: { fontSize: 12, fontWeight: '600', flex: 1 },
  resumeError: { color: '#B42318', backgroundColor: '#FDECEC', borderRadius: 10, padding: 10, fontSize: 12, marginBottom: 8 },
  resumeLoading: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 9, padding: 18 },
  guestBanner: { backgroundColor: brand.greenDark, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 11, marginBottom: 8 },
  guestText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  suggestionScroll: { maxHeight: 38, marginBottom: 8 },
  suggestionContainer: { gap: 8, paddingRight: 16 },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
  suggestionText: { fontSize: 12, fontWeight: '600' },
  messagesContainer: { flex: 1 },
  messages: { gap: 12, paddingBottom: 16 },
  bubble: { padding: 14, borderRadius: 18, maxWidth: '88%' },
  aiBubble: { borderWidth: 1, alignSelf: 'flex-start' },
  userBubble: { alignSelf: 'flex-end' },
  bubbleText: { fontSize: 15, lineHeight: 22 },
  recsContainer: { marginTop: 10, gap: 6 },
  recCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  recName: { fontWeight: '700', fontSize: 13 },
  recArea: { fontSize: 11 },
  recAction: { fontWeight: '700', fontSize: 12 },
  paymentAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 11,
    paddingVertical: 10,
    marginTop: 10,
  },
  paymentActionText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  composer: {
    borderWidth: 1,
    padding: 6,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  input: { flex: 1, height: 42, paddingHorizontal: 10, fontSize: 14 },
  send: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
