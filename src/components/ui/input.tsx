import type { LucideIcon } from 'lucide-react-native';
import { forwardRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label?: string;
  error?: string | null;
  hint?: string;
  leftIcon?: LucideIcon;
  rightElement?: ReactNode;
  prefix?: string;
  money?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  required?: boolean;
  disabled?: boolean;
};

export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(function TextField(
  {
    label,
    error,
    hint,
    leftIcon: LeftIcon,
    rightElement,
    prefix,
    money,
    containerStyle,
    multiline,
    required,
    disabled,
    editable,
    ...props
  },
  ref
) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.accent : colors.border;

  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? (
        <AppText variant="footnote" weight="semibold" color="secondary">
          {label}
          {required ? <AppText color="danger"> *</AppText> : null}
        </AppText>
      ) : null}
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.input,
            opacity: disabled ? 0.55 : 1,
            borderColor,
            borderWidth: focused || error ? 1.5 : StyleSheet.hairlineWidth,
            alignItems: multiline ? 'flex-start' : 'center',
            minHeight: multiline ? 96 : 46,
            paddingTop: multiline ? spacing.md : 0,
          },
        ]}>
        {LeftIcon ? <LeftIcon size={18} color={colors.textTertiary} strokeWidth={2} /> : null}
        {prefix ? (
          <AppText variant="body" color="secondary" weight="medium">
            {prefix}
          </AppText>
        ) : null}
        <TextInput
          ref={ref}
          {...props}
          multiline={multiline}
          editable={disabled ? false : editable}
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accent}
          onFocus={(event) => {
            setFocused(true);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            props.onBlur?.(event);
          }}
          keyboardType={money ? 'decimal-pad' : props.keyboardType}
          style={[
            styles.input,
            {
              color: colors.text,
              textAlignVertical: multiline ? 'top' : 'center',
              paddingVertical: multiline ? 0 : spacing.md,
            },
          ]}
        />
        {rightElement}
      </View>
      {error ? (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="tertiary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
});

export function TextArea(props: Omit<TextFieldProps, 'multiline'>) {
  return <TextField {...props} multiline numberOfLines={4} />;
}

export function FieldRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: spacing.md }}>{children}</View>;
}

export function SwitchRow({
  label,
  description,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={styles.switchRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="callout" weight="medium">
          {label}
        </AppText>
        {description ? (
          <AppText variant="caption" color="secondary">
            {description}
          </AppText>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.border, true: colors.accent }}
        thumbColor="#FFFFFF"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  input: {
    flex: 1,
    fontSize: 16,
    letterSpacing: -0.2,
    minWidth: 0,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.sm,
  },
});
