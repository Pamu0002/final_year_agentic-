import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { PageHeader } from '@/components/page-header';
import { brand } from '@/constants/brand';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';

type FavoriteRestaurantRaw = {
  id: string;
  name: string;
  area: string;
  avgRating?: number | null;
  cuisineTypes?: string[] | string | null;
  imageUrls?: string[] | string | null;
  coverImageUrl?: string | null;
  priceRange?: string;
};

type FavoriteRestaurant = {
  id: string;
  name: string;
  area: string;
  avgRating?: number | null;
  cuisineTypes: string[];
  imageUrls: string[];
  coverImageUrl?: string | null;
};

function parseStringArray(val: string[] | string | null | undefined): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter((v): v is string => typeof v === 'string');
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export default function FavoritesScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const [favorites, setFavorites] = useState<FavoriteRestaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setFavorites([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      api<{ restaurant: FavoriteRestaurantRaw }[]>('/api/users/me/favorites')
        .then((data) =>
          setFavorites(
            data
              .filter((fav) => Boolean(fav?.restaurant))
              .map((fav) => ({
                id: fav.restaurant.id,
                name: fav.restaurant.name,
                area: fav.restaurant.area,
                avgRating: fav.restaurant.avgRating,
                coverImageUrl: fav.restaurant.coverImageUrl,
                cuisineTypes: parseStringArray(fav.restaurant.cuisineTypes),
                imageUrls: parseStringArray(fav.restaurant.imageUrls),
              })),
          ),
        )
        .catch((err: unknown) =>
          setError(err instanceof Error ? err.message : 'Could not fetch saved favorites.'),
        )
        .finally(() => setLoading(false));
    }, [user]),
  );

  const removeFavorite = async (restaurantId: string) => {
    const previous = favorites;
    setFavorites((current) => current.filter((r) => r.id !== restaurantId));
    try {
      await api(`/api/users/me/favorites/${restaurantId}`, { method: 'DELETE' });
    } catch {
      setFavorites(previous);
    }
  };

  return (
    <Screen style={{ paddingHorizontal: 16 }}>
      <PageHeader title="Saved Restaurants" subtitle="Your curated list of favourite spots" />

      {!user ? (
        <View style={[styles.emptyContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="heart-outline" size={44} color={brand.coral} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>Sign in to view saved places</Text>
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
      ) : favorites.length === 0 ? (
        <View style={[styles.emptyContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="heart-outline" size={48} color={brand.coral} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No saved restaurants</Text>
          <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
            Tap the heart icon on any restaurant to save it to your list.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {favorites.map((restaurant) => {
            const cover = restaurant.coverImageUrl || restaurant.imageUrls[0];
            return (
              <View
                key={restaurant.id}
                style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                {cover ? (
                  <Image source={{ uri: cover }} style={styles.cardImage} resizeMode="cover" />
                ) : (
                  <View style={[styles.imagePlaceholder, { backgroundColor: theme.backgroundElement }]}>
                    <Ionicons name="restaurant" size={28} color={theme.primary} />
                  </View>
                )}

                <View style={styles.cardBody}>
                  <View style={styles.cardTitleRow}>
                    <Text style={[styles.name, { color: theme.text }]}>{restaurant.name}</Text>
                    <Pressable onPress={() => removeFavorite(restaurant.id)} hitSlop={8}>
                      <Ionicons name="heart" size={20} color={brand.coral} />
                    </Pressable>
                  </View>

                  <Text style={[styles.meta, { color: theme.textSecondary }]}>
                    {restaurant.area} · {restaurant.cuisineTypes.join(', ') || 'Restaurant'}
                  </Text>

                  <Pressable
                    style={styles.viewBtn}
                    onPress={() => router.push(`/restaurant/${restaurant.id}` as never)}
                  >
                    <Text style={[styles.viewBtnText, { color: theme.primary }]}>View Venue & Reserve →</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 14, paddingBottom: 24 },
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  cardImage: { height: 120, width: '100%' },
  imagePlaceholder: { height: 80, alignItems: 'center', justifyContent: 'center' },
  cardBody: { padding: 14, gap: 4 },
  cardTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 17, fontWeight: '700', flex: 1 },
  meta: { fontSize: 13 },
  viewBtn: { marginTop: 8 },
  viewBtnText: { fontWeight: '700', fontSize: 13 },
  errorCard: { padding: 16, borderRadius: 12, marginTop: 20 },
  errorText: {},
  emptyContainer: { alignItems: 'center', gap: 10, marginTop: 24, padding: 28, borderRadius: 20, borderWidth: 1 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptySubtitle: { textAlign: 'center', lineHeight: 20 },
  signInBtn: { marginTop: 8, paddingVertical: 11, paddingHorizontal: 22, borderRadius: 12 },
  signInBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
