import { Ionicons } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { useEffect } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { auth } from '@/lib/firebase';

WebBrowser.maybeCompleteAuthSession();

type Props = {
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
};

const googleClientIds = {
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim(),
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim(),
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim(),
};

export function GoogleSignIn(props: Props) {
  const clientId = Platform.select({
    ios: googleClientIds.iosClientId,
    android: googleClientIds.androidClientId,
    web: googleClientIds.webClientId,
  });
  const isExpoGo = Platform.OS !== 'web' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

  // The provider throws during render without this platform's ID. Keep its
  // hooks in a separate component so email login never depends on OAuth setup.
  if (!clientId || isExpoGo) return null;

  return <ConfiguredGoogleSignIn {...props} />;
}

function ConfiguredGoogleSignIn({ busy, onBusyChange }: Props) {
  const theme = useTheme();
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest(googleClientIds);

  useEffect(() => {
    if (response?.type === 'error') {
      Alert.alert('Google sign-in failed', 'Please try again or sign in with your email.');
      return;
    }
    if (response?.type !== 'success') return;
    const idToken = response.authentication?.idToken ?? response.params.id_token;
    if (!idToken) {
      Alert.alert('Google sign-in failed', 'Please try again or sign in with your email.');
      return;
    }

    onBusyChange(true);
    signInWithCredential(auth, GoogleAuthProvider.credential(idToken))
      .then(async ({ user }) => {
        await api('/api/auth/register', {
          method: 'POST',
          body: { firebaseUid: user.uid, email: user.email ?? '', name: user.displayName ?? undefined },
        });
        router.replace('/(tabs)/explore');
      })
      .catch((error: Error) => Alert.alert('Google sign-in failed', error.message))
      .finally(() => onBusyChange(false));
  }, [onBusyChange, response]);

  const signIn = async () => {
    try {
      await promptAsync();
    } catch {
      Alert.alert('Google sign-in unavailable', 'Please try again or sign in with your email.');
    }
  };

  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        disabled={busy || !request}
        onPress={signIn}
        style={[styles.button, { backgroundColor: theme.card, borderColor: theme.border, opacity: busy || !request ? 0.5 : 1 }]}
      >
        <Ionicons name="logo-google" size={18} color="#EA4335" />
        <Text style={[styles.buttonText, { color: theme.text }]}>Continue with Google</Text>
      </Pressable>
      <View style={styles.divider}>
        <View style={[styles.line, { backgroundColor: theme.border }]} />
        <Text style={[styles.dividerText, { color: theme.textSecondary }]}>OR CONTINUE WITH EMAIL</Text>
        <View style={[styles.line, { backgroundColor: theme.border }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, paddingVertical: 12, borderRadius: 14 },
  buttonText: { fontWeight: '700', fontSize: 14 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 8 },
  line: { flex: 1, height: 1 },
  dividerText: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
});
