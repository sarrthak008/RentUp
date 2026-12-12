import { Stack } from 'expo-router';
import { FolderOpen, Plus, RotateCcw, Trash } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { TextField } from '@/components/ui/input';
import { ListGroup, ListRow } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented';
import {
  createCategory,
  listCategories,
  setCategoryArchived,
  updateCategory,
} from '@/database/repositories/category.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { successFeedback } from '@/utils/haptics';
import type { Category } from '@/types/models';

const SWATCHES = ['#007AFF', '#34C759', '#FF9500', '#AF52DE', '#FF2D55', '#5AC8FA'];

export default function CategoriesScreen() {
  const { colors } = useAppTheme();
  const [showArchived, setShowArchived] = useState<'active' | 'all'>('active');
  const { data, refresh } = useAsyncData(() =>
    listCategories({ includeArchived: showArchived === 'all' })
  );
  const [editing, setEditing] = useState<Category | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<string>(SWATCHES[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void refresh({ silent: true });
  }, [refresh, showArchived]);

  const startCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setColor(SWATCHES[0]);
    setOpen(true);
  };

  const startEdit = (category: Category) => {
    setEditing(category);
    setName(category.name);
    setDescription(category.description ?? '');
    setColor(category.color ?? SWATCHES[0]);
    setOpen(true);
  };

  const save = async () => {
    if (!name.trim()) {
      toast.error('Category name is required');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateCategory(editing.id, { name, description, color });
        toast.success('Category updated');
      } else {
        await createCategory({ name, description, color });
        toast.success('Category created');
      }
      successFeedback();
      setOpen(false);
      await refresh();
    } catch (error) {
      toast.error('Could not save category', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const toggleArchive = (category: Category) => {
    const archive = !category.archived;
    Alert.alert(
      archive ? 'Archive category?' : 'Restore category?',
      archive ? 'Items stay in the category but it will be hidden from pickers.' : undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: archive ? 'Archive' : 'Restore',
          style: archive ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await setCategoryArchived(category.id, archive);
              await refresh();
            } catch (error) {
              toast.error('Could not update category', error instanceof Error ? error.message : undefined);
            }
          },
        },
      ]
    );
  };

  const categories = data ?? [];

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => <HeaderButton icon={Plus} label="New category" onPress={startCreate} />,
        }}
      />
      <Screen>
        <SegmentedControl
          options={[
            { value: 'active', label: 'Active' },
            { value: 'all', label: 'Include archived' },
          ]}
          value={showArchived}
          onChange={setShowArchived}
          compact
        />

        {categories.length ? (
          <ListGroup>
            {categories.map((category) => (
              <ListRow
                key={category.id}
                title={category.name}
                subtitle={category.description ?? `${category.item_count ?? 0} items`}
                icon={FolderOpen}
                iconColor={category.color ?? colors.accent}
                badge={
                  category.archived ? <Badge label="Archived" tone="neutral" size="sm" /> : undefined
                }
                onPress={() => startEdit(category)}
                right={
                  <Pressable
                    hitSlop={10}
                    onPress={() => toggleArchive(category)}
                    style={{ padding: 4 }}>
                    {category.archived ? (
                      <RotateCcw size={17} color={colors.accent} />
                    ) : (
                      <Trash size={17} color={colors.textTertiary} />
                    )}
                  </Pressable>
                }
              />
            ))}
          </ListGroup>
        ) : (
          <EmptyState
            icon={FolderOpen}
            title="No categories yet"
            message="Group items so they are easier to find when creating rentals."
            actionLabel="Add category"
            onAction={startCreate}
          />
        )}

        <View style={{ gap: spacing.sm }}>
          <AppText variant="footnote" weight="semibold" color="secondary">
            HOW CATEGORIES WORK
          </AppText>
          <AppText variant="caption" color="secondary">
            Categories are optional. Archiving keeps existing items intact but hides the category
            from new item forms. Items can always be reassigned later.
          </AppText>
        </View>
      </Screen>

      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit category' : 'New category'}
        footer={
          <Button
            label={editing ? 'Save changes' : 'Create category'}
            fullWidth
            loading={saving}
            onPress={() => void save()}
          />
        }>
        <TextField
          label="Name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Scaffolding, Power tools"
          required
          autoFocus
        />
        <TextField
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Optional"
        />
        <View style={{ gap: spacing.sm }}>
          <AppText variant="footnote" weight="semibold" color="secondary">
            Colour
          </AppText>
          <View style={styles.swatches}>
            {SWATCHES.map((swatch) => (
              <Pressable
                key={swatch}
                accessibilityRole="button"
                accessibilityState={{ selected: swatch === color }}
                onPress={() => setColor(swatch)}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: swatch,
                    borderColor: swatch === color ? colors.text : 'transparent',
                  },
                ]}
              />
            ))}
          </View>
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  swatches: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    borderWidth: 3,
  },
});
