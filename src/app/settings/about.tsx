import Constants from 'expo-constants';
import { CloudOff, Code2, Database, HardDrive, Info, ShieldCheck, Smartphone } from 'lucide-react-native';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { KeyValue } from '@/components/ui/key-value';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { getDatabaseStats } from '@/database';
import { SCHEMA_VERSION } from '@/database/schema/initial';
import { useAsyncData } from '@/hooks/use-async-data';
import { spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export default function AboutScreen() {
  const { colors } = useAppTheme();
  const { data: stats, loading } = useAsyncData(getDatabaseStats);
  const counts = (stats?.tables ?? []).filter((table) => !table.name.includes('_fts'));
  const total = counts.reduce((sum, entry) => sum + entry.rows, 0);

  const version = Constants.expoConfig?.version ?? '1.0.0';
  const build = Constants.expoConfig?.android?.versionCode ?? Constants.expoConfig?.ios?.buildNumber;

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
        <View
          style={{
            width: 76,
            height: 76,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.accentSoft,
          }}>
          <Smartphone size={34} color={colors.accent} strokeWidth={1.9} />
        </View>
        <AppText variant="title1">RentUp</AppText>
        <AppText variant="footnote" color="secondary">
          Equipment rental manager · v{version}
          {build ? ` (${build})` : ''}
        </AppText>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="This device" />
        <Card variant="outlined" style={{ gap: spacing.xs }}>
          <KeyValue label="Storage" value={loading ? 'Measuring…' : formatBytes(stats?.size ?? 0)} />
          <KeyValue label="Schema" value={`v${SCHEMA_VERSION}`} />
          <KeyValue label="Records" value={loading ? 'Counting…' : String(total)} />
          <KeyValue label="Tables" value={loading ? 'Counting…' : String(counts.length)} />
        </Card>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Data & privacy" />
        <ListGroup>
          <ListRow
            title="Works fully offline"
            subtitle="RentUp has no accounts, servers or analytics. Everything is stored in a local SQLite database."
            icon={CloudOff}
            showChevron={false}
          />
          <ListRow
            title="You control backups"
            subtitle="Data only leaves the device when you export a JSON backup and choose where to send it."
            icon={ShieldCheck}
            showChevron={false}
          />
          <ListRow
            title="No cloud sync"
            subtitle="There is no multi-device sync. Move data between devices with a backup file."
            icon={HardDrive}
            showChevron={false}
          />
        </ListGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Database" />
        <Card variant="flat" style={{ gap: spacing.sm }}>
          <AppText variant="caption" color="secondary" numberOfLines={3}>
            {stats?.path ?? 'Opening database…'}
          </AppText>
          {counts.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {counts.map((table) => (
                <View
                  key={table.name}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    backgroundColor: colors.cardSecondary,
                    borderRadius: 6,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 2,
                  }}>
                  <AppText variant="tiny" color="secondary">
                    {table.name.replace(/_/g, ' ')}
                  </AppText>
                  <AppText variant="tiny" weight="semibold">
                    {table.rows}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
        </Card>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Honest limitations" />
        <ListGroup>
          <ListRow
            title="Images are device-only"
            subtitle="Receipt photos and your logo are stored as files on this device. JSON backups reference them by path but do not copy image bytes."
            icon={Info}
            showChevron={false}
          />
          <ListRow
            title="Expo Go limits"
            subtitle="Some native features such as reliable notifications or biometrics may need a development build rather than Expo Go."
            icon={Info}
            showChevron={false}
          />
          <ListRow
            title="Single user"
            subtitle="There are no roles or staff logins. The PIN protects the app on this device only."
            icon={ShieldCheck}
            showChevron={false}
          />
          <ListRow
            title="GST is basic"
            subtitle="Invoices store a flat tax rate and show GSTIN. This is not a full GSTR filing or e-invoicing tool."
            icon={Database}
            showChevron={false}
          />
        </ListGroup>
      </View>

      <Card variant="flat" style={{ alignItems: 'center', gap: 4 }}>
        <AppText variant="caption" color="tertiary" align="center">
          Built with Expo and React Native. RentUp stores integer paise for money to avoid rounding
          errors, and keeps historical invoices as immutable snapshots.
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Code2 size={12} color={colors.textTertiary} />
          <AppText variant="tiny" color="tertiary">
            Local-first rental management
          </AppText>
        </View>
      </Card>
    </Screen>
  );
}
