import { History, ShieldCheck } from 'lucide-react-native';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Skeleton } from '@/components/ui/skeleton';
import { listAuditLogs } from '@/database/repositories/audit.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { spacing } from '@/theme';
import { formatDateTime, humanRelative } from '@/utils/dates';
import type { AuditLog } from '@/types/models';

const ACTION_LABELS: Record<string, string> = {
  create: 'Created',
  update: 'Updated',
  delete: 'Deleted',
  void: 'Voided',
  cancel: 'Cancelled',
  return: 'Return recorded',
  payment: 'Payment recorded',
  import_merge: 'Backup merged',
  import_replace: 'Backup restored',
  export_backup: 'Backup exported',
  start_session: 'Session started',
  complete_session: 'Session completed',
  maintenance: 'Maintenance logged',
};

function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function prettyEntity(entity: string): string {
  return entity.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function summarizeDetails(details: string | null): string | null {
  if (!details) return null;
  try {
    const parsed = JSON.parse(details);
    if (typeof parsed !== 'object' || parsed === null) return String(details);
    const entries = Object.entries(parsed)
      .slice(0, 3)
      .map(([key, value]) => `${key.replace(/_/g, ' ')}: ${String(value)}`);
    return entries.length ? entries.join(' · ') : null;
  } catch {
    return details;
  }
}

export default function ActivityScreen() {
  const { data, loading } = useAsyncData(() => listAuditLogs(200));
  const logs = (data ?? []) as AuditLog[];

  return (
    <Screen>
      <Card variant="flat" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <ShieldCheck size={18} color="#8E8E93" />
        <AppText variant="caption" color="secondary" style={{ flex: 1 }}>
          An on-device record of changes. Audit entries are kept for your reference and included in
          backups. They are never sent anywhere.
        </AppText>
      </Card>

      {loading ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={60} />
          <Skeleton height={60} />
          <Skeleton height={60} />
        </View>
      ) : logs.length ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={`Recent activity · ${logs.length}`} />
          <ListGroup>
            {logs.map((log) => {
              const detail = summarizeDetails(log.details);
              return (
                <ListRow
                  key={log.id}
                  title={actionLabel(log.action)}
                  subtitle={[prettyEntity(log.entity_type), detail].filter(Boolean).join(' · ')}
                  icon={History}
                  badge={<Badge label={prettyEntity(log.entity_type)} size="sm" />}
                  showChevron={false}
                  right={
                    <AppText variant="caption" color="tertiary" numberOfLines={1} style={{ maxWidth: 90 }}>
                      {humanRelative(log.created_at)}
                    </AppText>
                  }
                />
              );
            })}
          </ListGroup>
          <AppText variant="caption" color="tertiary" align="center">
            Showing the latest {logs.length} entries. Older entries remain in the database and
            backups.
          </AppText>
          <AppText variant="tiny" color="tertiary" align="center">
            Earliest shown: {formatDateTime(logs[logs.length - 1]?.created_at)}
          </AppText>
        </View>
      ) : (
        <EmptyState
          icon={History}
          title="No activity yet"
          message="As you add items, rent equipment and record payments, changes will appear here."
        />
      )}
    </Screen>
  );
}
