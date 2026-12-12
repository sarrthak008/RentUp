import { useColorScheme as useSystemColorScheme } from 'react-native';

import { useThemeStore } from '@/store/theme';
import { colors, ColorScheme, darkTheme, lightTheme, Theme } from './index';

export function useAppTheme(): Theme & { mode: ReturnType<typeof useThemeStore.getState>['mode'] } {
  const mode = useThemeStore((state) => state.mode);
  const system = useSystemColorScheme();
  const scheme: ColorScheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  return {
    ...(scheme === 'dark' ? darkTheme : lightTheme),
    mode,
  };
}

export { colors };
