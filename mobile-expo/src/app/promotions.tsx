import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { PageHeader } from '@/components/page-header';
import { brand } from '@/constants/brand';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';

type Offer = {
  id: string;
  title: string;
  description?: string | null;
  type: string;
  discountValue?: number | null;
  startDate: string;
  endDate: string;
  restaurant: { id: string; name: string; area: string };
  menuItems?: { id: string; name: string; price: number }[];
};

export default function PromotionsScreen() {
  const theme = useTheme();
  const [items, setItems] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Offer[]>('/api/restaurants/promotions')
      .then(setItems)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Could not load offers.'),
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <Screen>
      <PageHeader title="Special offers" subtitle="Seasonal events and discounted menu favourites" />
      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : error ? (
        <Text style={[styles.empty, { color: theme.danger }]}>{error}</Text>
      ) : items.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textSecondary }]}>No active offers right now.</Text>
      ) : (
        items.map((offer) => (
          <Pressable
            key={offer.id}
            style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => router.push(`/restaurant/${offer.restaurant.id}` as never)}
          >
            <View style={styles.badge}>
              <Ionicons name="sparkles" size={13} color={brand.gold} />
              <Text style={styles.badgeText}>{offer.type.replaceAll('_', ' ')}</Text>
            </View>
            <Text style={[styles.title, { color: theme.text }]}>{offer.title}</Text>
            <Text style={[styles.restaurant, { color: theme.primary }]}>
              {offer.restaurant.name} · {offer.restaurant.area}
            </Text>
            {offer.description && (
              <Text style={[styles.copy, { color: theme.textSecondary }]}>{offer.description}</Text>
            )}
            {offer.discountValue != null && offer.discountValue > 0 && (
              <Text style={styles.discount}>{offer.discountValue}% OFF</Text>
            )}
            {offer.menuItems?.map((item) => (
              <Text key={item.id} style={[styles.menu, { color: theme.text }]}>
                • {item.name} — LKR {item.price.toLocaleString()}
              </Text>
            ))}
            <Text style={[styles.action, { color: theme.primary }]}>View restaurant →</Text>
          </Pressable>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 17, gap: 7 },
  badge: { alignSelf: 'flex-start', flexDirection: 'row', gap: 5, alignItems: 'center', backgroundColor: brand.greenDark, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  badgeText: { color: '#FFF', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  title: { fontSize: 19, fontWeight: '800' },
  restaurant: { fontWeight: '700', fontSize: 12 },
  copy: { lineHeight: 19 },
  discount: { color: brand.coral, fontWeight: '900', fontSize: 18 },
  menu: { fontSize: 12 },
  action: { fontWeight: '800', marginTop: 4 },
  empty: { textAlign: 'center', padding: 30 },
});
