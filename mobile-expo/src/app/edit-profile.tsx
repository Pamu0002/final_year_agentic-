import { useEffect, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Screen } from '@/components/screen';
import { PageHeader } from '@/components/page-header';
import { brand } from '@/constants/brand';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';

type Profile = {
  email: string;
  name?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
};

export default function EditProfileScreen() {
  const theme = useTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatar, setAvatar] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<Profile>('/api/users/me')
      .then((p) => {
        setProfile(p);
        setName(p.name ?? '');
        setPhone(p.phone ?? '');
        setAvatar(p.avatarUrl ?? '');
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Could not load profile.'),
      )
      .finally(() => setLoading(false));
  }, []);

  const pickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled) setAvatar(result.assets[0].uri);
  };

  const uploadAvatar = async () => {
    if (!avatar || avatar.startsWith('http')) return avatar || undefined;
    const filename = avatar.split('/').pop() || 'avatar.jpg';
    const contentType = filename.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    try {
      const signed = await api<{ uploadUrl: string; fileUrl: string }>('/api/upload/presign', {
        method: 'POST',
        body: { filename, contentType, folder: 'avatars' },
      });
      const blob = await (await fetch(avatar)).blob();
      const response = await fetch(signed.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: blob,
      });
      if (!response.ok) throw new Error('Avatar upload failed');
      return signed.fileUrl;
    } catch {
      throw new Error(
        'Image upload requires AWS S3 to be configured in backend/.env. You can still save your name and phone without changing your photo.',
      );
    }
  };

  const save = async () => {
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    if (!trimmedName && !trimmedPhone && (!avatar || avatar === (profile?.avatarUrl ?? ''))) {
      Alert.alert('Nothing to update', 'Enter your name or phone number first.');
      return;
    }

    setSaving(true);
    try {
      const avatarUrl = await uploadAvatar();
      const body: Record<string, string> = {};
      if (trimmedName) body.name = trimmedName;
      if (trimmedPhone) body.phone = trimmedPhone;
      if (avatarUrl && avatarUrl.startsWith('http')) body.avatarUrl = avatarUrl;

      const p = await api<Profile>('/api/users/me', { method: 'PUT', body });
      setProfile(p);
      setAvatar(p.avatarUrl ?? avatar);
      Alert.alert('Profile updated', 'Your details have been saved.');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not update profile.';
      Alert.alert('Update failed', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Edit profile" subtitle="Keep your contact details up to date" />
      {loading ? (
        <ActivityIndicator color={theme.primary} />
      ) : error ? (
        <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
      ) : (
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Pressable onPress={pickAvatar} style={[styles.avatar, { backgroundColor: theme.primary }]}>
            {avatar ? (
              <Image source={{ uri: avatar }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{(name || profile?.email || 'A')[0].toUpperCase()}</Text>
            )}
            <View style={styles.camera}>
              <Text style={{ color: '#FFF', fontWeight: '800' }}>+</Text>
            </View>
          </Pressable>
          <Text style={[styles.email, { color: theme.textSecondary }]}>{profile?.email}</Text>
          <Text style={[styles.label, { color: theme.text }]}>Full name</Text>
          <TextInput
            style={[styles.input, { borderColor: theme.border, color: theme.text, backgroundColor: theme.background }]}
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor={theme.textSecondary}
          />
          <Text style={[styles.label, { color: theme.text }]}>Phone number</Text>
          <TextInput
            style={[styles.input, { borderColor: theme.border, color: theme.text, backgroundColor: theme.background }]}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+94 77 123 4567"
            placeholderTextColor={theme.textSecondary}
          />
          <Pressable
            style={[styles.button, { backgroundColor: theme.primary, opacity: saving ? 0.6 : 1 }]}
            onPress={save}
            disabled={saving}
          >
            <Text style={styles.buttonText}>{saving ? 'Saving…' : 'Save profile'}</Text>
          </Pressable>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 22, padding: 18, gap: 9 },
  avatar: { width: 76, height: 76, borderRadius: 25, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  avatarImage: { width: 76, height: 76, borderRadius: 25 },
  camera: { position: 'absolute', right: -5, bottom: -5, width: 25, height: 25, borderRadius: 13, backgroundColor: brand.gold, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFF', fontWeight: '900', fontSize: 28 },
  email: { textAlign: 'center', marginBottom: 8 },
  label: { fontWeight: '700', fontSize: 12 },
  input: { borderWidth: 1, borderRadius: 13, padding: 12 },
  button: { borderRadius: 13, padding: 14, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#FFF', fontWeight: '800' },
  errorText: { textAlign: 'center', padding: 20 },
});
