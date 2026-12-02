import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/screen';
import { PageHeader } from '@/components/page-header';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import type { DiningPreferences } from '@/types/mobile-types';

const GROUPS = [
  { key: 'cuisines', title: 'Favourite cuisines', items: ['Sri Lankan', 'Japanese', 'Italian', 'Indian', 'Chinese', 'Seafood', 'Thai', 'Middle Eastern'] },
  { key: 'dietaryRestrictions', title: 'Dietary needs', items: ['Vegetarian', 'Vegan', 'Halal', 'Gluten-Free', 'Dairy-Free', 'Nut-Free'] },
  { key: 'preferredDiningTimes', title: 'Preferred times', items: ['Breakfast', 'Lunch', 'Dinner', 'Late night'] },
  { key: 'seatingPreferences', title: 'Seating', items: ['Indoor', 'Outdoor', 'Window', 'Quiet area', 'Private room'] },
  { key: 'occasions', title: 'Dining occasions', items: ['Date Night', 'Family', 'Business', 'Birthday', 'Casual', 'Celebration'] },
] as const;

const BUDGETS = ['BUDGET', 'MODERATE', 'EXPENSIVE', 'FINE_DINING'] as const;

export default function PreferencesScreen() {
  const theme = useTheme();
  const [prefs, setPrefs] = useState<DiningPreferences>({
    cuisines: [],
    dietaryRestrictions: [],
    preferredDiningTimes: [],
    seatingPreferences: [],
    occasions: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<Partial<DiningPreferences>>('/api/users/me/preferences')
      .then((p) =>
        setPrefs({
          cuisines: Array.isArray(p?.cuisines) ? p.cuisines : [],
          dietaryRestrictions: Array.isArray(p?.dietaryRestrictions) ? p.dietaryRestrictions : [],
          preferredDiningTimes: Array.isArray(p?.preferredDiningTimes) ? p.preferredDiningTimes : [],
          seatingPreferences: Array.isArray(p?.seatingPreferences) ? p.seatingPreferences : [],
          occasions: Array.isArray(p?.occasions) ? p.occasions : [],
          budgetPreference: p?.budgetPreference,
        }),
      )
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Could not load dining preferences.'),
      )
      .finally(() => setLoading(false));
  }, []);

  const toggle = (key: (typeof GROUPS)[number]['key'], value: string) =>
    setPrefs((p) => ({
      ...p,
      [key]: p[key].includes(value) ? p[key].filter((v) => v !== value) : [...p[key], value],
    }));

  const save = async () => {
    setSaving(true);
    try {
      await api('/api/users/me/preferences', { method: 'PUT', body: prefs });
      Alert.alert('Preferences saved', 'Recommendations will use your updated choices.');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not save preferences.';
      Alert.alert('Save failed', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Dining preferences" subtitle="Personalise discovery and AI recommendations" />
      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : error ? (
        <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
      ) : (
        <>
          {GROUPS.map((group) => (
            <View
              key={group.key}
              style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}
            >
              <Text style={[styles.title, { color: theme.text }]}>{group.title}</Text>
              <View style={styles.chips}>
                {group.items.map((item) => {
                  const selected = prefs[group.key].includes(item);
                  return (
                    <Pressable
                      key={item}
                      onPress={() => toggle(group.key, item)}
                      style={[
                        styles.chip,
                        { borderColor: theme.border },
                        selected && { backgroundColor: theme.primary, borderColor: theme.primary },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: selected ? '#FFF' : theme.text }]}>
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}

          <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.title, { color: theme.text }]}>Usual budget</Text>
            <View style={styles.chips}>
              {BUDGETS.map((item) => {
                const selected = prefs.budgetPreference === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setPrefs((p) => ({ ...p, budgetPreference: item }))}
                    style={[
                      styles.chip,
                      { borderColor: theme.border },
                      selected && { backgroundColor: theme.primary, borderColor: theme.primary },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: selected ? '#FFF' : theme.text }]}>
                      {item.replace('_', ' ')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            style={[styles.button, { backgroundColor: theme.primary, opacity: saving ? 0.6 : 1 }]}
            onPress={save}
            disabled={saving}
          >
            <Text style={styles.buttonText}>{saving ? 'Saving…' : 'Save preferences'}</Text>
          </Pressable>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { borderWidth: 1, borderRadius: 18, padding: 15, gap: 10 },
  title: { fontWeight: '800', fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '600' },
  button: { padding: 14, borderRadius: 14, alignItems: 'center' },
  buttonText: { color: '#FFF', fontWeight: '800' },
  errorText: { textAlign: 'center', padding: 20 },
});
