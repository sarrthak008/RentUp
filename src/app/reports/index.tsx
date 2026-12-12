import { router } from 'expo-router';
import {
  ChartNoAxesCombined,
  ClipboardList,
  FileText,
  Package,
  Receipt,
  RotateCcw,
  ShieldAlert,
  Users,
  Wallet,
  Warehouse,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { REPORT_OPTIONS } from '@/database/repositories/report.repository';
import { spacing } from '@/theme';
import type { ReportType } from '@/types/domain';

const icons: Record<ReportType, LucideIcon> = {
  income: Wallet,
  expenses: Receipt,
  profit: ChartNoAxesCombined,
  outstanding: FileText,
  customer_outstanding: Users,
  active_rentals: Package,
  returns: RotateCcw,
  stock_movements: Warehouse,
  damages: ShieldAlert,
  item_history: ClipboardList,
};

export default function ReportsScreen() {
  const money = REPORT_OPTIONS.filter((option) =>
    ['income', 'expenses', 'profit', 'outstanding', 'customer_outstanding'].includes(option.type)
  );
  const operations = REPORT_OPTIONS.filter(
    (option) => !money.some((entry) => entry.type === option.type)
  );

  return (
    <Screen>
      <Card variant="flat" style={{ gap: spacing.sm }}>
        <AppText variant="title3">Reports</AppText>
        <AppText variant="footnote" color="secondary">
          Every report is generated from the local database. Choose a date range inside each report,
          then share or print a PDF.
        </AppText>
      </Card>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Money" />
        <ListGroup>
          {money.map((option) => (
            <ListRow
              key={option.type}
              title={option.title}
              subtitle={option.description}
              icon={icons[option.type]}
              onPress={() => router.push(`/reports/${option.type}`)}
            />
          ))}
        </ListGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Operations" />
        <ListGroup>
          {operations.map((option) => (
            <ListRow
              key={option.type}
              title={option.title}
              subtitle={option.description}
              icon={icons[option.type]}
              onPress={() => router.push(`/reports/${option.type}`)}
            />
          ))}
        </ListGroup>
      </View>
    </Screen>
  );
}
