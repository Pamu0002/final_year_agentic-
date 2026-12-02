import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { PageHeader } from '@/components/page-header';
import { brand } from '@/constants/brand';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import type { LoyaltyAccount, LoyaltyTransaction } from '@/types/mobile-types';

export default function LoyaltyScreen() {
  const theme = useTheme();
  const [account, setAccount] = useState<LoyaltyAccount | null>(null);
  const [history, setHistory] = useState<LoyaltyTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      setError(null);
      Promise.all([
        api<LoyaltyAccount>('/api/users/me/loyalty'),
        api<LoyaltyTransaction[]>('/api/users/me/loyalty/history'),
      ])
        .then(([a, h]) => {
          setAccount(a);
          setHistory(h);
        })
        .catch((err: unknown) =>
          setError(err instanceof Error ? err.message : 'Could not load loyalty points.'),
        )
        .finally(() => setLoading(false));
    }, []),
  );

  return (
    <Screen>
      <PageHeader title="AgentDine Rewards" subtitle="Earn points from payments, visits and reviews" />
      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : error ? (
        <Text style={[styles.empty, { color: theme.danger }]}>{error}</Text>
      ) : (
        <>
          <View style={styles.hero}>
            <Ionicons name="trophy" size={32} color={brand.gold} />
            <Text style={styles.points}>{account?.points ?? 0}</Text>
            <Text style={styles.caption}>AVAILABLE POINTS</Text>
            <View style={styles.tier}>
              <Text style={styles.tierText}>{account?.tier ?? 'BRONZE'} MEMBER</Text>
            </View>
            <Text style={styles.earned}>{account?.totalEarned ?? 0} points earned in total</Text>
          </View>

          <Text style={[styles.section, { color: theme.accent }]}>POINT HISTORY</Text>
          {history.length === 0 ? (
            <Text style={[styles.empty, { color: theme.textSecondary }]}>
              Your rewards activity will appear here.
            </Text>
          ) : (
            history.map((item) => (
              <View
                key={item.id}
                style={[styles.item, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <View style={[styles.itemIcon, { backgroundColor: theme.backgroundElement }]}>
                  <Ionicons
                    name={item.points >= 0 ? 'arrow-up' : 'arrow-down'}
                    size={18}
                    color={item.points >= 0 ? theme.primary : '#B42318'}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { color: theme.text }]}>{item.description}</Text>
                  <Text style={[styles.date, { color: theme.textSecondary }]}>
                    {new Date(item.createdAt).toLocaleDateString()}
                  </Text>
                </View>
                <Text style={[styles.delta, { color: item.points >= 0 ? theme.primary : '#B42318' }]}>
                  {item.points >= 0 ? '+' : ''}
                  {item.points}
                </Text>
              </View>
            ))
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: brand.greenDark, borderRadius: 24, padding: 24, alignItems: 'center' },
  points: { color: '#FFF', fontSize: 44, fontWeight: '900', marginTop: 6 },
  caption: { color: '#DCC08E', fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
  tier: { backgroundColor: 'rgba(255,255,255,.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,.2)', paddingHorizontal: 13, paddingVertical: 6, borderRadius: 99, marginTop: 14 },
  tierText: { color: '#FFF', fontWeight: '800', fontSize: 11 },
  earned: { color: 'rgba(255,255,255,.65)', fontSize: 12, marginTop: 10 },
  section: { fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  item: { borderWidth: 1, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 11 },
  itemIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontWeight: '700' },
  date: { fontSize: 11, marginTop: 2 },
  delta: { fontWeight: '900', fontSize: 16 },
  empty: { textAlign: 'center', padding: 20 },
});
