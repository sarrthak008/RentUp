import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

type ScreenProps = PropsWithChildren<{
  scroll?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  footer?: ReactNode;
  keyboardAvoiding?: boolean;
}>;

export function Screen({
  children,
  scroll = true,
  padded = true,
  style,
  contentContainerStyle,
  footer,
  keyboardAvoiding,
}: ScreenProps) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const content = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        {
          padding: padded ? spacing.xl : 0,
          paddingBottom: insets.bottom + spacing['3xl'],
          gap: spacing.xl,
        },
        contentContainerStyle,
      ]}>
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        { flex: 1, padding: padded ? spacing.xl : 0 },
        contentContainerStyle,
      ]}>
      {children}
    </View>
  );

  const body = (
    <View style={[{ flex: 1, backgroundColor: colors.background }, style]}>
      {content}
      {footer ? (
        <View
          style={{
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.md,
            paddingBottom: insets.bottom + spacing.md,
            backgroundColor: colors.background,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.divider,
          }}>
          {footer}
        </View>
      ) : null}
    </View>
  );

  if (keyboardAvoiding) {
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        {body}
      </KeyboardAvoidingView>
    );
  }
  return body;
}

export function ContentBlock({ children, gap = spacing.md }: PropsWithChildren<{ gap?: number }>) {
  return <View style={{ gap }}>{children}</View>;
}
