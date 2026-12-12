import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { useToastStore, type ToastItem } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

const VISIBLE_MS = 3600;

function ToastCard({ item }: { item: ToastItem }) {
  console.log(item);
  const { colors, scheme } = useAppTheme();
  const dismiss = useToastStore((state) => state.dismiss);
  const translateY = useRef(new Animated.Value(-24)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, damping: 16, stiffness: 180 }),
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, { toValue: -18, duration: 180, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start(() => dismiss(item.id));
    }, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [dismiss, item.id, opacity, translateY]);

  const config = {
    success: { icon: CircleCheck, color: colors.success, bg: colors.successSoft },
    error: { icon: CircleAlert, color: colors.danger, bg: colors.dangerSoft },
    warning: { icon: TriangleAlert, color: colors.warning, bg: colors.warningSoft },
    info: { icon: Info, color: colors.accent, bg: colors.accentSoft },
  }[item.variant];
  const Icon = config.icon;

  return (
    <Animated.View style={{ transform: [{ translateY }], opacity }}>
      <Pressable
        onPress={() => dismiss(item.id)}
        style={[
          styles.card,
          {
            backgroundColor: colors.backgroundElevated,
            borderColor: colors.border,
            shadowColor: scheme === 'dark' ? '#000' : '#1D1D1F',
          },
        ]}>
        <View style={[styles.iconWrap, { backgroundColor: config.bg }]}>
          <Icon size={18} color={config.color} strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <AppText variant="callout" weight="semibold" numberOfLines={2}>
            {item.title}
          </AppText>
          {item.message ? (
            <AppText variant="caption" color="secondary" numberOfLines={3}>
              {item.message}
            </AppText>
          ) : null}
        </View>
        <X size={16} color={colors.textTertiary} />
      </Pressable>
    </Animated.View>
  );
}

export function ToastHost() {
  const items = useToastStore((state) => state.items);
  const insets = useSafeAreaInsets();
  if (!items.length) return null;
  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + spacing.sm }]}>
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    gap: spacing.sm,
    zIndex: 1000,
    elevation: 1000,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
