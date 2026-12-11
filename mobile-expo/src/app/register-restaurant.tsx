import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
import { auth } from '@/lib/firebase';

const AREAS = [
  'Colombo 01',
  'Colombo 02',
  'Colombo 03',
  'Colombo 04',
  'Colombo 05',
  'Colombo 07',
  'Dehiwala',
  'Mount Lavinia',
  'Nawala',
  'Rajagiriya',
];

const CUISINES = [
  'Sri Lankan',
  'Seafood',
  'Indian',
  'Italian',
  'Japanese',
  'Chinese',
  'Thai',
  'Cafe & Bakery',
  'BBQ & Grill',
  'Fine Dining',
];

const PRICE_RANGES = ['BUDGET', 'MODERATE', 'EXPENSIVE', 'FINE_DINING'] as const;

export default function RegisterRestaurantScreen() {
  const theme = useTheme();
  const styles = createStyles(theme);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);

  // Step 1: Owner Account
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');

  // Step 2: Restaurant Details
  const [restaurantName, setRestaurantName] = useState('');
  const [area, setArea] = useState('Colombo 03');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [website, setWebsite] = useState('');
  const [priceRange, setPriceRange] = useState<(typeof PRICE_RANGES)[number]>('MODERATE');
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>(['Sri Lankan']);

  // Step 3: Hours & Capacity
  const [openTime, setOpenTime] = useState('11:00');
  const [closeTime, setCloseTime] = useState('22:30');
  const [totalSeats, setTotalSeats] = useState('40');
  const [maxCapacity, setMaxCapacity] = useState('10');

  const toggleCuisine = (cuisine: string) => {
    setSelectedCuisines((prev) =>
      prev.includes(cuisine) ? prev.filter((c) => c !== cuisine) : [...prev, cuisine],
    );
  };

  const validateStep = (currentStep: 1 | 2 | 3): boolean => {
    if (currentStep === 1) {
      if (!ownerName.trim() || !email.trim() || password.length < 6) {
        Alert.alert('Missing details', 'Enter owner name, valid email, and a password (6+ characters).');
        return false;
      }
      return true;
    }
    if (currentStep === 2) {
      if (!restaurantName.trim() || !address.trim() || selectedCuisines.length === 0) {
        Alert.alert('Missing details', 'Enter restaurant name, address, and choose at least one cuisine.');
        return false;
      }
      return true;
    }
    if (!/^\d{2}:\d{2}$/.test(openTime.trim()) || !/^\d{2}:\d{2}$/.test(closeTime.trim())) {
      Alert.alert('Invalid hours', 'Enter opening and closing times in HH:MM format (e.g. 11:00).');
      return false;
    }
    if (Number(totalSeats) < 1 || Number(maxCapacity) < 1) {
      Alert.alert('Invalid capacity', 'Seats and max capacity must be at least 1.');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((prev) => (prev === 1 ? 2 : 3));
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(3)) return;
    setSubmitting(true);
    try {
      let credential;
      try {
        credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      } catch (authErr) {
        const code = (authErr as { code?: string }).code;
        if (code === 'auth/email-already-in-use') {
          credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        } else {
          throw authErr;
        }
      }

      await api('/api/auth/register', {
        method: 'POST',
        body: {
          firebaseUid: credential.user.uid,
          email: email.trim(),
          name: ownerName.trim(),
          phone: phone.trim() || undefined,
          role: 'RESTAURANT_ADMIN',
        },
      });

      const openingHours = {
        monday: { open: openTime.trim(), close: closeTime.trim() },
        tuesday: { open: openTime.trim(), close: closeTime.trim() },
        wednesday: { open: openTime.trim(), close: closeTime.trim() },
        thursday: { open: openTime.trim(), close: closeTime.trim() },
        friday: { open: openTime.trim(), close: closeTime.trim() },
        saturday: { open: openTime.trim(), close: closeTime.trim() },
        sunday: { open: openTime.trim(), close: closeTime.trim() },
      };

      await api('/api/restaurant-portal/restaurant', {
        method: 'POST',
        body: {
          name: restaurantName.trim(),
          description: description.trim() || undefined,
          address: address.trim(),
          area,
          phone: phone.trim() || undefined,
          email: email.trim(),
          website: website.trim() || undefined,
          cuisineTypes: selectedCuisines,
          priceRange,
          openingHours,
          totalSeats: Number(totalSeats),
          maxCapacity: Number(maxCapacity),
        },
      });

      Alert.alert(
        'Restaurant Submitted!',
        'Your restaurant account has been created and submitted for verification. Sign in to the AgentDine Web Portal to manage tables, menus, and reservations.',
        [{ text: 'Done', onPress: () => router.replace('/(tabs)/profile') }],
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not register restaurant.';
      Alert.alert('Registration Failed', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll={false}>
      <View style={styles.header}>
        <Pressable
          onPress={() => (step > 1 ? setStep((prev) => (prev === 3 ? 2 : 1)) : router.back())}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>PARTNER WITH AGENTDINE</Text>
          <Text style={styles.title}>Register Restaurant</Text>
        </View>
        <Text style={styles.stepIndicator}>Step {step}/3</Text>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${(step / 3) * 100}%` }]} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {step === 1 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Owner Account</Text>
              <Text style={styles.sectionSub}>
                Create the owner login you will use for the AgentDine Restaurant Portal.
              </Text>

              <Text style={styles.label}>Owner Full Name *</Text>
              <TextInput
                style={styles.input}
                value={ownerName}
                onChangeText={setOwnerName}
                placeholder="Kasun Perera"
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={styles.label}>Business Email *</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="owner@restaurant.lk"
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={styles.label}>Password (min 6 characters) *</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="••••••••"
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={styles.label}>Phone Number (Optional)</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="+94 77 123 4567"
                placeholderTextColor={theme.textSecondary}
              />
            </View>
          )}

          {step === 2 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Restaurant Details</Text>

              <Text style={styles.label}>Restaurant Name *</Text>
              <TextInput
                style={styles.input}
                value={restaurantName}
                onChangeText={setRestaurantName}
                placeholder="Cinnamon Harbour Kitchen"
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={styles.label}>Area *</Text>
              <View style={styles.chipWrap}>
                {AREAS.map((a) => (
                  <Pressable
                    key={a}
                    onPress={() => setArea(a)}
                    style={[styles.chip, area === a && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, area === a && styles.chipTextActive]}>{a}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>Street Address *</Text>
              <TextInput
                style={styles.input}
                value={address}
                onChangeText={setAddress}
                placeholder="42 Galle Road, Colombo 03"
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={styles.label}>Description (Optional)</Text>
              <TextInput
                style={[styles.input, { height: 84, paddingTop: 12, textAlignVertical: 'top' }]}
                multiline
                value={description}
                onChangeText={setDescription}
                placeholder="Tell diners what makes your venue special..."
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={styles.label}>Website (Optional)</Text>
              <TextInput
                style={styles.input}
                value={website}
                onChangeText={setWebsite}
                autoCapitalize="none"
                placeholder="https://yourrestaurant.lk"
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={styles.label}>Price Range *</Text>
              <View style={styles.chipWrap}>
                {PRICE_RANGES.map((pr) => (
                  <Pressable
                    key={pr}
                    onPress={() => setPriceRange(pr)}
                    style={[styles.chip, priceRange === pr && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, priceRange === pr && styles.chipTextActive]}>
                      {pr.replace('_', ' ')}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>Cuisines *</Text>
              <View style={styles.chipWrap}>
                {CUISINES.map((c) => {
                  const active = selectedCuisines.includes(c);
                  return (
                    <Pressable
                      key={c}
                      onPress={() => toggleCuisine(c)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{c}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {step === 3 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Hours & Seating Capacity</Text>
              <Text style={styles.sectionSub}>
                Set your standard daily schedule and seating capacity. You can customize per-day hours later in the Web Portal.
              </Text>

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Opening Time *</Text>
                  <TextInput
                    style={styles.input}
                    value={openTime}
                    onChangeText={setOpenTime}
                    placeholder="11:00"
                    placeholderTextColor={theme.textSecondary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Closing Time *</Text>
                  <TextInput
                    style={styles.input}
                    value={closeTime}
                    onChangeText={setCloseTime}
                    placeholder="22:30"
                    placeholderTextColor={theme.textSecondary}
                  />
                </View>
              </View>

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Total Seats *</Text>
                  <TextInput
                    style={styles.input}
                    value={totalSeats}
                    onChangeText={setTotalSeats}
                    keyboardType="number-pad"
                    placeholder="40"
                    placeholderTextColor={theme.textSecondary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Max Party Size *</Text>
                  <TextInput
                    style={styles.input}
                    value={maxCapacity}
                    onChangeText={setMaxCapacity}
                    keyboardType="number-pad"
                    placeholder="10"
                    placeholderTextColor={theme.textSecondary}
                  />
                </View>
              </View>

              <View style={styles.noticeBox}>
                <Ionicons name="information-circle" size={18} color={brand.coral} />
                <Text style={styles.noticeText}>
                  After registration, our admin team will verify your restaurant before it goes live to diners.
                </Text>
              </View>
            </View>
          )}

          <Pressable
            style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
            onPress={step < 3 ? handleNext : handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>
                {step < 3 ? 'Continue' : 'Submit Restaurant'}
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

type Palette = ReturnType<typeof useTheme>;

const createStyles = (theme: Palette) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
      backgroundColor: theme.card,
    },
    backBtn: { padding: 6 },
    eyebrow: { color: theme.accent, fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
    title: { color: theme.text, fontSize: 20, fontWeight: '800' },
    stepIndicator: { color: theme.primary, fontSize: 13, fontWeight: '700' },
    progressTrack: { height: 3, backgroundColor: theme.border, width: '100%' },
    progressFill: { height: 3, backgroundColor: theme.primary },
    content: { padding: 16, paddingBottom: 40, gap: 16 },
    card: {
      backgroundColor: theme.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 16,
    },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: theme.text },
    sectionSub: { fontSize: 13, color: theme.textSecondary, marginTop: 4, lineHeight: 19 },
    label: { fontSize: 13, fontWeight: '700', color: theme.text, marginTop: 14, marginBottom: 6 },
    input: {
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.background,
      color: theme.text,
      borderRadius: 12,
      paddingHorizontal: 12,
      height: 46,
      fontSize: 15,
    },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.background,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    chipActive: { backgroundColor: theme.primary, borderColor: theme.primary },
    chipText: { fontSize: 12, fontWeight: '600', color: theme.text },
    chipTextActive: { color: '#FFFFFF' },
    row2: { flexDirection: 'row', gap: 12 },
    noticeBox: {
      flexDirection: 'row',
      gap: 8,
      backgroundColor: '#F0E6D6',
      padding: 12,
      borderRadius: 12,
      marginTop: 16,
    },
    noticeText: { color: brand.coral, fontSize: 12, flex: 1, lineHeight: 17 },
    primaryBtn: {
      backgroundColor: theme.primary,
      paddingVertical: 15,
      borderRadius: 14,
      alignItems: 'center',
    },
    primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  });
