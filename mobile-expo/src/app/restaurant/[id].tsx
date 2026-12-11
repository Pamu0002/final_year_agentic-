import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Screen } from '@/components/screen';
import { brand } from '@/constants/brand';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { MenuItem, OpeningHoursDay, Promotion, Restaurant, Review } from '@/types/mobile-types';

type SlotCapacity = {
  time: string;
  available: boolean;
  remainingSeats: number;
  reason?: string | null;
};

type CartItem = {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  category: string;
};

const SERVICE_CHARGE_RATE = 0.1;

function getColomboToday(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback below
  }
  return new Date().toISOString().slice(0, 10);
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function parseImageUrls(raw: string[] | string | null | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((u): u is string => typeof u === 'string' && u.length > 0);
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((u): u is string => typeof u === 'string' && u.length > 0) : [];
  } catch {
    return [];
  }
}

function formatOpeningHours(val: OpeningHoursDay | string | null): string {
  if (!val) return 'Closed';
  if (typeof val === 'string') return val;
  if (val.closed || val.isOpen === false) return 'Closed';
  if (val.open && val.close) return `${val.open} - ${val.close}`;
  return 'Open Regular Hours';
}

export default function RestaurantScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'menu' | 'offers' | 'reviews'>('overview');

  // Booking Modal State
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [bookingDate, setBookingDate] = useState(getColomboToday);
  const [bookingTime, setBookingTime] = useState('19:00');
  const [partySize, setPartySize] = useState(2);
  const [specialRequests, setSpecialRequests] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [availability, setAvailability] = useState<SlotCapacity[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  // Pre-Order Menu Cart State
  const [cart, setCart] = useState<Map<string, CartItem>>(new Map());
  const [selectedMenuItem, setSelectedMenuItem] = useState<MenuItem | null>(null);

  // Waitlist Modal State
  const [waitlistModalVisible, setWaitlistModalVisible] = useState(false);
  const [waitlistPartySize, setWaitlistPartySize] = useState(2);
  const [waitlistTime, setWaitlistTime] = useState('19:00');
  const [submittingWaitlist, setSubmittingWaitlist] = useState(false);

  // Favorite State
  const [isFavorite, setIsFavorite] = useState(false);

  // Active promotion discounts per menu item
  const menuDiscounts: Record<string, number> = {};
  for (const promo of promotions) {
    if (promo.discountValue && promo.discountValue > 0 && Array.isArray(promo.menuItems)) {
      for (const item of promo.menuItems) {
        menuDiscounts[item.id] = Math.max(menuDiscounts[item.id] ?? 0, promo.discountValue);
      }
    }
  }

  const getEffectivePrice = (item: MenuItem) => {
    const discount = menuDiscounts[item.id];
    return discount ? Math.round(item.price * (1 - discount / 100)) : item.price;
  };

  const setCartQty = (item: MenuItem, qty: number) => {
    if (item.isAvailable === false) return;
    setCart((prev) => {
      const next = new Map(prev);
      if (qty <= 0) {
        next.delete(item.id);
      } else {
        next.set(item.id, {
          menuItemId: item.id,
          name: item.name,
          price: getEffectivePrice(item),
          quantity: qty,
          category: item.category || 'Main Course',
        });
      }
      return next;
    });
  };

  const cartItems = Array.from(cart.values());
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartServiceCharge = Math.round(cartSubtotal * SERVICE_CHARGE_RATE);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);

    Promise.all([
      api<Restaurant>(`/api/restaurants/${id}`).catch(() => null),
      api<MenuItem[]>(`/api/restaurants/${id}/menu`).catch(() => []),
      api<Promotion[]>(`/api/restaurants/${id}/promotions`).catch(() => []),
      api<{ data: Review[] }>(`/api/restaurants/${id}/reviews`)
        .then((res) => res.data ?? [])
        .catch(() => []),
    ])
      .then(([restData, menuData, promoData, reviewData]) => {
        if (!restData) {
          setError('Restaurant not found or server offline.');
        } else {
          setRestaurant(restData);
          setMenuItems(menuData);
          setPromotions(promoData);
          setReviews(reviewData);
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  const activePartySize = waitlistModalVisible ? waitlistPartySize : partySize;

  useEffect(() => {
    if (!id || (!bookingModalVisible && !waitlistModalVisible) || !/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
      return;
    }
    setAvailabilityLoading(true);
    api<SlotCapacity[]>(
      `/api/restaurants/${id}/slot-capacity?date=${encodeURIComponent(bookingDate)}&partySize=${activePartySize}`,
    )
      .then((slots) => {
        setAvailability(slots);
        if (bookingModalVisible) {
          if (!slots.some((slot) => slot.time === bookingTime && slot.available)) {
            setBookingTime(slots.find((slot) => slot.available)?.time ?? '');
          }
        }
        if (waitlistModalVisible) {
          if (!slots.some((slot) => slot.time === waitlistTime)) {
            setWaitlistTime(slots.find((slot) => !slot.available)?.time ?? slots[0]?.time ?? '');
          }
        }
      })
      .catch(() => setAvailability([]))
      .finally(() => setAvailabilityLoading(false));
  }, [id, bookingModalVisible, waitlistModalVisible, bookingDate, activePartySize]);

  useEffect(() => {
    if (!id || !user) {
      setIsFavorite(false);
      return;
    }
    api<{ isFavorited: boolean }>(`/api/users/me/favorites/${id}/check`)
      .then((result) => setIsFavorite(Boolean(result.isFavorited)))
      .catch(() => undefined);
  }, [id, user]);

  const toggleFavorite = async () => {
    if (!user) {
      router.push('/sign-in');
      return;
    }
    const nextState = !isFavorite;
    setIsFavorite(nextState);
    try {
      if (nextState) {
        await api('/api/users/me/favorites', { method: 'POST', body: { restaurantId: id } });
      } else {
        await api(`/api/users/me/favorites/${id}`, { method: 'DELETE' });
      }
    } catch {
      setIsFavorite(!nextState);
    }
  };

  const openBookingModal = () => {
    if (!user) {
      router.push('/sign-in');
      return;
    }
    setBookingModalVisible(true);
  };

  const openWaitlistModal = () => {
    if (!user) {
      router.push('/sign-in');
      return;
    }
    setWaitlistModalVisible(true);
  };

  const handleBookTable = async () => {
    if (!id || !bookingTime) {
      Alert.alert('Select a time slot', 'Choose an available date and time before continuing.');
      return;
    }
    const cleanDate = bookingDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      Alert.alert('Invalid date', 'Please enter date as YYYY-MM-DD.');
      return;
    }
    if (cleanDate < getColomboToday()) {
      Alert.alert('Past date', 'Please choose today or a future date.');
      return;
    }
    setSubmittingBooking(true);
    let pendingReservationId: string | null = null;
    try {
      const reservation = await api<{ id: string }>('/api/reservations', {
        method: 'POST',
        body: {
          restaurantId: id,
          date: cleanDate,
          time: bookingTime,
          partySize,
          specialRequests: specialRequests.trim() || undefined,
        },
      });
      pendingReservationId = reservation.id;
      const checkout = await api<{ paymentUrl: string; sessionId?: string }>(
        '/api/payments/checkout-session',
        {
          method: 'POST',
          body: { reservationId: reservation.id, orderItems: cartItems },
        },
      );
      setBookingModalVisible(false);
      setCart(new Map());
      await WebBrowser.openBrowserAsync(checkout.paymentUrl, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
      });

      if (checkout.sessionId) {
        const confirmed = await api<{ paymentStatus: string; reservationStatus: string }>(
          '/api/payments/confirm-session',
          {
            method: 'POST',
            body: { sessionId: checkout.sessionId },
          },
        ).catch(() => null);
        if (confirmed?.paymentStatus === 'SUCCEEDED') {
          Alert.alert(
            'Payment Received!',
            cartCount > 0
              ? 'Your deposit and pre-order payment are received. The restaurant will confirm your table shortly.'
              : 'Your deposit is paid. The restaurant will confirm your table shortly.',
          );
        }
      }
      router.push('/(tabs)/reservations');
    } catch (err: unknown) {
      if (pendingReservationId) {
        await api(`/api/reservations/${pendingReservationId}`, { method: 'DELETE' }).catch(() => undefined);
      }
      const msg = err instanceof Error ? err.message : 'Could not place reservation.';
      Alert.alert('Booking Error', msg);
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleJoinWaitlist = async () => {
    if (!id || !waitlistTime) {
      Alert.alert('Select a time', 'Choose a date and time slot before joining the waitlist.');
      return;
    }
    const cleanDate = bookingDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      Alert.alert('Invalid date', 'Please enter date as YYYY-MM-DD.');
      return;
    }
    if (cleanDate < getColomboToday()) {
      Alert.alert('Past date', 'Please choose today or a future date.');
      return;
    }
    setSubmittingWaitlist(true);
    try {
      await api('/api/waitlist', {
        method: 'POST',
        body: {
          restaurantId: id,
          date: cleanDate,
          time: waitlistTime,
          partySize: waitlistPartySize,
        },
      });
      setWaitlistModalVisible(false);
      Alert.alert('Joined Waitlist!', 'You have been added to the queue. Track your position in My Waitlists.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not join waitlist.';
      Alert.alert('Waitlist Error', msg);
    } finally {
      setSubmittingWaitlist(false);
    }
  };

  if (loading) {
    return (
      <Screen scroll={false} style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ marginTop: 12, color: theme.textSecondary }}>Loading restaurant details...</Text>
      </Screen>
    );
  }

  if (error || !restaurant) {
    return (
      <Screen scroll={false} style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={brand.coral} />
        <Text style={[styles.errorTitle, { color: theme.text }]}>Error Loading Venue</Text>
        <Text style={[styles.errorDesc, { color: theme.textSecondary }]}>{error || 'Could not find details.'}</Text>
        <Pressable
          style={[styles.backBtn, { backgroundColor: theme.primary }]}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/explore'))}
        >
          <Text style={styles.backBtnText}>Back to Explore</Text>
        </Pressable>
      </Screen>
    );
  }

  const cover = restaurant.coverImageUrl || (restaurant.imageUrls && restaurant.imageUrls[0]);
  const categories = Array.from(new Set(menuItems.map((m) => m.category || 'Main Course')));

  return (
    <Screen scroll={false}>
      {/* Top Navigation Bar */}
      <View style={[styles.navHeader, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/explore'))}
          style={styles.headerIconBtn}
        >
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
          {restaurant.name}
        </Text>
        <Pressable onPress={toggleFavorite} style={styles.headerIconBtn}>
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={22}
            color={isFavorite ? brand.coral : theme.text}
          />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Cover Hero Banner */}
        <View style={styles.heroContainer}>
          {cover ? (
            <Image source={{ uri: cover }} style={styles.heroImage} resizeMode="cover" />
          ) : (
            <View style={[styles.heroPlaceholder, { backgroundColor: theme.backgroundElement }]}>
              <Ionicons name="restaurant" size={48} color={theme.primary} />
            </View>
          )}

          {restaurant.profileImageUrl && (
            <Image source={{ uri: restaurant.profileImageUrl }} style={styles.profileBadge} resizeMode="cover" />
          )}
        </View>

        {/* Header Details Info */}
        <View style={[styles.detailsHeader, { backgroundColor: theme.card }]}>
          <View style={styles.titleRow}>
            <Text style={[styles.restaurantName, { color: theme.text }]}>{restaurant.name}</Text>
            {restaurant.isVerified && <Ionicons name="checkmark-circle" size={20} color={theme.primary} />}
          </View>

          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={16} color={theme.textSecondary} />
            <Text style={[styles.areaText, { color: theme.textSecondary }]}>
              {restaurant.area} · {restaurant.address}
            </Text>
          </View>

          <View style={styles.statsRow}>
            <View style={[styles.statChip, { backgroundColor: theme.backgroundElement }]}>
              <Ionicons name="star" size={15} color={brand.gold} />
              <Text style={[styles.statText, { color: theme.text }]}>
                {restaurant.avgRating ? restaurant.avgRating.toFixed(1) : 'New'} ({restaurant.totalReviews} reviews)
              </Text>
            </View>
            <View style={[styles.statChip, { backgroundColor: theme.backgroundElement }]}>
              <Text style={[styles.statText, { color: theme.text }]}>Price: {restaurant.priceRange}</Text>
            </View>
            <View style={[styles.statChip, { backgroundColor: theme.backgroundElement }]}>
              <Text style={[styles.statText, { color: theme.text }]}>
                Deposit: LKR {restaurant.reservationDeposit}
              </Text>
            </View>
          </View>
        </View>

        {/* Section Tabs */}
        <View style={[styles.tabsRow, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          {(['overview', 'menu', 'offers', 'reviews'] as const).map((tab) => (
            <Pressable
              key={tab}
              style={[
                styles.tabBtn,
                activeTab === tab && { borderBottomWidth: 2, borderBottomColor: theme.primary },
              ]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, { color: activeTab === tab ? theme.primary : theme.textSecondary }]}>
                {tab.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Tab 1: Overview */}
        {activeTab === 'overview' && (
          <View style={styles.tabContent}>
            {restaurant.description && (
              <View style={[styles.cardSection, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Text style={[styles.sectionHeading, { color: theme.text }]}>About {restaurant.name}</Text>
                <Text style={[styles.bodyText, { color: theme.textSecondary }]}>{restaurant.description}</Text>
              </View>
            )}

            <View style={[styles.cardSection, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionHeading, { color: theme.text }]}>Contact & Location</Text>
              {restaurant.phone && (
                <Pressable
                  style={styles.infoRow}
                  onPress={() => Linking.openURL(`tel:${restaurant.phone}`).catch(() => undefined)}
                >
                  <Ionicons name="call-outline" size={18} color={theme.primary} />
                  <Text style={[styles.infoText, { color: theme.primary }]}>{restaurant.phone}</Text>
                </Pressable>
              )}
              {restaurant.email && (
                <Pressable
                  style={styles.infoRow}
                  onPress={() => Linking.openURL(`mailto:${restaurant.email}`).catch(() => undefined)}
                >
                  <Ionicons name="mail-outline" size={18} color={theme.primary} />
                  <Text style={[styles.infoText, { color: theme.primary }]}>{restaurant.email}</Text>
                </Pressable>
              )}
              {restaurant.website && (
                <Pressable
                  style={styles.infoRow}
                  onPress={() => Linking.openURL(normalizeUrl(restaurant.website!)).catch(() => undefined)}
                >
                  <Ionicons name="globe-outline" size={18} color={theme.primary} />
                  <Text style={[styles.infoText, { color: theme.primary }]} numberOfLines={1}>
                    {restaurant.website}
                  </Text>
                </Pressable>
              )}
              <Pressable
                style={styles.infoRow}
                onPress={() => {
                  const query =
                    restaurant.latitude != null && restaurant.longitude != null
                      ? `${restaurant.latitude},${restaurant.longitude}`
                      : `${restaurant.name} ${restaurant.address} ${restaurant.area}`;
                  Linking.openURL(
                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
                  ).catch(() => undefined);
                }}
              >
                <Ionicons name="navigate-outline" size={18} color={theme.primary} />
                <Text style={[styles.infoText, { color: theme.primary }]}>Get Directions</Text>
              </Pressable>
            </View>

            {restaurant.openingHours && (
              <View style={[styles.cardSection, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Text style={[styles.sectionHeading, { color: theme.text }]}>Opening Hours</Text>
                {Object.entries(restaurant.openingHours).map(([day, val]) => (
                  <View key={day} style={styles.hoursRow}>
                    <Text style={[styles.dayText, { color: theme.text }]}>{day.toUpperCase()}</Text>
                    <Text style={[styles.hoursText, { color: theme.textSecondary }]}>
                      {formatOpeningHours(val)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Tab 2: Menu (with Pre-Order Cart) */}
        {activeTab === 'menu' && (
          <View style={styles.tabContent}>
            {menuItems.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>Menu coming soon.</Text>
            ) : (
              <>
                <Text style={[styles.menuHint, { color: theme.textSecondary }]}>
                  Tap any dish to inspect it or add items to pre-order with your table reservation.
                </Text>

                {cartCount > 0 && (
                  <View style={[styles.cartBanner, { backgroundColor: theme.card, borderColor: theme.primary }]}>
                    <View style={styles.cartBannerLeft}>
                      <View style={[styles.cartIconBox, { backgroundColor: theme.primary }]}>
                        <Ionicons name="cart-outline" size={18} color="#FFFFFF" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cartBannerTitle, { color: theme.text }]}>
                          Pre-order cart · {cartCount} {cartCount === 1 ? 'item' : 'items'}
                        </Text>
                        <Text style={[styles.cartBannerSub, { color: theme.textSecondary }]}>
                          Food: LKR {cartSubtotal.toLocaleString()} + 10% service · Deposit: LKR{' '}
                          {restaurant.reservationDeposit.toLocaleString()}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.cartBannerActions}>
                      <Pressable
                        onPress={() => setCart(new Map())}
                        style={[styles.cartClearBtn, { borderColor: theme.border }]}
                      >
                        <Text style={[styles.cartClearText, { color: theme.textSecondary }]}>Clear</Text>
                      </Pressable>
                      <Pressable
                        onPress={openBookingModal}
                        style={[styles.cartBookBtn, { backgroundColor: theme.primary }]}
                      >
                        <Text style={styles.cartBookText}>Book with Cart</Text>
                      </Pressable>
                    </View>
                  </View>
                )}

                {categories.map((category) => (
                  <View key={category} style={{ marginBottom: 16 }}>
                    <Text style={[styles.categoryTitle, { color: theme.text }]}>{category}</Text>
                    {menuItems
                      .filter((m) => (m.category || 'Main Course') === category)
                      .map((item) => {
                        const discountPercent = menuDiscounts[item.id];
                        const effectivePrice = getEffectivePrice(item);
                        const qty = cart.get(item.id)?.quantity ?? 0;
                        const isAvailable = item.isAvailable !== false;

                        return (
                          <Pressable
                            key={item.id}
                            disabled={!isAvailable}
                            onPress={() => setSelectedMenuItem(item)}
                            style={[
                              styles.menuCard,
                              {
                                backgroundColor: theme.card,
                                borderColor: qty > 0 ? theme.primary : theme.border,
                                opacity: isAvailable ? 1 : 0.55,
                              },
                            ]}
                          >
                            {item.imageUrl ? (
                              <Image source={{ uri: item.imageUrl }} style={styles.menuImage} resizeMode="cover" />
                            ) : (
                              <View
                                style={[
                                  styles.menuImage,
                                  { backgroundColor: theme.backgroundElement, alignItems: 'center', justifyContent: 'center' },
                                ]}
                              >
                                <Ionicons name="fast-food-outline" size={24} color={theme.textSecondary} />
                              </View>
                            )}
                            <View style={{ flex: 1, gap: 4 }}>
                              <View style={styles.menuTopRow}>
                                <Text style={[styles.menuItemName, { color: theme.text }]} numberOfLines={1}>
                                  {item.name}
                                </Text>
                                {discountPercent ? (
                                  <View style={styles.discountPill}>
                                    <Text style={styles.discountPillText}>{discountPercent}% OFF</Text>
                                  </View>
                                ) : null}
                              </View>
                              {item.description && (
                                <Text style={[styles.menuItemDesc, { color: theme.textSecondary }]} numberOfLines={2}>
                                  {item.description}
                                </Text>
                              )}
                              <View style={styles.menuBottomRow}>
                                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                                  {discountPercent ? (
                                    <Text style={[styles.menuOriginalPrice, { color: theme.textSecondary }]}>
                                      LKR {item.price.toLocaleString()}
                                    </Text>
                                  ) : null}
                                  <Text style={[styles.menuItemPrice, { color: theme.primary }]}>
                                    LKR {effectivePrice.toLocaleString()}
                                  </Text>
                                </View>

                                {!isAvailable ? (
                                  <Text style={styles.unavailableBadge}>Unavailable</Text>
                                ) : qty > 0 ? (
                                  <View style={styles.stepperRow}>
                                    <Pressable
                                      style={[styles.stepperBtn, { borderColor: theme.border, backgroundColor: theme.background }]}
                                      onPress={() => setCartQty(item, qty - 1)}
                                    >
                                      <Ionicons name="remove" size={14} color={theme.text} />
                                    </Pressable>
                                    <Text style={[styles.stepperQty, { color: theme.text }]}>{qty}</Text>
                                    <Pressable
                                      style={[styles.stepperBtn, { borderColor: theme.primary, backgroundColor: theme.primary }]}
                                      onPress={() => setCartQty(item, qty + 1)}
                                    >
                                      <Ionicons name="add" size={14} color="#FFFFFF" />
                                    </Pressable>
                                  </View>
                                ) : (
                                  <Pressable
                                    style={[styles.addBtn, { borderColor: theme.primary, backgroundColor: theme.backgroundElement }]}
                                    onPress={() => setCartQty(item, 1)}
                                  >
                                    <Ionicons name="add" size={14} color={theme.primary} />
                                    <Text style={[styles.addBtnText, { color: theme.primary }]}>Add</Text>
                                  </Pressable>
                                )}
                              </View>
                            </View>
                          </Pressable>
                        );
                      })}
                  </View>
                ))}
              </>
            )}
          </View>
        )}

        {/* Tab 3: Offers */}
        {activeTab === 'offers' && (
          <View style={styles.tabContent}>
            {promotions.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                No special promotions running currently.
              </Text>
            ) : (
              promotions.map((p) => (
                <View key={p.id} style={styles.promoCard}>
                  <View style={styles.promoBadge}>
                    <Text style={styles.promoBadgeText}>{p.type.replaceAll('_', ' ')}</Text>
                  </View>
                  <Text style={styles.promoTitle}>{p.title}</Text>
                  {p.description && <Text style={styles.promoDesc}>{p.description}</Text>}
                  <Text style={styles.promoDiscount}>
                    {p.discountValue ? `${p.discountValue}% OFF` : 'Special Event'}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}

        {/* Tab 4: Reviews */}
        {activeTab === 'reviews' && (
          <View style={styles.tabContent}>
            {reviews.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>No customer reviews yet.</Text>
            ) : (
              reviews.map((rev) => {
                const reviewPhotos = parseImageUrls(rev.imageUrls);
                return (
                  <View
                    key={rev.id}
                    style={[styles.reviewCard, { backgroundColor: theme.card, borderColor: theme.border }]}
                  >
                    <View style={styles.reviewHeader}>
                      <Text style={[styles.reviewUser, { color: theme.text }]}>
                        {rev.user?.name || 'Customer'}
                      </Text>
                      <Text style={styles.reviewRating}>★ {rev.rating}</Text>
                    </View>
                    {rev.comment && (
                      <Text style={[styles.reviewComment, { color: theme.textSecondary }]}>{rev.comment}</Text>
                    )}
                    {reviewPhotos.length > 0 && (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          {reviewPhotos.map((uri, idx) => (
                            <Image
                              key={`${rev.id}-img-${idx}`}
                              source={{ uri }}
                              style={styles.reviewPhoto}
                              resizeMode="cover"
                            />
                          ))}
                        </View>
                      </ScrollView>
                    )}
                    {rev.reply && (
                      <View style={[styles.ownerReply, { backgroundColor: theme.backgroundElement }]}>
                        <Text style={[styles.ownerReplyTag, { color: theme.primary }]}>Response from Owner:</Text>
                        <Text style={[styles.ownerReplyText, { color: theme.text }]}>{rev.reply.content}</Text>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* Fixed Bottom Booking Bar */}
      <View
        style={[
          styles.bottomActionBar,
          { backgroundColor: theme.card, borderTopColor: theme.border, paddingBottom: Platform.OS === 'ios' ? 24 : 12 },
        ]}
      >
        <Pressable style={[styles.bookBtn, { backgroundColor: theme.primary }]} onPress={openBookingModal}>
          <Ionicons name={cartCount > 0 ? 'cart-outline' : 'calendar-outline'} size={20} color="#FFFFFF" />
          <Text style={styles.bookBtnText}>
            {cartCount > 0
              ? `Reserve · ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`
              : 'Reserve Table'}
          </Text>
        </Pressable>

        <Pressable style={[styles.waitlistBtn, { borderColor: theme.primary }]} onPress={openWaitlistModal}>
          <Ionicons name="people-outline" size={18} color={theme.primary} />
          <Text style={[styles.waitlistBtnText, { color: theme.primary }]}>Waitlist</Text>
        </Pressable>
      </View>

      {/* Table Booking Modal */}
      <Modal visible={bookingModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Book a Table at {restaurant.name}</Text>
              <Pressable onPress={() => setBookingModalVisible(false)}>
                <Ionicons name="close" size={22} color={theme.text} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <Text style={[styles.label, { color: theme.text }]}>Date (YYYY-MM-DD)</Text>
              <TextInput
                style={[styles.input, { borderColor: theme.border, color: theme.text, backgroundColor: theme.background }]}
                value={bookingDate}
                onChangeText={setBookingDate}
                placeholder="2026-12-15"
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={[styles.label, { color: theme.text }]}>Party Size: {partySize} guests</Text>
              <View style={styles.partyRow}>
                {[1, 2, 3, 4, 6, 8, 10].map((num) => (
                  <Pressable
                    key={num}
                    style={[
                      styles.partyChip,
                      { borderColor: theme.border },
                      partySize === num && { backgroundColor: theme.primary, borderColor: theme.primary },
                    ]}
                    onPress={() => setPartySize(num)}
                  >
                    <Text style={[styles.partyChipText, { color: partySize === num ? '#FFFFFF' : theme.text }]}>
                      {num}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.label, { color: theme.text }]}>Time Slot</Text>
              {availabilityLoading ? (
                <ActivityIndicator color={theme.primary} style={{ marginVertical: 16 }} />
              ) : availability.length === 0 ? (
                <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                  No bookable times are available for this date and party size.
                </Text>
              ) : (
                <View style={styles.timeSlots}>
                  {availability.map((slot) => (
                    <Pressable
                      key={slot.time}
                      disabled={!slot.available}
                      style={[
                        styles.slotBtn,
                        { borderColor: theme.border },
                        bookingTime === slot.time && { backgroundColor: theme.primary, borderColor: theme.primary },
                        !slot.available && { opacity: 0.35 },
                      ]}
                      onPress={() => setBookingTime(slot.time)}
                    >
                      <Text style={[styles.slotText, { color: bookingTime === slot.time ? '#FFFFFF' : theme.text }]}>
                        {slot.time}
                      </Text>
                      {slot.available && (
                        <Text
                          style={[
                            styles.slotCapacity,
                            { color: bookingTime === slot.time ? '#FFFFFF' : theme.textSecondary },
                          ]}
                        >
                          {slot.remainingSeats} seats
                        </Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}

              <Text style={[styles.label, { color: theme.text }]}>Special Requests (Optional)</Text>
              <TextInput
                style={[
                  styles.input,
                  { height: 70, paddingTop: 10, borderColor: theme.border, color: theme.text, backgroundColor: theme.background },
                ]}
                multiline
                value={specialRequests}
                onChangeText={setSpecialRequests}
                placeholder="Dietary preferences, seating preference..."
                placeholderTextColor={theme.textSecondary}
              />

              {cartItems.length > 0 && (
                <View style={[styles.preorderBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
                  <View style={styles.preorderHeader}>
                    <Text style={[styles.preorderTitle, { color: theme.text }]}>
                      Pre-ordered Items ({cartCount})
                    </Text>
                    <Pressable onPress={() => setCart(new Map())}>
                      <Text style={{ color: brand.coral, fontSize: 12, fontWeight: '700' }}>Clear</Text>
                    </Pressable>
                  </View>
                  {cartItems.map((ci) => (
                    <View key={ci.menuItemId} style={styles.preorderRow}>
                      <Text style={[styles.preorderItemName, { color: theme.text }]} numberOfLines={1}>
                        {ci.name} × {ci.quantity}
                      </Text>
                      <Text style={[styles.preorderItemPrice, { color: theme.textSecondary }]}>
                        LKR {(ci.price * ci.quantity).toLocaleString()}
                      </Text>
                    </View>
                  ))}
                  <View style={[styles.preorderDivider, { backgroundColor: theme.border }]} />
                  <View style={styles.preorderRow}>
                    <Text style={[styles.preorderMeta, { color: theme.textSecondary }]}>Service charge (10%)</Text>
                    <Text style={[styles.preorderMeta, { color: theme.textSecondary }]}>
                      LKR {cartServiceCharge.toLocaleString()}
                    </Text>
                  </View>
                  <View style={styles.preorderRow}>
                    <Text style={[styles.preorderMeta, { color: theme.textSecondary }]}>Reservation deposit</Text>
                    <Text style={[styles.preorderMeta, { color: theme.textSecondary }]}>
                      LKR {restaurant.reservationDeposit.toLocaleString()}
                    </Text>
                  </View>
                  <View style={[styles.preorderRow, { marginTop: 4 }]}>
                    <Text style={[styles.preorderTotalLabel, { color: theme.text }]}>Estimated Total</Text>
                    <Text style={[styles.preorderTotalValue, { color: theme.primary }]}>
                      LKR {(restaurant.reservationDeposit + cartSubtotal + cartServiceCharge).toLocaleString()}
                    </Text>
                  </View>
                </View>
              )}

              {restaurant.reservationDeposit > 0 && cartItems.length === 0 && (
                <View style={styles.depositNotice}>
                  <Ionicons name="information-circle" size={18} color={brand.coral} />
                  <Text style={styles.depositNoticeText}>
                    This restaurant requires a LKR {restaurant.reservationDeposit.toLocaleString()} deposit per reservation.
                  </Text>
                </View>
              )}
            </ScrollView>

            <Pressable
              style={[
                styles.confirmBtn,
                { backgroundColor: theme.primary, opacity: submittingBooking || !bookingTime ? 0.6 : 1 },
              ]}
              onPress={handleBookTable}
              disabled={submittingBooking || !bookingTime}
            >
              {submittingBooking ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmBtnText}>Continue to secure payment</Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Join Waitlist Modal */}
      <Modal visible={waitlistModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Join Waitlist</Text>
              <Pressable onPress={() => setWaitlistModalVisible(false)}>
                <Ionicons name="close" size={22} color={theme.text} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false}>
              <Text style={[styles.label, { color: theme.text }]}>Date (YYYY-MM-DD)</Text>
              <TextInput
                style={[styles.input, { borderColor: theme.border, color: theme.text, backgroundColor: theme.background }]}
                value={bookingDate}
                onChangeText={setBookingDate}
                placeholder="2026-12-15"
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={[styles.label, { color: theme.text }]}>Party Size: {waitlistPartySize} guests</Text>
              <View style={styles.partyRow}>
                {[1, 2, 3, 4, 6, 8].map((num) => (
                  <Pressable
                    key={num}
                    style={[
                      styles.partyChip,
                      { borderColor: theme.border },
                      waitlistPartySize === num && { backgroundColor: theme.primary, borderColor: theme.primary },
                    ]}
                    onPress={() => setWaitlistPartySize(num)}
                  >
                    <Text style={[styles.partyChipText, { color: waitlistPartySize === num ? '#FFFFFF' : theme.text }]}>
                      {num}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.label, { color: theme.text }]}>Preferred Time Slot</Text>
              {availabilityLoading ? (
                <ActivityIndicator color={theme.primary} style={{ marginVertical: 14 }} />
              ) : availability.length === 0 ? (
                <TextInput
                  style={[styles.input, { borderColor: theme.border, color: theme.text, backgroundColor: theme.background }]}
                  value={waitlistTime}
                  onChangeText={setWaitlistTime}
                  placeholder="HH:MM (e.g. 19:00)"
                  placeholderTextColor={theme.textSecondary}
                />
              ) : (
                <View style={styles.timeSlots}>
                  {availability.map((slot) => (
                    <Pressable
                      key={slot.time}
                      style={[
                        styles.slotBtn,
                        { borderColor: theme.border },
                        waitlistTime === slot.time && { backgroundColor: theme.primary, borderColor: theme.primary },
                      ]}
                      onPress={() => setWaitlistTime(slot.time)}
                    >
                      <Text style={[styles.slotText, { color: waitlistTime === slot.time ? '#FFFFFF' : theme.text }]}>
                        {slot.time}
                      </Text>
                      <Text
                        style={[
                          styles.slotCapacity,
                          { color: waitlistTime === slot.time ? '#FFFFFF' : theme.textSecondary },
                        ]}
                      >
                        {slot.available ? `${slot.remainingSeats} open` : 'Full'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </ScrollView>

            <Pressable
              style={[
                styles.confirmBtn,
                { backgroundColor: theme.primary, marginTop: 18, opacity: submittingWaitlist || !waitlistTime ? 0.6 : 1 },
              ]}
              onPress={handleJoinWaitlist}
              disabled={submittingWaitlist || !waitlistTime}
            >
              {submittingWaitlist ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmBtnText}>Get in Line</Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
      {/* Menu Item Detail Modal */}
      <Modal visible={!!selectedMenuItem} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          {selectedMenuItem ? (() => {
            const discountPercent = menuDiscounts[selectedMenuItem.id];
            const effectivePrice = getEffectivePrice(selectedMenuItem);
            const qty = cart.get(selectedMenuItem.id)?.quantity ?? 0;
            return (
              <View style={[styles.modalCard, { backgroundColor: theme.card }]}>
                <View style={styles.modalHeader}>
                  <Text style={[styles.modalTitle, { color: theme.text }]} numberOfLines={1}>
                    {selectedMenuItem.name}
                  </Text>
                  <Pressable onPress={() => setSelectedMenuItem(null)}>
                    <Ionicons name="close" size={22} color={theme.text} />
                  </Pressable>
                </View>

                {selectedMenuItem.imageUrl ? (
                  <Image
                    source={{ uri: selectedMenuItem.imageUrl }}
                    style={styles.itemModalImage}
                    resizeMode="cover"
                  />
                ) : null}

                <Text style={[styles.itemModalCategory, { color: theme.primary }]}>
                  {(selectedMenuItem.category || 'Main Course').toUpperCase()}
                </Text>
                {selectedMenuItem.description ? (
                  <Text style={[styles.bodyText, { color: theme.textSecondary, marginTop: 6 }]}>
                    {selectedMenuItem.description}
                  </Text>
                ) : null}

                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 12 }}>
                  {discountPercent ? (
                    <>
                      <Text style={[styles.menuOriginalPrice, { color: theme.textSecondary, fontSize: 14 }]}>
                        LKR {selectedMenuItem.price.toLocaleString()}
                      </Text>
                      <Text style={[styles.itemModalPrice, { color: theme.primary }]}>
                        LKR {effectivePrice.toLocaleString()}
                      </Text>
                      <View style={styles.discountPill}>
                        <Text style={styles.discountPillText}>{discountPercent}% OFF</Text>
                      </View>
                    </>
                  ) : (
                    <Text style={[styles.itemModalPrice, { color: theme.primary }]}>
                      LKR {effectivePrice.toLocaleString()}
                    </Text>
                  )}
                </View>

                <View style={styles.itemModalActions}>
                  {qty > 0 ? (
                    <>
                      <View style={styles.stepperRow}>
                        <Pressable
                          style={[styles.stepperBtnLg, { borderColor: theme.border, backgroundColor: theme.background }]}
                          onPress={() => setCartQty(selectedMenuItem, qty - 1)}
                        >
                          <Ionicons name="remove" size={18} color={theme.text} />
                        </Pressable>
                        <Text style={[styles.stepperQtyLg, { color: theme.text }]}>{qty}</Text>
                        <Pressable
                          style={[styles.stepperBtnLg, { borderColor: theme.primary, backgroundColor: theme.primary }]}
                          onPress={() => setCartQty(selectedMenuItem, qty + 1)}
                        >
                          <Ionicons name="add" size={18} color="#FFFFFF" />
                        </Pressable>
                      </View>
                      <Pressable
                        style={[styles.confirmBtn, { flex: 1, marginTop: 0, backgroundColor: theme.primary }]}
                        onPress={() => {
                          setSelectedMenuItem(null);
                          openBookingModal();
                        }}
                      >
                        <Text style={styles.confirmBtnText}>Reserve ({cartCount})</Text>
                      </Pressable>
                    </>
                  ) : (
                    <Pressable
                      style={[styles.confirmBtn, { flex: 1, marginTop: 0, backgroundColor: theme.primary }]}
                      onPress={() => setCartQty(selectedMenuItem, 1)}
                    >
                      <Text style={styles.confirmBtnText}>
                        Add to Cart · LKR {effectivePrice.toLocaleString()}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })() : null}
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorTitle: { fontSize: 20, fontWeight: '700', marginTop: 12 },
  errorDesc: { textAlign: 'center', marginTop: 4 },
  backBtn: { marginTop: 16, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 12 },
  backBtnText: { color: '#FFFFFF', fontWeight: '700' },
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerIconBtn: { padding: 6 },
  headerTitle: { fontSize: 18, fontWeight: '700', flex: 1, textAlign: 'center' },
  scrollContent: { paddingBottom: 105 },
  heroContainer: { height: 180, width: '100%', position: 'relative' },
  heroImage: { height: '100%', width: '100%' },
  heroPlaceholder: { height: '100%', alignItems: 'center', justifyContent: 'center' },
  profileBadge: {
    width: 64,
    height: 64,
    borderRadius: 16,
    position: 'absolute',
    bottom: -20,
    left: 16,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  detailsHeader: { padding: 16, paddingTop: 26 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  restaurantName: { fontSize: 24, fontWeight: '700', flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  areaText: { fontSize: 14, flex: 1 },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statText: { fontSize: 12, fontWeight: '600' },
  tabsRow: { flexDirection: 'row', borderBottomWidth: 1 },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabText: { fontSize: 13, fontWeight: '600' },
  tabContent: { padding: 16 },
  cardSection: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 12 },
  sectionHeading: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  bodyText: { fontSize: 14, lineHeight: 21 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  infoText: { fontSize: 14 },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  dayText: { fontSize: 12, fontWeight: '700' },
  hoursText: { fontSize: 12 },
  categoryTitle: { fontSize: 18, fontWeight: '700', marginBottom: 10 },
  menuCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  menuImage: { width: 70, height: 70, borderRadius: 10 },
  menuItemName: { fontSize: 15, fontWeight: '700' },
  menuItemDesc: { fontSize: 13 },
  menuItemPrice: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  promoCard: {
    backgroundColor: '#F0E6D6',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: brand.gold,
  },
  promoBadge: { backgroundColor: brand.coral, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start' },
  promoBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  promoTitle: { fontSize: 17, fontWeight: '700', color: brand.ink, marginTop: 6 },
  promoDesc: { fontSize: 13, color: brand.muted, marginTop: 2 },
  promoDiscount: { fontSize: 15, fontWeight: '800', color: brand.coral, marginTop: 8 },
  reviewCard: { borderWidth: 1, padding: 14, borderRadius: 14, marginBottom: 10 },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  reviewUser: { fontWeight: '700' },
  reviewRating: { fontWeight: '700', color: brand.gold },
  reviewComment: { fontSize: 13, lineHeight: 19 },
  reviewPhoto: { width: 88, height: 88, borderRadius: 10 },
  ownerReply: { marginTop: 8, padding: 8, borderRadius: 8 },
  ownerReplyTag: { fontSize: 11, fontWeight: '700' },
  ownerReplyText: { fontSize: 12, marginTop: 2 },
  emptyText: { textAlign: 'center', marginTop: 20 },
  bottomActionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    padding: 12,
    gap: 10,
    borderTopWidth: 1,
  },
  bookBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bookBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  waitlistBtn: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 14,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  waitlistBtnText: { fontWeight: '700', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 28 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '700', flex: 1 },
  label: { fontSize: 14, fontWeight: '600', marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, height: 46, fontSize: 15 },
  timeSlots: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  slotBtn: { paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderRadius: 10 },
  slotText: { fontSize: 13, fontWeight: '600' },
  slotCapacity: { fontSize: 9, marginTop: 2 },
  partyRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  partyChip: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  partyChipText: { fontWeight: '700' },
  depositNotice: { flexDirection: 'row', gap: 8, backgroundColor: '#F0E6D6', padding: 10, borderRadius: 10, marginTop: 14 },
  depositNoticeText: { color: brand.coral, fontSize: 12, flex: 1, lineHeight: 16 },
  confirmBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 16 },
  confirmBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  menuHint: { fontSize: 12, marginBottom: 12, lineHeight: 18 },
  cartBanner: {
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
    gap: 10,
  },
  cartBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cartIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBannerTitle: { fontSize: 14, fontWeight: '700' },
  cartBannerSub: { fontSize: 12, marginTop: 2 },
  cartBannerActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  cartClearBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  cartClearText: { fontSize: 12, fontWeight: '600' },
  cartBookBtn: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7 },
  cartBookText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  menuTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  menuBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 8,
  },
  menuOriginalPrice: { fontSize: 11, textDecorationLine: 'line-through' },
  discountPill: { backgroundColor: brand.coral, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  discountPillText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  unavailableBadge: { color: brand.coral, fontSize: 11, fontWeight: '700' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  addBtnText: { fontSize: 12, fontWeight: '700' },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepperBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperQty: { fontSize: 13, fontWeight: '700', minWidth: 18, textAlign: 'center' },
  stepperBtnLg: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperQtyLg: { fontSize: 16, fontWeight: '700', minWidth: 24, textAlign: 'center' },
  preorderBox: { borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 14, gap: 6 },
  preorderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  preorderTitle: { fontSize: 13, fontWeight: '700' },
  preorderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  preorderItemName: { fontSize: 13, flex: 1 },
  preorderItemPrice: { fontSize: 13, fontWeight: '600' },
  preorderDivider: { height: 1, marginVertical: 4 },
  preorderMeta: { fontSize: 12 },
  preorderTotalLabel: { fontSize: 14, fontWeight: '700' },
  preorderTotalValue: { fontSize: 15, fontWeight: '800' },
  itemModalImage: { width: '100%', height: 180, borderRadius: 16, marginBottom: 12 },
  itemModalCategory: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  itemModalPrice: { fontSize: 20, fontWeight: '800' },
  itemModalActions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
});
