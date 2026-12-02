import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { PageHeader } from '@/components/page-header';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import type { PaymentHistoryItem } from '@/types/mobile-types';

export default function PaymentsScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const [payments, setPayments] = useState<PaymentHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setPayments([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      api<PaymentHistoryItem[]>('/api/payments/history')
        .then((data) => setPayments(data))
        .catch((err: unknown) =>
          setError(err instanceof Error ? err.message : 'Could not fetch payment history.'),
        )
        .finally(() => setLoading(false));
    }, [user]),
  );

  return (
    <Screen style={{ paddingHorizontal: 16 }}>
      <PageHeader title="Payment History" subtitle="Reservation deposits, receipts and refunds" />

      {!user ? (
        <View style={[styles.emptyContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="card-outline" size={44} color={theme.primary} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>Sign in to view payments</Text>
          <Pressable style={[styles.signInBtn, { backgroundColor: theme.primary }]} onPress={() => router.push('/sign-in')}>
            <Text style={styles.signInBtnText}>Sign in</Text>
          </Pressable>
        </View>
      ) : loading ? (
        <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />
      ) : error ? (
        <View style={[styles.errorCard, { backgroundColor: theme.backgroundElement }]}>
          <Text style={[styles.errorText, { color: theme.text }]}>{error}</Text>
        </View>
      ) : payments.length === 0 ? (
        <View style={[styles.emptyContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="card-outline" size={48} color={theme.primary} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No transaction history</Text>
          <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
            Your reservation deposits and payment receipts will be listed here.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {payments.map((p) => {
            const venueName = p.reservation?.restaurant?.name || 'Reservation Deposit';
            const bookingWhen = p.reservation
              ? `${p.reservation.date.slice(0, 10)} · ${p.reservation.time}`
              : new Date(p.createdAt).toLocaleDateString();
            return (
              <View
                key={p.id}
                style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <View style={[styles.iconContainer, { backgroundColor: theme.backgroundElement }]}>
                  <Ionicons name="receipt-outline" size={22} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.description, { color: theme.text }]}>{venueName}</Text>
                  <Text style={[styles.date, { color: theme.textSecondary }]}>
                    {bookingWhen} · {p.status}
                  </Text>
                  {p.receiptUrl && (
                    <Pressable onPress={() => WebBrowser.openBrowserAsync(p.receiptUrl!)} style={{ marginTop: 4 }}>
                      <Text style={[styles.receiptLink, { color: theme.primary }]}>View receipt →</Text>
                    </Pressable>
                  )}
                </View>
                <Text style={[styles.amount, { color: theme.primary }]}>
                  {p.currency || 'LKR'} {p.amount.toLocaleString()}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10, paddingBottom: 24 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  description: { fontWeight: '700', fontSize: 15 },
  date: { fontSize: 12, marginTop: 2 },
  receiptLink: { fontSize: 12, fontWeight: '700' },
  amount: { fontWeight: '800', fontSize: 15 },
  errorCard: { padding: 16, borderRadius: 12, marginTop: 20 },
  errorText: {},
  emptyContainer: { alignItems: 'center', gap: 10, marginTop: 24, padding: 28, borderRadius: 20, borderWidth: 1 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptySubtitle: { textAlign: 'center', lineHeight: 20 },
  signInBtn: { marginTop: 8, paddingVertical: 11, paddingHorizontal: 22, borderRadius: 12 },
  signInBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
