import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, GestureResponderEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { PageHeader } from '@/components/page-header';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';

type Session = {
  id: string;
  title?: string | null;
  messages: { role: 'user' | 'assistant'; content: string }[];
  updatedAt: string;
};

export default function ChatHistoryScreen() {
  const theme = useTheme();
  const [items, setItems] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      setError(null);
      api<Session[]>('/api/chat/history')
        .then(setItems)
        .catch((err: unknown) =>
          setError(err instanceof Error ? err.message : 'Could not load chat history.'),
        )
        .finally(() => setLoading(false));
    }, []),
  );

  const openSession = (session: Session) => {
    router.replace({ pathname: '/(tabs)/chat', params: { sessionId: session.id } });
  };

  const remove = async (event: GestureResponderEvent, id: string) => {
    event.stopPropagation();
    try {
      await api(`/api/chat/session/${id}`, { method: 'DELETE' });
      setItems((all) => all.filter((item) => item.id !== id));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not delete conversation.';
      Alert.alert('Could not delete', msg);
    }
  };

  return (
    <Screen>
      <PageHeader title="AI chat history" subtitle="Tap a conversation to reopen and continue it" />
      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : error ? (
        <Text style={[styles.empty, { color: theme.danger }]}>{error}</Text>
      ) : items.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textSecondary }]}>No saved conversations yet.</Text>
      ) : (
        items.map((session) => (
          <Pressable
            key={session.id}
            style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => openSession(session)}
          >
            <View style={[styles.icon, { backgroundColor: theme.backgroundElement }]}>
              <Ionicons name="sparkles" size={18} color={theme.primary} />
            </View>
            <View style={styles.content}>
              <Text style={[styles.title, { color: theme.text }]}>
                {session.title || 'Dining conversation'}
              </Text>
              <Text numberOfLines={2} style={[styles.preview, { color: theme.textSecondary }]}>
                {session.messages?.at(-1)?.content}
              </Text>
              <Text style={[styles.date, { color: theme.textSecondary }]}>
                {new Date(session.updatedAt).toLocaleString()}
              </Text>
            </View>
            <View style={styles.actions}>
              <Ionicons name="chevron-forward" size={18} color={theme.primary} />
              <Pressable
                style={styles.deleteButton}
                onPress={(event) => remove(event, session.id)}
                accessibilityLabel="Delete conversation"
              >
                <Ionicons name="trash-outline" size={18} color="#B42318" />
              </Pressable>
            </View>
          </Pressable>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 17, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 11 },
  icon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1 },
  actions: { alignItems: 'center', gap: 7 },
  deleteButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#FDECEC' },
  title: { fontWeight: '800' },
  preview: { fontSize: 12, lineHeight: 17, marginTop: 3 },
  date: { fontSize: 10, marginTop: 5 },
  empty: { textAlign: 'center', padding: 30 },
});
