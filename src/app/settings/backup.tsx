import { router } from 'expo-router';
import {
  CircleAlert,
  CircleCheck,
  Database,
  Download,
  FileJson,
  Import,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useAsyncData } from '@/hooks/use-async-data';
import {
  createBackupFile,
  getLastBackupInfo,
  importBackup,
  pickBackupFile,
  readAndValidateBackup,
  shareFile,
} from '@/services/backup';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatDateTime, humanRelative, nowIso } from '@/utils/dates';
import { successFeedback, warningFeedback } from '@/utils/haptics';
import type { BackupValidation, ImportMode, ImportSummary } from '@/types/domain';

const TABLE_LABELS: Record<string, string> = {
  firms: 'Firm',
  categories: 'Categories',
  items: 'Items',
  stock_transactions: 'Stock movements',
  customers: 'Customers',
  sites: 'Sites',
  rentals: 'Rentals',
  rental_items: 'Rental items',
  equipment_movements: 'Equipment movements',
  returns: 'Returns',
  return_items: 'Return items',
  invoices: 'Invoices',
  invoice_items: 'Invoice items',
  payments: 'Payments',
  financial_transactions: 'Ledger entries',
  machines: 'Machines',
  machine_sessions: 'Machine sessions',
  maintenance: 'Maintenance',
  expenses: 'Expenses',
  settings: 'Settings',
  audit_logs: 'Audit logs',
};

export default function BackupSettingsScreen() {
  const { colors } = useAppTheme();
  const initialize = useAppStore((state) => state.initialize);
  const { data: info, refresh: refreshInfo } = useAsyncData(getLastBackupInfo);

  const [creating, setCreating] = useState(false);
  const [picking, setPicking] = useState(false);
  const [validation, setValidation] = useState<(BackupValidation & { name: string }) | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const createBackup = async (share: boolean) => {
    setCreating(true);
    try {
      const result = await createBackupFile({ share });
      await refreshInfo();
      await useAppStore.getState().refreshSettings();
      successFeedback();
      toast.success(
        'Backup created',
        share ? 'Choose where to save or share the JSON file.' : 'Saved on this device.'
      );
      if (!share) {
        try {
          await shareFile(result.uri, 'application/json', 'RentUp backup');
        } catch {
          // Sharing may be unavailable; the file still exists on device.
        }
      }
    } catch (error) {
      toast.error('Could not create backup', error instanceof Error ? error.message : undefined);
    } finally {
      setCreating(false);
    }
  };

  const chooseFile = async () => {
    setPicking(true);
    try {
      const picked = await pickBackupFile();
      if (!picked) return;
      const result = await readAndValidateBackup(picked.uri);
      setValidation({ ...result, name: picked.name });
      if (!result.valid) warningFeedback();
    } catch (error) {
      toast.error('Could not read file', error instanceof Error ? error.message : undefined);
    } finally {
      setPicking(false);
    }
  };

  const runImport = (mode: ImportMode) => {
    if (!validation?.backup) return;
    const backup = validation.backup;
    const destructive = mode === 'replace';
    Alert.alert(
      destructive ? 'Replace all data?' : 'Merge this backup?',
      destructive
        ? 'Every business record on this device will be deleted and replaced with the backup. A safety backup is created automatically first.'
        : `New records will be added. Existing records and ${validation.totalRecords} incoming records are checked for duplicates and skipped where needed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: destructive ? 'Replace everything' : 'Merge records',
          style: destructive ? 'destructive' : 'default',
          onPress: async () => {
            setProgress('Starting import…');
            try {
              const result = await importBackup(backup, mode, (message) => setProgress(message));
              successFeedback();
              setValidation(null);
              setSummary(result);
              await initialize();
              await refreshInfo();
            } catch (error) {
              warningFeedback();
              toast.error('Import failed', error instanceof Error ? error.message : undefined);
            } finally {
              setProgress(null);
            }
          },
        },
      ]
    );
  };

  const counts = validation
    ? (Object.entries(validation.counts) as [string, number][])
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1])
    : [];

  return (
    <>
      <Screen>
        <Card variant="outlined" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.accentSoft,
            }}>
            <Database size={22} color={colors.accent} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="callout" weight="semibold">
              {info?.at ? `Last backup ${humanRelative(info.at)}` : 'No backup yet'}
            </AppText>
            <AppText variant="caption" color="secondary">
              {info?.at ? formatDateTime(info.at) : 'Create a backup before making big changes.'}
            </AppText>
          </View>
        </Card>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Export" />
          <Card variant="outlined" style={{ gap: spacing.md }}>
            <AppText variant="footnote" color="secondary">
              Export every table as a readable JSON file. You can save it to Files, a drive or send
              it to yourself. No data leaves the device until you choose where to send it.
            </AppText>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                label="Create & share"
                icon={Share2}
                style={{ flex: 1 }}
                loading={creating}
                onPress={() => void createBackup(true)}
              />
              <Button
                label="Save copy"
                icon={Download}
                variant="secondary"
                style={{ flex: 1 }}
                disabled={creating}
                onPress={() => void createBackup(false)}
              />
            </View>
          </Card>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Import" />
          <Card variant="outlined" style={{ gap: spacing.md }}>
            <AppText variant="footnote" color="secondary">
              Select a RentUp JSON backup. It is validated first — missing tables, broken links or
              duplicate numbers are reported before anything is changed.
            </AppText>
            <Button
              label="Choose backup file"
              icon={Upload}
              variant="tinted"
              fullWidth
              loading={picking}
              onPress={() => void chooseFile()}
            />
          </Card>
        </View>

        {validation ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title="Selected file"
              action={
                <Button
                  label="Clear"
                  size="sm"
                  variant="secondary"
                  onPress={() => setValidation(null)}
                />
              }
            />
            <Card variant={validation.valid ? 'outlined' : 'outlined'} style={{ gap: spacing.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: radius.sm,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: validation.valid ? colors.successSoft : colors.dangerSoft,
                  }}>
                  {validation.valid ? (
                    <CircleCheck size={18} color={colors.success} />
                  ) : (
                    <CircleAlert size={18} color={colors.danger} />
                  )}
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <AppText variant="callout" weight="semibold" numberOfLines={1}>
                    {validation.name}
                  </AppText>
                  <AppText variant="caption" color="secondary">
                    Schema v{validation.metadata.schemaVersion ?? '?'} ·{' '}
                    {new Date(validation.metadata.exportedAt ?? nowIso()).toLocaleDateString('en-IN')}
                  </AppText>
                </View>
                <Badge
                  label={validation.valid ? 'Valid' : 'Blocked'}
                  tone={validation.valid ? 'success' : 'danger'}
                  size="sm"
                />
              </View>

              <View style={{ flexDirection: 'row', gap: spacing.lg }}>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption" color="secondary">
                    Total records
                  </AppText>
                  <AppText variant="title3" tabular>
                    {validation.totalRecords}
                  </AppText>
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption" color="secondary">
                    Firm
                  </AppText>
                  <AppText variant="callout" numberOfLines={1}>
                    {validation.metadata.firmName ?? 'None'}
                  </AppText>
                </View>
              </View>

              {validation.errors.length ? (
                <View style={[styles.messageBox, { backgroundColor: colors.dangerSoft }]}>
                  <AppText variant="caption" weight="semibold" color="danger">
                    {validation.errors.length} problem(s)
                  </AppText>
                  {validation.errors.slice(0, 6).map((error, index) => (
                    <AppText key={index} variant="caption" color="danger">
                      • {error}
                    </AppText>
                  ))}
                  {validation.errors.length > 6 ? (
                    <AppText variant="caption" color="danger">
                      …and {validation.errors.length - 6} more.
                    </AppText>
                  ) : null}
                </View>
              ) : null}

              {validation.warnings.length ? (
                <View style={[styles.messageBox, { backgroundColor: colors.warningSoft }]}>
                  <AppText variant="caption" weight="semibold" color="warning">
                    Warnings
                  </AppText>
                  {validation.warnings.slice(0, 6).map((warning, index) => (
                    <AppText key={index} variant="caption" color="warning">
                      • {warning}
                    </AppText>
                  ))}
                </View>
              ) : null}

              {counts.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {counts.slice(0, 12).map(([table, count]) => (
                    <Badge key={table} label={`${TABLE_LABELS[table] ?? table} ${count}`} size="sm" />
                  ))}
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Button
                  label="Merge"
                  icon={Import}
                  variant="secondary"
                  style={{ flex: 1 }}
                  disabled={!validation.valid || Boolean(progress)}
                  onPress={() => runImport('merge')}
                />
                <Button
                  label="Replace all"
                  icon={Trash2}
                  variant="danger"
                  style={{ flex: 1 }}
                  disabled={!validation.valid || Boolean(progress)}
                  onPress={() => runImport('replace')}
                />
              </View>

              {progress ? (
                <View style={[styles.messageBox, { backgroundColor: colors.accentSoft }]}>
                  <AppText variant="caption" color="accent" weight="semibold">
                    {progress}
                  </AppText>
                </View>
              ) : null}
            </Card>
          </View>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="How backups work" />
          <ListGroup>
            <ListRow
              title="Safety first"
              subtitle="Every import first writes a safety backup. If validation or insertion fails, your data is rolled back."
              icon={ShieldCheck}
              showChevron={false}
            />
            <ListRow
              title="Merge vs replace"
              subtitle="Merge adds new records and skips duplicates. Replace deletes local business data first."
              icon={Import}
              showChevron={false}
            />
            <ListRow
              title="Images are separate"
              subtitle="Receipt and logo images stay on this device. Backups keep their file paths but not the image bytes."
              icon={FileJson}
              showChevron={false}
            />
          </ListGroup>
        </View>

        {info?.uri ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Latest file" />
            <Card variant="flat" style={{ gap: spacing.sm }}>
              <AppText variant="caption" color="secondary" numberOfLines={2}>
                {info.uri}
              </AppText>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Button
                  label="Share latest"
                  icon={Share2}
                  size="sm"
                  variant="tinted"
                  onPress={async () => {
                    if (!info?.uri) return;
                    try {
                      await shareFile(info.uri, 'application/json', 'RentUp backup');
                    } catch (error) {
                      toast.error('Could not share', error instanceof Error ? error.message : undefined);
                    }
                  }}
                />
                <Button
                  label="Open settings"
                  size="sm"
                  variant="secondary"
                  onPress={() => router.push('/settings')}
                />
              </View>
            </Card>
          </View>
        ) : null}
      </Screen>

      <BottomSheet
        visible={summary !== null}
        onClose={() => setSummary(null)}
        title="Import complete"
        subtitle={summary ? `${summary.inserted} record(s) added` : undefined}
        footer={
          <Button label="Done" fullWidth onPress={() => setSummary(null)} />
        }>
        {summary ? (
          <>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Card variant="outlined" style={{ flex: 1, gap: 2 }}>
                <AppText variant="caption" color="secondary">
                  Added
                </AppText>
                <AppText variant="title3" color="success" tabular>
                  {summary.inserted}
                </AppText>
              </Card>
              <Card variant="outlined" style={{ flex: 1, gap: 2 }}>
                <AppText variant="caption" color="secondary">
                  Skipped
                </AppText>
                <AppText variant="title3" color={summary.skipped ? 'warning' : 'secondary'} tabular>
                  {summary.skipped}
                </AppText>
              </Card>
            </View>
            <View style={{ gap: spacing.xs }}>
              {(Object.entries(summary.tables) as [string, number][])
                .filter(([, count]) => count > 0)
                .map(([table, count]) => (
                  <View
                    key={table}
                    style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText variant="caption" color="secondary">
                      {TABLE_LABELS[table] ?? table}
                    </AppText>
                    <AppText variant="caption" tabular>
                      {count}
                    </AppText>
                  </View>
                ))}
            </View>
            {summary.warnings.length ? (
              <View style={[styles.messageBox, { backgroundColor: colors.warningSoft }]}>
                {summary.warnings.slice(0, 8).map((warning, index) => (
                  <AppText key={index} variant="caption" color="warning">
                    • {warning}
                  </AppText>
                ))}
              </View>
            ) : null}
            {summary.safetyBackupUri ? (
              <AppText variant="caption" color="tertiary">
                Safety backup saved at {summary.safetyBackupUri}
              </AppText>
            ) : null}
            <Button
              label="Review data"
              variant="secondary"
              fullWidth
              onPress={() => {
                setSummary(null);
                router.replace('/');
              }}
            />
          </>
        ) : null}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  messageBox: {
    borderRadius: radius.sm,
    padding: spacing.md,
    gap: 3,
  },
});
