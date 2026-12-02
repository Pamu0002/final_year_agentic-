/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useAppTheme } from '@/providers/theme-provider';

export function useTheme() {
  const { colorScheme, preference, setPreference, toggleTheme, isReady } = useAppTheme();
  return {
    ...Colors[colorScheme],
    colorScheme,
    preference,
    setPreference,
    toggleTheme,
    isReady,
  };
}
