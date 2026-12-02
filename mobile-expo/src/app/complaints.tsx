import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '@/components/screen';
import { PageHeader } from '@/components/page-header';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import type { Complaint } from '@/types/mobile-types';

export default function ComplaintsScreen() {
  const theme = useTheme();
  const [items, setItems] = useState<Complaint[]>([]);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () =>
    api<Complaint[]>('/api/users/me/complaints')
      .then((data) => {
        setItems(data);
        setError(null);
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Could not load complaints.'),
      )
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const submit = async () => {
    if (!subject.trim() || !description.trim()) {
      Alert.alert('Missing details', 'Add a subject and description.');
      return;
    }
    setSaving(true);
    try {
      await api('/api/users/me/complaints', {
        method: 'POST',
        body: { subject: subject.trim(), description: description.trim() },
      });
      setSubject('');
      setDescription('');
      await load();
      Alert.alert('Submitted', 'Your complaint was sent to the support team.');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not submit complaint.';
      Alert.alert('Could not submit', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Complaints & support" subtitle="Submit an issue and track its resolution" />
      <View style={[styles.form, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.label, { color: theme.text }]}>Subject</Text>
        <TextInput
          value={subject}
          onChangeText={setSubject}
          style={[styles.input, { borderColor: theme.border, color: theme.text, backgroundColor: theme.background }]}
          placeholder="What happened?"
          placeholderTextColor={theme.textSecondary}
        />
        <Text style={[styles.label, { color: theme.text }]}>Description</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          style={[
            styles.input,
            styles.area,
            { borderColor: theme.border, color: theme.text, backgroundColor: theme.background },
          ]}
          multiline
          placeholder="Share the details…"
          placeholderTextColor={theme.textSecondary}
        />
        <Pressable
          style={[styles.button, { backgroundColor: theme.primary, opacity: saving ? 0.6 : 1 }]}
          onPress={submit}
          disabled={saving}
        >
          <Text style={styles.buttonText}>{saving ? 'Submitting…' : 'Submit complaint'}</Text>
        </Pressable>
      </View>

      <Text style={[styles.section, { color: theme.accent }]}>YOUR REQUESTS</Text>
      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : error ? (
        <Text style={[styles.empty, { color: theme.danger }]}>{error}</Text>
      ) : items.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textSecondary }]}>No complaints submitted.</Text>
      ) : (
        items.map((item) => (
          <View
            key={item.id}
            style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <View style={styles.row}>
              <Text style={[styles.title, { color: theme.text }]}>{item.subject}</Text>
              <Text style={[styles.status, { color: theme.primary }]}>{item.status}</Text>
            </View>
            <Text style={[styles.copy, { color: theme.textSecondary }]}>{item.description}</Text>
            {item.adminNote && (
              <Text style={[styles.note, { backgroundColor: theme.backgroundElement, color: theme.text }]}>
                Support: {item.adminNote}
              </Text>
            )}
            <Text style={[styles.date, { color: theme.textSecondary }]}>
              {new Date(item.createdAt).toLocaleDateString()}
            </Text>
          </View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  label: { fontWeight: '700', fontSize: 12 },
  input: { borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 11 },
  area: { height: 100, textAlignVertical: 'top' },
  button: { borderRadius: 13, padding: 13, alignItems: 'center', marginTop: 4 },
  buttonText: { color: '#FFF', fontWeight: '800' },
  section: { fontWeight: '900', letterSpacing: 1.3, fontSize: 11, marginTop: 8 },
  card: { borderWidth: 1, borderRadius: 17, padding: 15, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  title: { fontWeight: '800', flex: 1 },
  status: { fontWeight: '800', fontSize: 11 },
  copy: { lineHeight: 19 },
  note: { padding: 9, borderRadius: 10 },
  date: { fontSize: 10 },
  empty: { textAlign: 'center', padding: 20 },
});
