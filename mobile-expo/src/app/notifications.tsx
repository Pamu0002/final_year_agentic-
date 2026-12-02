import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { PageHeader } from '@/components/page-header';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import type { NotificationItem } from '@/types/mobile-types';

export default function NotificationsScreen() {
  const theme = useTheme();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    const load = () =>
      api<{ data: NotificationItem[]; unreadCount: number }>('/api/users/me/notifications')
        .then((r) => {
          if (!active) return;
          setItems(r.data ?? []);
          setUnread(r.unreadCount ?? 0);
          setError(null);
        })
        .catch((err: unknown) => {
          if (active) setError(err instanceof Error ? err.message : 'Could not load notifications.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    load();
    const timer = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const read = async (item: NotificationItem) => {
    if (!item.isRead) {
      await api(`/api/users/me/notifications/${item.id}/read`, { method: 'PATCH' }).catch(() => undefined);
      setItems((all) => all.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnread((n) => Math.max(0, n - 1));
    }
  };

  const readAll = async () => {
    await api('/api/users/me/notifications/read-all', { method: 'PATCH' }).catch(() => undefined);
    setItems((all) => all.map((n) => ({ ...n, isRead: true })));
    setUnread(0);
  };

  return (
    <Screen>
      <PageHeader title="Notifications" subtitle={`${unread} unread updates`} />
      {unread > 0 && (
        <Pressable style={styles.readAll} onPress={readAll}>
          <Ionicons name="checkmark-done" size={17} color={theme.primary} />
          <Text style={[styles.readAllText, { color: theme.primary }]}>Mark all as read</Text>
        </Pressable>
      )}
      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : error ? (
        <Text style={[styles.empty, { color: theme.danger }]}>{error}</Text>
      ) : items.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textSecondary }]}>You’re all caught up.</Text>
      ) : (
        items.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => read(item)}
            style={[
              styles.card,
              { backgroundColor: item.isRead ? theme.card : theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <View style={[styles.icon, { backgroundColor: theme.card }]}>
              <Ionicons
                name={item.type.startsWith('PAYMENT') ? 'card-outline' : 'notifications-outline'}
                size={20}
                color={theme.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.row}>
                <Text style={[styles.title, { color: theme.text }]}>{item.title}</Text>
                {!item.isRead && <View style={[styles.dot, { backgroundColor: theme.primary }]} />}
              </View>
              <Text style={[styles.message, { color: theme.textSecondary }]}>{item.message}</Text>
              <Text style={[styles.date, { color: theme.textSecondary }]}>
                {new Date(item.createdAt).toLocaleString()}
              </Text>
            </View>
          </Pressable>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  readAll: { alignSelf: 'flex-end', flexDirection: 'row', gap: 6, alignItems: 'center', padding: 8 },
  readAllText: { fontWeight: '700' },
  card: { flexDirection: 'row', gap: 12, padding: 15, borderRadius: 18, borderWidth: 1 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontWeight: '800', fontSize: 15, flex: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  message: { fontSize: 13, lineHeight: 19, marginTop: 3 },
  date: { fontSize: 10, marginTop: 6 },
  empty: { textAlign: 'center', padding: 30 },
});
