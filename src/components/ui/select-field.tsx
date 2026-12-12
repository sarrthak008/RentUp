import type { LucideIcon } from 'lucide-react-native';
import { Check, ChevronDown, Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
};

export type SelectFieldProps = {
  label?: string;
  value: string | null | undefined;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  error?: string | null;
  required?: boolean;
  searchable?: boolean;
  title?: string;
  icon?: LucideIcon;
  disabled?: boolean;
  emptyLabel?: string;
};

export function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  error,
  required,
  searchable,
  title,
  icon: Icon,
  disabled,
  emptyLabel = 'No options available',
}: SelectFieldProps) {
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((option) => option.value === value);

  const filtered = useMemo(() => {
    if (!query.trim()) return options;
    const term = query.trim().toLowerCase();
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(term) || option.description?.toLowerCase().includes(term)
    );
  }, [options, query]);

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
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          {
            backgroundColor: colors.input,
            borderColor: error ? colors.danger : colors.border,
            borderWidth: error ? 1.5 : StyleSheet.hairlineWidth,
            opacity: disabled ? 0.5 : 1,
          },
        ]}>
        {Icon ? <Icon size={18} color={colors.textTertiary} /> : null}
        <AppText variant="body" color={selected ? 'primary' : 'tertiary'} style={{ flex: 1 }} numberOfLines={1}>
          {selected?.label ?? placeholder}
        </AppText>
        <ChevronDown size={18} color={colors.textTertiary} />
      </Pressable>
      {error ? (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      ) : null}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={styles.dismissArea} onPress={() => setOpen(false)} />
          <View style={[styles.sheet, { backgroundColor: colors.backgroundElevated }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <AppText variant="title3">{title ?? label ?? 'Select'}</AppText>
              <Pressable onPress={() => setOpen(false)} hitSlop={12}>
                <AppText variant="callout" color="accent" weight="semibold">
                  Close
                </AppText>
              </Pressable>
            </View>
            {searchable ? (
              <View style={[styles.search, { backgroundColor: colors.input }]}>
                <Search size={16} color={colors.textTertiary} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search"
                  placeholderTextColor={colors.textTertiary}
                  style={[styles.searchInput, { color: colors.text }]}
                  autoCorrect={false}
                />
              </View>
            ) : null}
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.value}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 420 }}
              ItemSeparatorComponent={() => (
                <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.divider }} />
              )}
              ListEmptyComponent={
                <View style={styles.empty}>
                  <AppText variant="callout" color="secondary">
                    {emptyLabel}
                  </AppText>
                </View>
              }
              renderItem={({ item }) => {
                const active = item.value === value;
                return (
                  <Pressable
                    disabled={item.disabled}
                    onPress={() => {
                      onChange(item.value);
                      setOpen(false);
                      setQuery('');
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      pressed && { backgroundColor: colors.cardSecondary },
                      item.disabled && { opacity: 0.4 },
                    ]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="body" weight={active ? 'semibold' : 'regular'}>
                        {item.label}
                      </AppText>
                      {item.description ? (
                        <AppText variant="caption" color="secondary">
                          {item.description}
                        </AppText>
                      ) : null}
                    </View>
                    {active ? <Check size={20} color={colors.accent} strokeWidth={2.5} /> : null}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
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
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: radius['2xl'],
    borderTopRightRadius: radius['2xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing['3xl'],
    gap: spacing.md,
  },
  sheetHandle: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#C7C7CC',
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    height: 38,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 0,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    gap: spacing.md,
  },
  empty: {
    paddingVertical: spacing['3xl'],
    alignItems: 'center',
  },
});
