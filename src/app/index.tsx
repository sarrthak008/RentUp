import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { useAppStore } from '@/store/app';
import { useAppTheme } from '@/theme/use-app-theme';

export default function Index() {
  const ready = useAppStore((state) => state.ready);
  const firm = useAppStore((state) => state.firm);
  const { colors } = useAppTheme();

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  return <Redirect href={firm ? '/(tabs)' : '/setup'} />;
}
