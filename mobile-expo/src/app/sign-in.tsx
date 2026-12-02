import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { api } from '@/lib/api';
import { brand } from '@/constants/brand';
import { useTheme } from '@/hooks/use-theme';
import { GoogleSignIn } from '@/components/google-sign-in';

export default function SignInScreen() {
  const theme = useTheme();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const ensureBackendUser = async (firebaseUid: string, userEmail: string, displayName?: string | null) => {
    await api('/api/auth/register', {
      method: 'POST',
      body: {
        firebaseUid,
        email: userEmail,
        ...(displayName?.trim() ? { name: displayName.trim() } : {}),
      },
    });
  };

  const submit = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      Alert.alert('Error', 'Please enter your email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      Alert.alert('Weak password', 'Please choose a password with at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signin') {
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        // Ensure a corresponding PostgreSQL user exists even if prior registration was interrupted
        await ensureBackendUser(cred.user.uid, cred.user.email ?? trimmedEmail, cred.user.displayName).catch(() => undefined);
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/explore');
        }
      } else {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() }).catch(() => undefined);
        }
        await ensureBackendUser(cred.user.uid, cred.user.email ?? trimmedEmail, name.trim() || undefined);
        router.replace('/onboarding');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Something went wrong. Please try again.';
      Alert.alert(mode === 'signin' ? 'Sign In Failed' : 'Registration Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async () => {
    if (!email.trim()) {
      Alert.alert('Enter your email', 'Type the account email first, then tap Forgot password.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      Alert.alert('Reset email sent', 'Check your inbox and follow the reset link.');
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Could not send reset email.';
      Alert.alert('Could not send reset email', msg);
    }
  };

  return (
    <SafeAreaView style={[styles.page, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Top Dark Banner */}
          <View style={[styles.darkBanner, { backgroundColor: theme.primary }]}>
            <View style={styles.logoRow}>
              <View style={styles.logoIcon}>
                <Ionicons name="restaurant-outline" size={18} color={brand.green} />
              </View>
              <Text style={styles.brandTitle}>AgentDine</Text>
            </View>

            <View style={styles.tagChip}>
              <Ionicons name="sparkles-outline" size={12} color={brand.gold} />
              <Text style={styles.tagText}>Thoughtful dining, from search to seat</Text>
            </View>

            <Text style={styles.bannerHeading}>Your next table is closer than you think.</Text>

            <Text style={styles.bannerCopy}>
              Discover memorable restaurants, reserve in moments, and keep every plan in one calm place.
            </Text>

            <View style={styles.bulletsRow}>
              <View style={styles.bulletItem}>
                <Ionicons name="checkmark-circle" size={14} color={brand.coral} />
                <Text style={styles.bulletText}>Curated restaurants</Text>
              </View>
              <View style={styles.bulletItem}>
                <Ionicons name="checkmark-circle" size={14} color={brand.coral} />
                <Text style={styles.bulletText}>Simple reservations</Text>
              </View>
              <View style={styles.bulletItem}>
                <Ionicons name="checkmark-circle" size={14} color={brand.coral} />
                <Text style={styles.bulletText}>Personal favourites</Text>
              </View>
            </View>
          </View>

          {/* Form Container */}
          <View style={styles.formCard}>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/explore'))}
              style={styles.backLink}
            >
              <Ionicons name="chevron-back" size={16} color={theme.textSecondary} />
              <Text style={[styles.backLinkText, { color: theme.textSecondary }]}>Back to home</Text>
            </Pressable>

            <Text style={[styles.eyebrow, { color: theme.accent }]}>
              {mode === 'signin' ? 'WELCOME BACK' : 'GET STARTED'}
            </Text>
            <Text style={[styles.headingTitle, { color: theme.text }]}>
              {mode === 'signin' ? 'Good to see you again.' : 'Create your account.'}
            </Text>
            <Text style={[styles.subtitleCopy, { color: theme.textSecondary }]}>
              {mode === 'signin'
                ? 'Sign in to manage reservations, saved restaurants, and your personalised recommendations.'
                : 'Create an account to save favorite restaurants and book tables in seconds.'}
            </Text>

            {/* Tab Segment Switcher */}
            <View style={[styles.modeTabs, { backgroundColor: theme.backgroundElement }]}>
              <Pressable
                style={[styles.modeTabBtn, mode === 'signin' && [styles.modeTabActive, { backgroundColor: theme.card }]]}
                onPress={() => setMode('signin')}
              >
                <Text style={[styles.modeTabText, { color: theme.textSecondary }, mode === 'signin' && { color: theme.text, fontWeight: '700' }]}>
                  Sign in
                </Text>
              </Pressable>
              <Pressable
                style={[styles.modeTabBtn, mode === 'signup' && [styles.modeTabActive, { backgroundColor: theme.card }]]}
                onPress={() => setMode('signup')}
              >
                <Text style={[styles.modeTabText, { color: theme.textSecondary }, mode === 'signup' && { color: theme.text, fontWeight: '700' }]}>
                  Create account
                </Text>
              </Pressable>
            </View>

            {/* Social Sign-In */}
            <GoogleSignIn busy={loading} onBusyChange={setLoading} />

            {/* Full Name Input (Sign Up only) */}
            {mode === 'signup' && (
              <>
                <Text style={[styles.inputLabel, { color: theme.text }]}>Full name</Text>
                <View style={[styles.inputWrapper, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <Ionicons name="person-outline" size={18} color={theme.textSecondary} />
                  <TextInput
                    style={[styles.textInput, { color: theme.text }]}
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                    placeholder="Your name"
                    placeholderTextColor={theme.textSecondary}
                  />
                </View>
              </>
            )}

            {/* Email Input */}
            <Text style={[styles.inputLabel, { color: theme.text }]}>Email address</Text>
            <View style={[styles.inputWrapper, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Ionicons name="mail-outline" size={18} color={theme.textSecondary} />
              <TextInput
                style={[styles.textInput, { color: theme.text }]}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="you@example.com"
                placeholderTextColor={theme.textSecondary}
              />
            </View>

            {mode === 'signin' && (
              <Pressable onPress={resetPassword} style={{ alignSelf: 'flex-end' }}>
                <Text style={[styles.forgotText, { color: theme.primary }]}>Forgot password?</Text>
              </Pressable>
            )}

            {/* Password Input */}
            <Text style={[styles.inputLabel, { color: theme.text }]}>Password</Text>
            <View style={[styles.inputWrapper, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Ionicons name="lock-closed-outline" size={18} color={theme.textSecondary} />
              <TextInput
                style={[styles.textInput, { color: theme.text }]}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="••••••••"
                placeholderTextColor={theme.textSecondary}
              />
            </View>

            {/* Primary Action Button */}
            <Pressable style={[styles.submitBtn, { backgroundColor: theme.primary }]} onPress={submit} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>
                  {mode === 'signin' ? 'Sign in' : 'Create account'}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
  darkBanner: {
    padding: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    gap: 12,
  },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: brand.mint, alignItems: 'center', justifyContent: 'center' },
  brandTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
  tagText: { color: '#D4B57D', fontSize: 11, fontWeight: '600' },
  bannerHeading: { fontSize: 28, lineHeight: 34, color: '#FFFFFF', fontWeight: '800', letterSpacing: -0.6 },
  bannerCopy: { color: '#F1E7D8', fontSize: 14, lineHeight: 20 },
  bulletsRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', marginTop: 4 },
  bulletItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bulletText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },
  formCard: { padding: 20, gap: 12 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  backLinkText: { fontSize: 13, fontWeight: '600' },
  eyebrow: { fontWeight: '800', fontSize: 11, letterSpacing: 1.2 },
  headingTitle: { fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  subtitleCopy: { fontSize: 13, lineHeight: 19, marginBottom: 8 },
  modeTabs: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    marginBottom: 8,
  },
  modeTabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 9 },
  modeTabActive: { shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4 },
  modeTabText: { fontWeight: '600', fontSize: 13 },
  inputLabel: { fontSize: 13, fontWeight: '700', marginTop: 4 },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
  },
  textInput: { flex: 1, fontSize: 15 },
  submitBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  submitBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  forgotText: { fontWeight: '700', fontSize: 12 },
});
