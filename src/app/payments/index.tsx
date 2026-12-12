import { router } from 'expo-router';
import { Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list';
import { Money } from '@/components/ui/money';
import { SearchBar } from '@/components/ui/search-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { listPayments } from '@/database/repositories/payment.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { shareReceiptPdf } from '@/services/pdf';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatDate } from '@/utils/dates';
import { paymentModeLabel } from '@/utils/labels';

export default function PaymentsScreen() {
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');
  const { data, loading, refreshing, refresh } = useAsyncData(() => listPayments({ search }));

  const payments = data ?? [];
  const total = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const cash = payments
    .filter((payment) => payment.mode === 'cash')
    .reduce((sum, payment) => sum + payment.amount, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.md }}>
        <View style={[styles.summary, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={{ flex: 1 }}>
            <AppText variant="caption" color="secondary">
              Total received
            </AppText>
            <Money value={total} variant="title2" color="success" />
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <AppText variant="caption" color="secondary">
              Cash / bank
            </AppText>
            <AppText variant="callout" weight="semibold">
              ₹{(cash / 100).toFixed(0)} / ₹{((total - cash) / 100).toFixed(0)}
            </AppText>
          </View>
        </View>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search receipt, customer or invoice"
        />
      </View>

      <FlatList
        data={payments}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.md,
          paddingBottom: spacing['4xl'],
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh({ silent: true })}
            tintColor={colors.accent}
          />
        }
        renderItem={({ item, index }) => (
          <View
            style={{
              backgroundColor: colors.card,
              borderTopLeftRadius: index === 0 ? radius.lg : 0,
              borderTopRightRadius: index === 0 ? radius.lg : 0,
              borderBottomLeftRadius: index === payments.length - 1 ? radius.lg : 0,
              borderBottomRightRadius: index === payments.length - 1 ? radius.lg : 0,
            }}>
            {index > 0 ? (
              <View
                style={{
                  height: StyleSheet.hairlineWidth,
                  backgroundColor: colors.divider,
                  marginLeft: spacing.lg,
                }}
              />
            ) : null}
            <ListRow
              title={item.receipt_number}
              subtitle={`${item.customer_name ?? 'Customer'} · ${formatDate(item.payment_date)} · ${paymentModeLabel(item.mode)}`}
              icon={Wallet}
              value={`₹${(item.amount / 100).toFixed(2)}`}
              onPress={() => {
                if (item.invoice_id) {
                  router.push(`/invoices/${item.invoice_id}`);
                } else if (item.rental_id) {
                  router.push(`/rentals/${item.rental_id}`);
                }
              }}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <AppText
                    variant="caption"
                    color="accent"
                    weight="semibold"
                    onPress={async () => {
                      try {
                        await shareReceiptPdf(item.id);
                      } catch (error) {
                        toast.error(
                          'Could not share receipt',
                          error instanceof Error ? error.message : undefined
                        );
                      }
                    }}>
                    PDF
                  </AppText>
                </View>
              }
            />
          </View>
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: spacing.sm, paddingTop: spacing.md }}>
              <Skeleton height={70} />
              <Skeleton height={70} />
              <Skeleton height={70} />
            </View>
          ) : (
            <EmptyState
              icon={Wallet}
              title={search ? 'No matching payments' : 'No payments yet'}
              message={
                search
                  ? 'Try another receipt number or customer name.'
                  : 'Payments recorded against invoices and rentals will appear here.'
              }
              actionLabel={!search ? 'Open invoices' : undefined}
              onAction={!search ? () => router.push('/invoices') : undefined}
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
  },
});
