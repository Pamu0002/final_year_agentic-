import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Screen } from '@/components/screen';
import { brand } from '@/constants/brand';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Reservation } from '@/types/mobile-types';
import { BookingJourney } from '@/components/booking-journey';
import { useTheme } from '@/hooks/use-theme';

const formatDate = (dateStr: string) => dateStr.slice(0, 10);

export default function ReservationsScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'upcoming' | 'past'>('upcoming');

  const [selectedRes, setSelectedRes] = useState<Reservation | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editParty, setEditParty] = useState('2');
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchReservations = useCallback(() => {
    if (!user) {
      setReservations([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    api<Reservation[]>('/api/reservations')
      .then((data) => setReservations(data))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Could not fetch reservations.'),
      )
      .finally(() => setLoading(false));
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      fetchReservations();
    }, [fetchReservations]),
  );

  const openDetails = (reservation: Reservation) => {
    setSelectedRes(reservation);
    setEditDate(formatDate(reservation.date));
    setEditTime(reservation.time);
    setEditParty(String(reservation.partySize));
    setEditing(false);
  };

  const saveReschedule = async () => {
    if (!selectedRes) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(editDate.trim())) {
      Alert.alert('Invalid date', 'Please enter the date as YYYY-MM-DD (e.g. 2026-12-15).');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(editTime.trim())) {
      Alert.alert('Invalid time', 'Please enter the time as HH:MM (e.g. 19:00).');
      return;
    }
    const partyNum = Number(editParty);
    if (!Number.isInteger(partyNum) || partyNum < 1 || partyNum > 20) {
      Alert.alert('Invalid party size', 'Party size must be between 1 and 20 guests.');
      return;
    }

    setSavingEdit(true);
    try {
      await api(`/api/reservations/${selectedRes.id}`, {
        method: 'PUT',
        body: { date: editDate.trim(), time: editTime.trim(), partySize: partyNum },
      });
      setEditing(false);
      setSelectedRes(null);
      fetchReservations();
      Alert.alert('Reservation updated', 'Your new booking details have been saved.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not reschedule booking.';
      Alert.alert('Could not reschedule', msg);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCompleteDeposit = async (reservation: Reservation) => {
    setPaying(true);
    try {
      const checkout = await api<{ paymentUrl: string; sessionId?: string }>(
        '/api/payments/checkout-session',
        {
          method: 'POST',
          body: {
            reservationId: reservation.id,
            orderItems: reservation.payment?.orderItems ?? [],
          },
        },
      );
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
            'Payment received',
            'Your deposit is confirmed. Waiting for the restaurant to approve your table.',
          );
        }
      }
      setSelectedRes(null);
      fetchReservations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not start payment checkout.';
      Alert.alert('Payment Error', msg);
    } finally {
      setPaying(false);
    }
  };

  const handleCancelReservation = async (resId: string) => {
    Alert.alert(
      'Cancel Reservation?',
      'Are you sure you want to cancel this booking?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            setCancelling(true);
            try {
              await api(`/api/reservations/${resId}`, { method: 'DELETE' });
              setSelectedRes(null);
              fetchReservations();
              Alert.alert('Reservation Cancelled', 'Your table reservation has been cancelled.');
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Failed to cancel reservation.';
              Alert.alert('Cancellation Error', msg);
            } finally {
              setCancelling(false);
            }
          },
        },
      ],
    );
  };

  const isPastDate = (dateStr: string) => {
    const today = new Date().toISOString().slice(0, 10);
    return formatDate(dateStr) < today;
  };

  const isClosedStatus = (status: string) => ['CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(status);

  const filteredReservations = reservations.filter((r) => {
    const pastOrDone = isPastDate(r.date) || isClosedStatus(r.status);
    return filterTab === 'upcoming' ? !pastOrDone : pastOrDone;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'CONFIRMED':
        return { bg: brand.mint, color: brand.green, label: 'Confirmed' };
      case 'PENDING':
        return { bg: '#F7ECD6', color: '#8A5B13', label: 'Awaiting restaurant' };
      case 'MODIFIED':
        return { bg: '#F7ECD6', color: '#8A5B13', label: 'Awaiting reconfirmation' };
      case 'CHECKED_IN':
        return { bg: '#E5EDF8', color: '#315C91', label: 'Checked in' };
      case 'COMPLETED':
        return { bg: '#E0F2FE', color: '#0369A1', label: 'Completed' };
      case 'CANCELLED':
        return { bg: '#FEE2E2', color: '#DC2626', label: 'Cancelled' };
      case 'NO_SHOW':
        return { bg: '#FEE2E2', color: '#DC2626', label: 'No show' };
      default:
        return { bg: brand.cream, color: brand.ink, label: status };
    }
  };

  if (!user) {
    return (
      <Screen style={{ paddingHorizontal: 16 }}>
        <Text style={[styles.eyebrow, { color: theme.accent }]}>MY DINING</Text>
        <Text style={[styles.title, { color: theme.text }]}>Bookings & payments</Text>

        <View style={[styles.authLockCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="calendar-outline" size={42} color={theme.primary} />
          <Text style={[styles.authLockTitle, { color: theme.text }]}>Sign in to View Bookings</Text>
          <Text style={[styles.authLockCopy, { color: theme.textSecondary }]}>
            Keep all your table reservations, active dates, party details, and deposit receipts in one calm place.
          </Text>
          <Pressable style={[styles.authSignInBtn, { backgroundColor: theme.primary }]} onPress={() => router.push('/sign-in')}>
            <Text style={styles.authSignInText}>Sign in or Create Account</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen style={{ paddingHorizontal: 16 }}>
      <Text style={[styles.eyebrow, { color: theme.accent }]}>MY DINING</Text>
      <Text style={[styles.title, { color: theme.text }]}>Bookings & payments</Text>
      <Text style={[styles.intro, { color: theme.textSecondary }]}>
        Follow each table from deposit to restaurant confirmation, dining, and review.
      </Text>

      {/* Filter Tabs */}
      <View style={[styles.tabContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Pressable
          style={[styles.tabBtn, filterTab === 'upcoming' && { backgroundColor: theme.primary }]}
          onPress={() => setFilterTab('upcoming')}
        >
          <Text style={[styles.tabText, { color: filterTab === 'upcoming' ? theme.onPrimary : theme.textSecondary }]}>
            Upcoming
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tabBtn, filterTab === 'past' && { backgroundColor: theme.primary }]}
          onPress={() => setFilterTab('past')}
        >
          <Text style={[styles.tabText, { color: filterTab === 'past' ? theme.onPrimary : theme.textSecondary }]}>
            Past & Cancelled
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />
      ) : error ? (
        <View style={[styles.errorContainer, { backgroundColor: theme.backgroundElement }]}>
          <Ionicons name="cloud-offline-outline" size={24} color={brand.coral} />
          <Text style={[styles.errorText, { color: theme.text }]}>{error}</Text>
        </View>
      ) : filteredReservations.length === 0 ? (
        <View style={[styles.empty, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.emptyIcon, { backgroundColor: theme.backgroundElement }]}>
            <Ionicons name="calendar-outline" size={34} color={theme.primary} />
          </View>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No {filterTab} reservations</Text>
          <Text style={[styles.copy, { color: theme.textSecondary }]}>
            Discover restaurants and reserve your table in just a few taps.
          </Text>
          <Pressable style={[styles.findBtn, { backgroundColor: theme.primary }]} onPress={() => router.push('/(tabs)/explore')}>
            <Text style={styles.findBtnText}>Find a restaurant</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.list}>
          {filteredReservations.map((res) => {
            const badge = getStatusBadge(res.status);
            const needsDeposit =
              res.payment?.status !== 'SUCCEEDED' &&
              ['PENDING', 'MODIFIED', 'CONFIRMED'].includes(res.status) &&
              !isPastDate(res.date);
            return (
              <Pressable
                key={res.id}
                style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
                onPress={() => openDetails(res)}
              >
                <View style={styles.cardHeader}>
                  <Text style={[styles.resName, { color: theme.text }]}>{res.restaurant?.name || 'Restaurant'}</Text>
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.badgeText, { color: badge.color }]}>{badge.label}</Text>
                  </View>
                </View>

                <View style={styles.cardDetailRow}>
                  <Ionicons name="location-outline" size={16} color={theme.textSecondary} />
                  <Text style={[styles.detailText, { color: theme.textSecondary }]}>
                    {res.restaurant?.area || 'Location'}
                  </Text>
                </View>

                <View style={styles.cardDetailRow}>
                  <Ionicons name="time-outline" size={16} color={theme.textSecondary} />
                  <Text style={[styles.detailText, { color: theme.textSecondary }]}>
                    {formatDate(res.date)} at {res.time} · {res.partySize} guests
                  </Text>
                </View>

                <View style={styles.paymentSummary}>
                  <Ionicons name="card-outline" size={15} color={theme.primary} />
                  <Text style={[styles.paymentText, { color: theme.text }]}>
                    {res.payment?.status === 'SUCCEEDED'
                      ? `${res.payment.currency} ${res.payment.amount.toLocaleString()} paid`
                      : res.payment?.status === 'REFUNDED'
                        ? 'Deposit refunded'
                        : 'Deposit payment required'}
                  </Text>
                </View>

                <BookingJourney reservation={res} compact />

                {needsDeposit && (
                  <Pressable
                    style={[styles.payNowBtn, { backgroundColor: theme.primary }]}
                    onPress={() => handleCompleteDeposit(res)}
                    disabled={paying}
                  >
                    <Ionicons name="card-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.payNowBtnText}>
                      {paying ? 'Opening checkout…' : 'Complete deposit payment'}
                    </Text>
                  </Pressable>
                )}

                {res.status === 'COMPLETED' && (
                  <Pressable
                    style={[styles.reviewBtn, { borderColor: theme.primary }]}
                    onPress={() =>
                      router.push({
                        pathname: '/review/[reservationId]',
                        params: { reservationId: res.id, restaurantName: res.restaurant?.name ?? '' },
                      })
                    }
                  >
                    <Ionicons name="star-outline" size={16} color={theme.primary} />
                    <Text style={[styles.reviewBtnText, { color: theme.primary }]}>
                      {res.review ? 'Edit your review' : 'Write a review'}
                    </Text>
                  </Pressable>
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Reservation Detail Modal */}
      <Modal visible={!!selectedRes} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          {selectedRes && (
            <ScrollView
              style={[styles.modalCard, { backgroundColor: theme.card }]}
              contentContainerStyle={styles.modalCardContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Reservation Details</Text>
                <Pressable onPress={() => setSelectedRes(null)}>
                  <Ionicons name="close" size={22} color={theme.text} />
                </Pressable>
              </View>

              <Text style={[styles.venueTitle, { color: theme.text }]}>{selectedRes.restaurant?.name}</Text>
              <Text style={[styles.venueArea, { color: theme.textSecondary }]}>{selectedRes.restaurant?.area}</Text>

              <View style={[styles.modalMetaCard, { backgroundColor: theme.backgroundElement }]}>
                <View style={styles.metaLine}>
                  <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Date & Time:</Text>
                  <Text style={[styles.metaVal, { color: theme.text }]}>
                    {formatDate(selectedRes.date)} at {selectedRes.time}
                  </Text>
                </View>

                <View style={styles.metaLine}>
                  <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Guests:</Text>
                  <Text style={[styles.metaVal, { color: theme.text }]}>{selectedRes.partySize} People</Text>
                </View>

                <View style={styles.metaLine}>
                  <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Status:</Text>
                  <Text style={[styles.metaVal, { color: getStatusBadge(selectedRes.status).color }]}>
                    {getStatusBadge(selectedRes.status).label}
                  </Text>
                </View>

                {selectedRes.specialRequests && (
                  <View style={styles.metaLine}>
                    <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Requests:</Text>
                    <Text style={[styles.metaVal, { color: theme.text, flex: 1, textAlign: 'right' }]}>
                      {selectedRes.specialRequests}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.modalSectionHeader}>
                <Text style={[styles.modalSectionTitle, { color: theme.text }]}>Booking progress</Text>
                <Text style={[styles.modalSectionCaption, { color: theme.primary }]}>Live status</Text>
              </View>
              <BookingJourney reservation={selectedRes} />

              {editing && (
                <View style={[styles.editCard, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.modalSectionTitle, { color: theme.text }]}>New reservation details</Text>
                  <TextInput
                    style={[styles.editInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                    value={editDate}
                    onChangeText={setEditDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={theme.textSecondary}
                  />
                  <TextInput
                    style={[styles.editInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                    value={editTime}
                    onChangeText={setEditTime}
                    placeholder="HH:MM"
                    placeholderTextColor={theme.textSecondary}
                  />
                  <TextInput
                    style={[styles.editInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                    value={editParty}
                    onChangeText={setEditParty}
                    keyboardType="number-pad"
                    placeholder="Party size"
                    placeholderTextColor={theme.textSecondary}
                  />
                  <Pressable
                    style={[styles.saveEditBtn, { backgroundColor: theme.primary }]}
                    onPress={saveReschedule}
                    disabled={savingEdit}
                  >
                    <Text style={styles.saveEditText}>{savingEdit ? 'Saving…' : 'Save changes'}</Text>
                  </Pressable>
                </View>
              )}

              <View style={[styles.paymentCard, { backgroundColor: theme.backgroundElement }]}>
                <View style={[styles.paymentCardIcon, { backgroundColor: theme.card }]}>
                  <Ionicons name="receipt-outline" size={18} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.paymentCardLabel, { color: theme.textSecondary }]}>Reservation deposit</Text>
                  <Text style={[styles.paymentCardValue, { color: theme.text }]}>
                    {selectedRes.payment
                      ? `${selectedRes.payment.currency} ${selectedRes.payment.amount.toLocaleString()} · ${selectedRes.payment.status}`
                      : 'Payment not completed'}
                  </Text>
                </View>
                {selectedRes.payment?.receiptUrl && (
                  <Pressable onPress={() => WebBrowser.openBrowserAsync(selectedRes.payment!.receiptUrl!)}>
                    <Text style={[styles.receiptLink, { color: theme.primary }]}>Receipt</Text>
                  </Pressable>
                )}
              </View>

              {!isClosedStatus(selectedRes.status) && !isPastDate(selectedRes.date) && (
                <View style={{ gap: 10 }}>
                  {selectedRes.payment?.status !== 'SUCCEEDED' &&
                    ['PENDING', 'MODIFIED', 'CONFIRMED'].includes(selectedRes.status) && (
                      <Pressable
                        style={[styles.payNowBtn, { backgroundColor: theme.primary }]}
                        onPress={() => handleCompleteDeposit(selectedRes)}
                        disabled={paying}
                      >
                        {paying ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <>
                            <Ionicons name="card-outline" size={18} color="#FFFFFF" />
                            <Text style={styles.payNowBtnText}>Complete Deposit Payment</Text>
                          </>
                        )}
                      </Pressable>
                    )}

                  {['PENDING', 'MODIFIED', 'CONFIRMED'].includes(selectedRes.status) && (
                    <Pressable
                      style={[styles.rescheduleBtn, { borderColor: theme.primary }]}
                      onPress={() => setEditing((value) => !value)}
                    >
                      <Text style={[styles.rescheduleText, { color: theme.primary }]}>
                        {editing ? 'Close rescheduling' : 'Reschedule booking'}
                      </Text>
                    </Pressable>
                  )}

                  <Pressable
                    style={styles.cancelActionBtn}
                    onPress={() => handleCancelReservation(selectedRes.id)}
                    disabled={cancelling}
                  >
                    {cancelling ? (
                      <ActivityIndicator color="#DC2626" />
                    ) : (
                      <Text style={styles.cancelActionText}>Cancel Booking</Text>
                    )}
                  </Pressable>
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontWeight: '800', letterSpacing: 1.4, fontSize: 12 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.8, marginBottom: 12 },
  intro: { fontSize: 14, lineHeight: 20, marginTop: -10, marginBottom: 4 },
  authLockCard: {
    marginTop: 40,
    alignItems: 'center',
    padding: 28,
    gap: 12,
    borderWidth: 1,
    borderRadius: 24,
  },
  authLockTitle: { fontSize: 20, fontWeight: '800' },
  authLockCopy: { textAlign: 'center', fontSize: 14, lineHeight: 21 },
  authSignInBtn: { marginTop: 8, paddingVertical: 13, paddingHorizontal: 22, borderRadius: 14 },
  authSignInText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  tabContainer: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    marginBottom: 16,
  },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabText: { fontWeight: '600', fontSize: 13 },
  empty: {
    marginTop: 20,
    alignItems: 'center',
    padding: 24,
    gap: 12,
    borderWidth: 1,
    borderRadius: 20,
  },
  emptyIcon: { height: 64, width: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  copy: { lineHeight: 20, textAlign: 'center', fontSize: 14 },
  findBtn: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12 },
  findBtnText: { color: '#FFFFFF', fontWeight: '700' },
  errorContainer: { marginTop: 20, padding: 14, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  errorText: { fontSize: 13, flex: 1 },
  list: { gap: 12, paddingBottom: 24 },
  card: { padding: 16, borderWidth: 1, borderRadius: 20, gap: 8 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  resName: { fontSize: 17, fontWeight: '700', flex: 1 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  cardDetailRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailText: { fontSize: 13 },
  paymentSummary: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  paymentText: { fontWeight: '600', fontSize: 12 },
  payNowBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, paddingVertical: 12 },
  payNowBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  reviewBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingVertical: 10 },
  reviewBtnText: { fontWeight: '800', fontSize: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '90%' },
  modalCardContent: { padding: 20, paddingBottom: 30 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  venueTitle: { fontSize: 22, fontWeight: '700' },
  venueArea: { fontSize: 14, marginBottom: 14 },
  modalMetaCard: { borderRadius: 14, padding: 14, gap: 8, marginBottom: 16 },
  metaLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  metaLabel: { fontWeight: '600', fontSize: 13 },
  metaVal: { fontWeight: '700', fontSize: 13 },
  modalSectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  modalSectionTitle: { fontSize: 15, fontWeight: '800' },
  modalSectionCaption: { fontSize: 11, fontWeight: '700' },
  paymentCard: { flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 15, padding: 13, marginTop: 12, marginBottom: 16 },
  paymentCardIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  paymentCardLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  paymentCardValue: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  receiptLink: { fontWeight: '800', fontSize: 12 },
  editCard: { borderRadius: 16, padding: 13, gap: 8, marginTop: 12 },
  editInput: { borderWidth: 1, borderRadius: 11, padding: 10 },
  saveEditBtn: { borderRadius: 11, padding: 11, alignItems: 'center' },
  saveEditText: { color: '#FFF', fontWeight: '800' },
  rescheduleBtn: { borderWidth: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center' },
  rescheduleText: { fontWeight: '800' },
  cancelActionBtn: {
    borderWidth: 1,
    borderColor: '#DC2626',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  cancelActionText: { color: '#DC2626', fontWeight: '700', fontSize: 15 },
});
