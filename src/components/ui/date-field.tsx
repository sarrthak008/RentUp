import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Calendar } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatDate, toDate } from '@/utils/dates';

type DateFieldProps = {
  label?: string;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  placeholder?: string;
  error?: string | null;
  required?: boolean;
  optional?: boolean;
  minimumDate?: Date;
  maximumDate?: Date;
  disabled?: boolean;
};

function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function DateField({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  error,
  required,
  optional,
  minimumDate,
  maximumDate,
  disabled,
}: DateFieldProps) {
  const { colors, scheme } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(toDate(value) ?? new Date());

  const current = toDate(value);

  const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setOpen(false);
      if (event.type === 'set' && selected) onChange(isoDate(selected));
      return;
    }
    if (selected) setDraft(selected);
  };

  const openPicker = () => {
    if (disabled) return;
    setDraft(current ?? new Date());
    setOpen(true);
  };

  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <AppText variant="footnote" weight="semibold" color="secondary">
          {label}
          {required ? <AppText color="danger"> *</AppText> : null}
        </AppText>
      ) : null}
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={openPicker}
        style={[
          styles.trigger,
          {
            backgroundColor: colors.input,
            borderColor: error ? colors.danger : colors.border,
            borderWidth: error ? 1.5 : StyleSheet.hairlineWidth,
            opacity: disabled ? 0.5 : 1,
          },
        ]}>
        <Calendar size={18} color={colors.textTertiary} />
        <AppText variant="body" color={value ? 'primary' : 'tertiary'} style={{ flex: 1 }}>
          {value ? formatDate(value) : placeholder}
        </AppText>
        {value && optional ? (
          <Pressable
            hitSlop={12}
            onPress={(event) => {
              event.stopPropagation();
              onChange(null);
            }}>
            <AppText variant="caption" color="accent" weight="semibold">
              Clear
            </AppText>
          </Pressable>
        ) : null}
      </Pressable>
      {error ? (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      ) : null}

      {open && Platform.OS === 'android' ? (
        <DateTimePicker
          value={draft}
          mode="date"
          display="default"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={handleChange}
        />
      ) : null}

      {Platform.OS !== 'android' ? (
        <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
            <Pressable
              style={[styles.sheet, { backgroundColor: colors.backgroundElevated }]}
              onPress={(event) => event.stopPropagation()}>
              <View style={styles.sheetHeader}>
                <AppText variant="title3">Choose date</AppText>
                <AppText variant="caption" color="secondary">
                  {formatDate(draft)}
                </AppText>
              </View>
              <DateTimePicker
                value={draft}
                mode="date"
                display="inline"
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onChange={handleChange}
                accentColor={colors.accent}
                themeVariant={scheme}
              />
              <Button
                label="Done"
                fullWidth
                onPress={() => {
                  onChange(isoDate(draft));
                  setOpen(false);
                }}
              />
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 46,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  sheet: {
    borderRadius: radius['2xl'],
    padding: spacing.xl,
    gap: spacing.lg,
  },
  sheetHeader: {
    gap: 2,
    alignItems: 'center',
  },
});
