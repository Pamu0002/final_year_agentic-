import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { ThemeSwitch } from '@/components/theme-switch';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { auth } from '@/lib/firebase';
import { api } from '@/lib/api';

type LoyaltyInfo = {
  points: number;
  tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
};

export default function ProfileScreen() {
  const theme = useTheme();
  const styles = createStyles(theme);
  const { user } = useAuth();
  const [loyalty, setLoyalty] = useState<LoyaltyInfo>({ points: 0, tier: 'BRONZE' });
  const [profile, setProfile] = useState<{ name?: string | null; email?: string; avatarUrl?: string | null } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setProfile(null);
        setLoyalty({ points: 0, tier: 'BRONZE' });
        return;
      }
      api<LoyaltyInfo>('/api/users/me/loyalty')
        .then((data) => setLoyalty(data))
        .catch(() => undefined);
      api<{ name?: string | null; email?: string; avatarUrl?: string | null }>('/api/users/me')
        .then(setProfile)
        .catch(() => undefined);
    }, [user]),
  );

  const rows = [
    { icon: 'heart-outline' as const, label: 'Saved restaurants', route: '/favorites', requiresAuth: true },
    { icon: 'card-outline' as const, label: 'Payment history', route: '/payments', requiresAuth: true },
    { icon: 'calendar-outline' as const, label: 'My Reservations', route: '/(tabs)/reservations', requiresAuth: false },
    { icon: 'options-outline' as const, label: 'Dining preferences', route: '/preferences', requiresAuth: true },
    { icon: 'people-outline' as const, label: 'My waitlists', route: '/waitlists', requiresAuth: true },
    { icon: 'trophy-outline' as const, label: 'Loyalty history', route: '/loyalty', requiresAuth: true },
    { icon: 'notifications-outline' as const, label: 'Notifications', route: '/notifications', requiresAuth: true },
    { icon: 'megaphone-outline' as const, label: 'Offers & promotions', route: '/promotions', requiresAuth: false },
    { icon: 'alert-circle-outline' as const, label: 'Complaints & support', route: '/complaints', requiresAuth: true },
    { icon: 'chatbubbles-outline' as const, label: 'AI chat history', route: '/chat-history', requiresAuth: true },
    { icon: 'create-outline' as const, label: 'Edit profile', route: '/edit-profile', requiresAuth: true },
    { icon: 'storefront-outline' as const, label: 'Register your restaurant', route: '/register-restaurant', requiresAuth: false },
  ];

  const handleRowPress = (route: string, requiresAuth: boolean) => {
    if (requiresAuth && !user) {
      router.push('/sign-in');
      return;
    }
    router.push(route as never);
  };

  return (
    <Screen style={{ paddingHorizontal: 16 }}>
      <View style={{ paddingBottom: 24, gap: 16 }}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
            <Text style={styles.pageTitle}>Profile</Text>
          </View>
          <ThemeSwitch compact />
        </View>

        {/* Profile Card */}
        <View style={styles.profile}>
          <View style={styles.avatar}>
            {profile?.avatarUrl ? (
              <Image source={{ uri: profile.avatarUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>
                {(profile?.name || user?.email || 'A')[0].toUpperCase()}
              </Text>
            )}
          </View>
          <Text style={styles.name}>{user ? profile?.name || user.email : 'Welcome to AgentDine'}</Text>
          <Text style={styles.email}>
            {user ? profile?.email || user.email || 'Signed in' : 'Sign in to sync your bookings and preferences'}
          </Text>

          {/* Loyalty Banner */}
          {user && (
            <Pressable style={styles.loyaltyCard} onPress={() => router.push('/loyalty')}>
              <View style={styles.loyaltyRow}>
                <Ionicons name="trophy" size={20} color={theme.accent} />
                <Text style={styles.loyaltyTitle}>AgentDine Rewards</Text>
              </View>
              <View style={styles.loyaltyRow}>
                <Text style={styles.loyaltyPoints}>{loyalty.points} Points</Text>
                <View style={styles.tierBadge}>
                  <Text style={styles.tierText}>{loyalty.tier}</Text>
                </View>
              </View>
            </Pressable>
          )}

          {!user ? (
            <Pressable style={styles.button} onPress={() => router.push('/sign-in')}>
              <Text style={styles.buttonText}>Sign in or create account</Text>
            </Pressable>
          ) : (
            <Pressable
              style={styles.buttonOut}
              onPress={() =>
                Alert.alert('Sign out?', 'Are you sure you want to log out of your account?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Sign out', style: 'destructive', onPress: () => auth.signOut() },
                ])
              }
            >
              <Text style={styles.buttonTextOut}>Sign out</Text>
            </Pressable>
          )}
        </View>

        <ThemeSwitch />

        {/* Menu Options List */}
        <View style={styles.list}>
          {rows.map((row) => (
            <Pressable
              key={row.label}
              style={styles.row}
              onPress={() => handleRowPress(row.route, row.requiresAuth)}
            >
              <View style={styles.rowIcon}>
                <Ionicons name={row.icon} size={19} color={theme.primary} />
              </View>
              <Text style={styles.rowText}>{row.label}</Text>
              {row.requiresAuth && !user ? (
                <Text style={styles.lockHint}>Sign in</Text>
              ) : null}
              <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
            </Pressable>
          ))}
        </View>

        <Text style={styles.footer}>AgentDine Mobile · Parity Release 2.0</Text>
      </View>
    </Screen>
  );
}

type Palette = ReturnType<typeof useTheme>;

const createStyles = (theme: Palette) =>
  StyleSheet.create({
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
    eyebrow: { color: theme.accent, fontSize: 10, fontWeight: '900', letterSpacing: 1.7 },
    pageTitle: { color: theme.text, fontSize: 31, fontWeight: '800', letterSpacing: -1, marginTop: 3 },
    profile: {
      padding: 24,
      alignItems: 'center',
      backgroundColor: theme.backgroundElement,
      borderRadius: 28,
      gap: 8,
      borderWidth: 1,
      borderColor: theme.border,
    },
    avatar: {
      height: 72,
      width: 72,
      borderRadius: 24,
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: theme.accent,
    },
    avatarText: { color: '#FFFFFF', fontSize: 27, fontWeight: '700' },
    avatarImage: { width: 68, height: 68, borderRadius: 22 },
    name: { fontSize: 21, color: theme.text, fontWeight: '800', marginTop: 5, textAlign: 'center' },
    email: { color: theme.textSecondary, textAlign: 'center', fontSize: 13 },
    loyaltyCard: {
      width: '100%',
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 14,
      marginTop: 8,
      gap: 8,
      borderWidth: 1,
      borderColor: theme.border,
    },
    loyaltyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    loyaltyTitle: { fontSize: 14, fontWeight: '700', color: theme.text },
    loyaltyPoints: { fontSize: 18, fontWeight: '800', color: theme.primary },
    tierBadge: { backgroundColor: theme.backgroundSelected, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    tierText: { fontSize: 11, fontWeight: '800', color: theme.accent },
    button: { marginTop: 10, backgroundColor: theme.primary, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 13 },
    buttonText: { color: '#FFFFFF', fontWeight: '700' },
    buttonOut: {
      marginTop: 10,
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: theme.primary,
      paddingVertical: 10,
      paddingHorizontal: 18,
      borderRadius: 13,
    },
    buttonTextOut: { color: theme.primary, fontWeight: '700' },
    list: {
      backgroundColor: theme.card,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.border,
      overflow: 'hidden',
      marginTop: 2,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    rowIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.backgroundElement,
    },
    rowText: { color: theme.text, fontWeight: '600', fontSize: 15, flex: 1 },
    lockHint: { color: theme.accent, fontSize: 11, fontWeight: '700' },
    footer: { color: theme.textSecondary, textAlign: 'center', fontSize: 12, marginTop: 16 },
  });
