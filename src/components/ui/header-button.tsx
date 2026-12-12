import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { useAppTheme } from '@/theme/use-app-theme';
import { tapFeedback } from '@/utils/haptics';

export function HeaderButton({
  icon: Icon,
  onPress,
  label,
  tint,
}: {
  icon?: LucideIcon;
  onPress: () => void;
  label?: string;
  tint?: string;
}) {
  const { colors } = useAppTheme();
  const color = tint ?? colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.5 }]}>
      {Icon ? <Icon size={21} color={color} strokeWidth={2.2} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
