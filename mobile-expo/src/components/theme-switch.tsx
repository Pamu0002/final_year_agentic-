import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/hooks/use-theme';

export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const isDark = theme.colorScheme === 'dark';

  if (compact) {
    return (
      <Pressable
        onPress={theme.toggleTheme}
        accessibilityRole="switch"
        accessibilityState={{ checked: isDark }}
        accessibilityLabel={`Use ${isDark ? 'light' : 'dark'} appearance`}
        style={[styles.compact, { backgroundColor: theme.card, borderColor: theme.border }]}
      >
        <Ionicons name={isDark ? 'moon' : 'sunny'} size={18} color={theme.accent} />
      </Pressable>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}> 
      <View style={[styles.iconWell, { backgroundColor: theme.backgroundElement }]}> 
        <Ionicons name={isDark ? 'moon' : 'sunny'} size={20} color={theme.accent} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.title, { color: theme.text }]}>Appearance</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>Choose how AgentDine looks on this device</Text>
      </View>
      <Pressable
        onPress={theme.toggleTheme}
        accessibilityRole="switch"
        accessibilityState={{ checked: isDark }}
        style={[styles.track, { backgroundColor: isDark ? theme.primary : theme.backgroundSelected }]}
      >
        <View style={[styles.thumb, { transform: [{ translateX: isDark ? 20 : 0 }], backgroundColor: isDark ? theme.onPrimary : theme.cardStrong }]}>
          <Ionicons name={isDark ? 'moon' : 'sunny'} size={12} color={isDark ? theme.primary : theme.accent} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  compact: { width: 42, height: 42, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1 },
  iconWell: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1 },
  title: { fontSize: 15, fontWeight: '800' },
  subtitle: { fontSize: 11, lineHeight: 16, marginTop: 2 },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  thumb: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, elevation: 2 },
});
