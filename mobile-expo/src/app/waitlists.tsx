import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { PageHeader } from '@/components/page-header';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import type { WaitlistEntry } from '@/types/mobile-types';

export default function WaitlistsScreen() {
  const theme = useTheme();
  const [items, setItems] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      setError(null);
      api<WaitlistEntry[]>('/api/waitlist')
        .then(setItems)
        .catch((err: unknown) =>
          setError(err instanceof Error ? err.message : 'Could not load waitlists.'),
        )
        .finally(() => setLoading(false));
    }, []),
  );

  const leave = async (id: string) => {
    try {
      await api(`/api/waitlist/${id}`, { method: 'DELETE' });
      setItems((all) => all.filter((item) => item.id !== id));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to leave waitlist.';
      Alert.alert('Unable to leave waitlist', msg);
    }
  };

  return (
    <Screen>
      <PageHeader title="My waitlists" subtitle="Live queue positions and available tables" />
      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : error ? (
        <Text style={[styles.muted, { color: theme.danger, textAlign: 'center' }]}>{error}</Text>
      ) : items.length === 0 ? (
        <View style={[styles.empty, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="time-outline" size={42} color={theme.primary} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No active waitlists</Text>
          <Text style={[styles.muted, { color: theme.textSecondary, textAlign: 'center' }]}>
            Join from a restaurant page when your preferred time is full.
          </Text>
        </View>
      ) : (
        items.map((item) => (
          <View
            key={item.id}
            style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: theme.text }]}>
                  {item.restaurant?.name ?? 'Restaurant'}
                </Text>
                <Text style={[styles.muted, { color: theme.textSecondary }]}>
                  {item.date.slice(0, 10)} · {item.time} · {item.partySize} guests
                </Text>
              </View>
              <View style={[styles.position, { backgroundColor: theme.primary }]}>
                <Text style={styles.positionText}>#{item.position ?? '—'}</Text>
              </View>
            </View>
            <View style={styles.row}>
              <Text style={[styles.status, { color: theme.primary }]}>
                {item.status === 'NOTIFIED' ? 'A table is available' : 'Waiting for a table'}
              </Text>
              <Pressable onPress={() => leave(item.id)}>
                <Text style={styles.leave}>Leave</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  name: { fontSize: 17, fontWeight: '800' },
  muted: { fontSize: 13, lineHeight: 19 },
  position: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  positionText: { color: '#FFF', fontWeight: '900' },
  status: { fontWeight: '700', fontSize: 12 },
  leave: { color: '#B42318', fontWeight: '700' },
  empty: { alignItems: 'center', padding: 28, gap: 8, borderRadius: 20, borderWidth: 1 },
  emptyTitle: { fontSize: 18, fontWeight: '800' },
});
