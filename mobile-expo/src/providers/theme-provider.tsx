import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, ColorSchemeName, useColorScheme as useSystemColorScheme } from 'react-native';

export type ThemePreference = 'light' | 'dark' | 'system';

type ThemeContextValue = {
  colorScheme: 'light' | 'dark';
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  toggleTheme: () => void;
  isReady: boolean;
};

const STORAGE_KEY = '@agentdine/theme-preference';
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useSystemColorScheme();
  const [preference, setStoredPreference] = useState<ThemePreference>('system');
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (mounted && (saved === 'light' || saved === 'dark' || saved === 'system')) {
          setStoredPreference(saved);
        }
      })
      .finally(() => mounted && setIsReady(true));
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!isReady) return;
    Appearance.setColorScheme(preference === 'system' ? null : preference);
  }, [isReady, preference]);

  const colorScheme: 'light' | 'dark' = preference === 'system'
    ? (systemScheme === 'dark' ? 'dark' : 'light')
    : preference;

  const setPreference = useCallback((next: ThemePreference) => {
    setStoredPreference(next);
    Appearance.setColorScheme(next === 'system' ? null : next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference(colorScheme === 'dark' ? 'light' : 'dark');
  }, [colorScheme, setPreference]);

  const value = useMemo(() => ({
    colorScheme,
    preference,
    setPreference,
    toggleTheme,
    isReady,
  }), [colorScheme, isReady, preference, setPreference, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useAppTheme must be used inside AppThemeProvider');
  return context;
}

export function getInitialColorScheme(): Exclude<ColorSchemeName, null | undefined> {
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}
