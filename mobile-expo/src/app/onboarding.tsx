import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { auth } from '@/lib/firebase';
import { api } from '@/lib/api';
import { brand } from '@/constants/brand';
import { useTheme } from '@/hooks/use-theme';

const TOTAL_STEPS = 4;

const CUISINES = [
  { label: '🍛 Sri Lankan', value: 'Sri Lankan' },
  { label: '🍕 Italian', value: 'Italian' },
  { label: '🍣 Japanese', value: 'Japanese' },
  { label: '🥢 Chinese', value: 'Chinese' },
  { label: '🫓 Indian', value: 'Indian' },
  { label: '🦞 Seafood', value: 'Seafood' },
  { label: '🍜 Thai', value: 'Thai' },
  { label: '🥗 Middle Eastern', value: 'Middle Eastern' },
  { label: '🍔 Burgers', value: 'Burgers' },
  { label: '🌿 Vegan', value: 'Vegan' },
  { label: '🍖 BBQ', value: 'BBQ' },
  { label: '☕ Café', value: 'Café' },
];

const DIETARY = [
  { label: '🥦 Vegetarian', value: 'Vegetarian' },
  { label: '🌱 Vegan', value: 'Vegan' },
  { label: '☪️ Halal', value: 'Halal' },
  { label: '🌾 Gluten-Free', value: 'Gluten-Free' },
  { label: '🥛 Dairy-Free', value: 'Dairy-Free' },
  { label: '🥜 Nut-Free', value: 'Nut-Free' },
  { label: '✅ No Restrictions', value: 'None' },
];

const BUDGETS = [
  { label: '💵 Budget-friendly', value: 'BUDGET', sub: 'Under LKR 1,000' },
  { label: '💳 Moderate', value: 'MODERATE', sub: 'LKR 1,000–3,000' },
  { label: '✨ Upscale', value: 'EXPENSIVE', sub: 'LKR 3,000–6,000' },
  { label: '👑 Fine Dining', value: 'FINE_DINING', sub: 'LKR 6,000+' },
] as const;

// Aligned with PreferencesScreen values
const OCCASIONS = [
  { label: '💑 Date Night', value: 'Date Night' },
  { label: '👨‍👩‍👧 Family', value: 'Family' },
  { label: '💼 Business', value: 'Business' },
  { label: '🍻 Casual', value: 'Casual' },
  { label: '🎂 Birthday', value: 'Birthday' },
  { label: '🎉 Celebration', value: 'Celebration' },
];

const STEPS = [
  {
    title: 'What cuisines do you love?',
    subtitle: "Pick as many as you like — we'll personalise your recommendations.",
    icon: 'restaurant-outline' as const,
  },
  {
    title: 'Any dietary preferences?',
    subtitle: "We'll make sure every suggestion suits your needs.",
    icon: 'leaf-outline' as const,
  },
  {
    title: "What's your usual budget?",
    subtitle: 'This helps us suggest the right places for you.',
    icon: 'wallet-outline' as const,
  },
  {
    title: 'What occasions do you dine for?',
    subtitle: "We'll tailor our picks to your lifestyle.",
    icon: 'calendar-outline' as const,
  },
];

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: theme.card, borderColor: theme.border },
        selected && { backgroundColor: theme.primary, borderColor: theme.primary },
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? '#FFFFFF' : theme.text }]}>{label}</Text>
      {selected && (
        <Ionicons name="checkmark-circle" size={14} color="#fff" style={{ marginLeft: 4 }} />
      )}
    </Pressable>
  );
}

function BudgetCard({
  label,
  sub,
  selected,
  onPress,
}: {
  label: string;
  sub: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.budgetCard,
        { backgroundColor: theme.card, borderColor: theme.border },
        selected && { borderColor: theme.primary, backgroundColor: theme.backgroundElement },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.budgetLabel, { color: selected ? theme.primary : theme.text }]}>{label}</Text>
        <Text style={[styles.budgetSub, { color: selected ? theme.primary : theme.textSecondary }]}>{sub}</Text>
      </View>
      {selected && <Ionicons name="checkmark-circle" size={22} color={theme.primary} />}
    </Pressable>
  );
}

export default function OnboardingScreen() {
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([]);
  const [selectedDietary, setSelectedDietary] = useState<string[]>([]);
  const [selectedBudget, setSelectedBudget] = useState<string>('');
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const progressAnim = useRef(new Animated.Value(1 / TOTAL_STEPS)).current;

  const animateProgress = (nextStep: number) => {
    Animated.spring(progressAnim, {
      toValue: (nextStep + 1) / TOTAL_STEPS,
      useNativeDriver: false,
      tension: 60,
      friction: 10,
    }).start();
  };

  const goNext = () => {
    const next = step + 1;
    if (next < TOTAL_STEPS) {
      setStep(next);
      animateProgress(next);
    }
  };

  const goBack = () => {
    if (step > 0) {
      const prev = step - 1;
      setStep(prev);
      animateProgress(prev);
    }
  };

  const toggle = (value: string, list: string[], setList: (v: string[]) => void) => {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const skip = async () => {
    setSaving(true);
    try {
      const user = auth.currentUser;
      if (user) {
        await api('/api/auth/register', {
          method: 'POST',
          body: {
            firebaseUid: user.uid,
            email: user.email ?? '',
            ...(user.displayName ? { name: user.displayName } : {}),
          },
        }).catch(() => undefined);
      }
    } finally {
      setSaving(false);
      router.replace('/(tabs)/explore');
    }
  };

  const finish = async () => {
    setSaving(true);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Not authenticated');
      const dietary = selectedDietary.filter((d) => d !== 'None');
      // 1. Ensure user record exists in PostgreSQL
      await api('/api/auth/register', {
        method: 'POST',
        body: {
          firebaseUid: user.uid,
          email: user.email ?? '',
          ...(user.displayName ? { name: user.displayName } : {}),
          cuisines: selectedCuisines,
          dietaryRestrictions: dietary,
          budgetPreference: selectedBudget || undefined,
          occasions: selectedOccasions,
        },
      });
      // 2. Always persist preferences via PUT /api/users/me/preferences (handles already-registered users)
      await api('/api/users/me/preferences', {
        method: 'PUT',
        body: {
          cuisines: selectedCuisines,
          dietaryRestrictions: dietary,
          ...(selectedBudget ? { budgetPreference: selectedBudget } : {}),
          preferredDiningTimes: [],
          seatingPreferences: [],
          occasions: selectedOccasions,
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('Onboarding save failed (non-fatal):', msg);
    } finally {
      setSaving(false);
      router.replace('/(tabs)/explore');
    }
  };

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const current = STEPS[step];

  return (
    <SafeAreaView style={[styles.page, { backgroundColor: theme.background }]}>
      <View style={[styles.progressTrack, { backgroundColor: theme.border }]}>
        <Animated.View style={[styles.progressFill, { width: progressWidth, backgroundColor: theme.primary }]} />
      </View>

      <View style={styles.header}>
        {step > 0 ? (
          <Pressable onPress={goBack} style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={22} color={theme.text} />
          </Pressable>
        ) : (
          <View style={styles.iconBtn} />
        )}
        <Text style={[styles.stepLabel, { color: theme.textSecondary }]}>
          {step + 1} of {TOTAL_STEPS}
        </Text>
        <Pressable onPress={skip} disabled={saving} style={styles.skipBtn}>
          <Text style={[styles.skipText, { color: theme.textSecondary }]}>Skip</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.iconBadge, { backgroundColor: theme.backgroundElement }]}>
          <Ionicons name={current.icon} size={28} color={theme.primary} />
        </View>

        <Text style={[styles.title, { color: theme.text }]}>{current.title}</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{current.subtitle}</Text>

        {step === 0 && (
          <View style={styles.chipWrap}>
            {CUISINES.map((c) => (
              <Chip
                key={c.value}
                label={c.label}
                selected={selectedCuisines.includes(c.value)}
                onPress={() => toggle(c.value, selectedCuisines, setSelectedCuisines)}
              />
            ))}
          </View>
        )}

        {step === 1 && (
          <View style={styles.chipWrap}>
            {DIETARY.map((d) => (
              <Chip
                key={d.value}
                label={d.label}
                selected={selectedDietary.includes(d.value)}
                onPress={() => toggle(d.value, selectedDietary, setSelectedDietary)}
              />
            ))}
          </View>
        )}

        {step === 2 && (
          <View style={styles.budgetList}>
            {BUDGETS.map((b) => (
              <BudgetCard
                key={b.value}
                label={b.label}
                sub={b.sub}
                selected={selectedBudget === b.value}
                onPress={() => setSelectedBudget(b.value)}
              />
            ))}
          </View>
        )}

        {step === 3 && (
          <View style={styles.chipWrap}>
            {OCCASIONS.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                selected={selectedOccasions.includes(o.value)}
                onPress={() => toggle(o.value, selectedOccasions, setSelectedOccasions)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
        {step < TOTAL_STEPS - 1 ? (
          <Pressable style={[styles.nextBtn, { backgroundColor: theme.primary }]} onPress={goNext}>
            <Text style={styles.nextBtnText}>Continue</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </Pressable>
        ) : (
          <Pressable
            style={[styles.nextBtn, { backgroundColor: brand.coral }]}
            onPress={finish}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.nextBtnText}>Let's Go! 🎉</Text>
            )}
          </Pressable>
        )}
        <Text style={[styles.footerNote, { color: theme.textSecondary }]}>
          You can update these anytime in your profile settings.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  progressTrack: { height: 5 },
  progressFill: { height: 5 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepLabel: { fontSize: 13, fontWeight: '700' },
  skipBtn: { paddingHorizontal: 8, paddingVertical: 8 },
  skipText: { fontSize: 13, fontWeight: '700' },
  content: { paddingHorizontal: 20, paddingBottom: 140, paddingTop: 8 },
  iconBadge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginBottom: 8,
    lineHeight: 32,
  },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 28 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 99,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  chipText: { fontSize: 14, fontWeight: '600' },
  budgetList: { gap: 12 },
  budgetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 16,
  },
  budgetLabel: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  budgetSub: { fontSize: 12 },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingBottom: 32,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 10,
    alignItems: 'center',
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    paddingVertical: 15,
    gap: 8,
    width: '100%',
  },
  nextBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  footerNote: { fontSize: 12, textAlign: 'center' },
});
