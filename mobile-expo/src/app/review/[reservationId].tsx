import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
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

type Review = {
  id: string;
  rating: number;
  comment?: string | null;
  imageUrls?: string[] | string;
};

export default function ReviewScreen() {
  const theme = useTheme();
  const { reservationId, restaurantName } = useLocalSearchParams<{
    reservationId: string;
    restaurantName?: string;
  }>();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [existing, setExisting] = useState<Review | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!reservationId) return;
    api<Review>(`/api/reservations/${reservationId}/review`)
      .then((r) => {
        setExisting(r);
        setRating(r.rating);
        setComment(r.comment ?? '');
        try {
          setImages(Array.isArray(r.imageUrls) ? r.imageUrls : JSON.parse(r.imageUrls || '[]'));
        } catch {
          setImages([]);
        }
      })
      .catch(() => undefined);
  }, [reservationId]);

  const pick = async () => {
    if (images.length >= 3) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsMultipleSelection: true,
      selectionLimit: 3 - images.length,
    });
    if (!result.canceled) {
      setImages((all) => [...all, ...result.assets.map((a) => a.uri)].slice(0, 3));
    }
  };

  const upload = async (uri: string, index: number) => {
    if (uri.startsWith('http')) return uri;
    const filename = uri.split('/').pop() || `review-${index}.jpg`;
    const contentType = filename.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    try {
      const signed = await api<{ uploadUrl: string; fileUrl: string }>('/api/upload/presign', {
        method: 'POST',
        body: { filename, contentType, folder: 'reviews' },
      });
      const blob = await (await fetch(uri)).blob();
      const response = await fetch(signed.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: blob,
      });
      if (!response.ok) throw new Error('Photo upload failed');
      return signed.fileUrl;
    } catch {
      throw new Error(
        'Review photo upload requires AWS S3 in backend/.env. Remove the local photo to submit a text review.',
      );
    }
  };

  const save = async () => {
    if (!reservationId) return;
    setSaving(true);
    try {
      const imageUrls = await Promise.all(images.map(upload));
      await api(`/api/reservations/${reservationId}/review`, {
        method: existing ? 'PUT' : 'POST',
        body: { rating, comment: comment.trim() || undefined, imageUrls },
      });
      Alert.alert('Thank you', 'Your review has been saved.');
      router.back();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not save review.';
      Alert.alert('Could not save review', msg);
    } finally {
      setSaving(false);
    }
  };

  const removeReview = () => {
    if (!reservationId || !existing) return;
    Alert.alert('Delete review?', 'Are you sure you want to remove your review?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await api(`/api/reservations/${reservationId}/review`, { method: 'DELETE' });
            Alert.alert('Deleted', 'Your review has been removed.');
            router.back();
          } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : 'Could not delete review.';
            Alert.alert('Delete failed', msg);
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <Screen>
      <PageHeader
        title={existing ? 'Edit review' : 'Write a review'}
        subtitle={restaurantName || 'Share your dining experience'}
      />
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.label, { color: theme.text }]}>Your rating</Text>
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => setRating(n)}>
              <Ionicons name={n <= rating ? 'star' : 'star-outline'} size={34} color={brand.gold} />
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, { color: theme.text }]}>Your experience</Text>
        <TextInput
          style={[styles.input, { borderColor: theme.border, color: theme.text, backgroundColor: theme.background }]}
          multiline
          value={comment}
          onChangeText={setComment}
          maxLength={1000}
          placeholder="Food, service, atmosphere…"
          placeholderTextColor={theme.textSecondary}
        />
        <Text style={[styles.count, { color: theme.textSecondary }]}>{comment.length}/1000</Text>

        <View style={styles.photos}>
          {images.map((uri, i) => (
            <Pressable
              key={`${uri}-${i}`}
              onPress={() => setImages((all) => all.filter((_, x) => x !== i))}
            >
              <Image source={{ uri }} style={styles.photo} />
              <View style={[styles.remove, { backgroundColor: theme.primary }]}>
                <Ionicons name="close" color="#FFF" size={13} />
              </View>
            </Pressable>
          ))}
          {images.length < 3 && (
            <Pressable style={[styles.addPhoto, { borderColor: theme.primary }]} onPress={pick}>
              <Ionicons name="camera-outline" size={23} color={theme.primary} />
              <Text style={[styles.addText, { color: theme.primary }]}>Add photo</Text>
            </Pressable>
          )}
        </View>
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          Up to 3 photos. Tap a photo to remove it.
        </Text>

        <Pressable
          style={[styles.button, { backgroundColor: theme.primary, opacity: saving ? 0.6 : 1 }]}
          onPress={save}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.buttonText}>{existing ? 'Update review' : 'Submit review'}</Text>
          )}
        </Pressable>

        {existing && (
          <Pressable style={styles.deleteBtn} onPress={removeReview} disabled={saving}>
            <Text style={styles.deleteBtnText}>Delete review</Text>
          </Pressable>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 22, padding: 17, gap: 10 },
  label: { fontWeight: '800' },
  stars: { flexDirection: 'row', gap: 7, justifyContent: 'center', paddingVertical: 8 },
  input: { height: 120, borderWidth: 1, borderRadius: 14, padding: 12, textAlignVertical: 'top' },
  count: { fontSize: 10, textAlign: 'right' },
  photos: { flexDirection: 'row', gap: 9, flexWrap: 'wrap' },
  photo: { width: 78, height: 78, borderRadius: 13 },
  remove: { position: 'absolute', right: -4, top: -4, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  addPhoto: { width: 78, height: 78, borderRadius: 13, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  addText: { fontSize: 9, fontWeight: '700', marginTop: 3 },
  hint: { fontSize: 11 },
  button: { borderRadius: 14, padding: 14, alignItems: 'center', marginTop: 5 },
  buttonText: { color: '#FFF', fontWeight: '800' },
  deleteBtn: { borderRadius: 14, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#DC2626' },
  deleteBtnText: { color: '#DC2626', fontWeight: '700' },
});
