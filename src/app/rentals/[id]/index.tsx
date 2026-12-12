import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  CalendarDays,
  CircleAlert,
  FileText,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Printer,
  RotateCcw,
  Share2,
  Trash2,
  Wallet,
} from 'lucide-react-native';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { InvoiceStatusBadge, RentalStatusBadge } from '@/components/cards/status-badge';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { KeyValue, TotalsRow } from '@/components/ui/key-value';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { cancelRental, getRentalDetail } from '@/database/repositories/rental.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { shareInvoicePdf } from '@/services/pdf';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatDate, formatDateTime } from '@/utils/dates';
import { callLink, paymentModeLabel, whatsappLink } from '@/utils/labels';

export default function RentalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { data, refresh, loading } = useAsyncData(() => getRentalDetail(id));

  const rental = data?.rental ?? null;
  const customer = data?.customer ?? null;
  const invoice = data?.invoice ?? null;
  const items = data?.items ?? [];
  const payments = data?.payments ?? [];
  const returns = data?.returns ?? [];
  const site = data?.site ?? null;
  const active = rental?.status === 'active' || rental?.status === 'partially_returned';
  const remaining = items.reduce(
    (sum, item) =>
      sum + item.quantity - item.returned_quantity - item.damaged_quantity - item.missing_quantity,
    0
  );

  const share = async () => {
    if (!invoice) return;
    try {
      await shareInvoicePdf(invoice.id);
    } catch (error) {
      toast.error('Could not share invoice', error instanceof Error ? error.message : undefined);
    }
  };

  const cancel = () => {
    if (!rental) return;
    Alert.alert(
      'Cancel this rental?',
      'Issued stock will be restored and any advance payment will be refunded. This cannot be undone.',
      [
        { text: 'Keep rental', style: 'cancel' },
        {
          text: 'Cancel rental',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancelRental(rental.id);
              toast.success('Rental cancelled', 'Stock and payments were reversed.');
              await refresh();
            } catch (error) {
              toast.error('Could not cancel rental', error instanceof Error ? error.message : undefined);
            }
          },
        },
      ]
    );
  };

  const call = callLink(customer?.phone ?? customer?.whatsapp);
  const chat = whatsappLink(
    customer?.whatsapp ?? customer?.phone,
    `Hello ${customer?.name ?? ''}, regarding rental ${rental?.rental_number ?? ''}:`
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: rental?.rental_number ?? 'Rental',
          headerRight: invoice
            ? () => (
                <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                  <Pressable accessibilityRole="button" hitSlop={10} onPress={() => void share()}>
                    <Share2 size={20} color={colors.accent} />
                  </Pressable>
                </View>
              )
            : undefined,
        }}
      />
      <Screen>
        {!rental && !loading ? (
          <EmptyState
            icon={CircleAlert}
            title="Rental not found"
            message="It may have been cancelled or removed."
          />
        ) : rental ? (
          <>
            <Card style={{ gap: spacing.lg }}>
              <View style={styles.titleRow}>
                <View style={{ flex: 1, gap: 4 }}>
                  <AppText variant="title2" numberOfLines={1}>
                    {rental.rental_number}
                  </AppText>
                  <Pressable
                    onPress={() => router.push(`/customers/${rental.customer_id}`)}
                    hitSlop={6}>
                    <AppText variant="callout" color="accent">
                      {customer?.name}
                    </AppText>
                  </Pressable>
                </View>
                <RentalStatusBadge status={rental.status} />
              </View>

              <View style={{ gap: 6 }}>
                <KeyValue label="Start date" value={formatDate(rental.start_date)} />
                <KeyValue
                  label="Expected return"
                  value={
                    rental.expected_return_date ? formatDate(rental.expected_return_date) : 'Not set'
                  }
                />
                <KeyValue label="Billing" value={rental.billing_type} />
                <KeyValue label="Units still out" value={`${remaining}`} />
                {site ? (
                  <KeyValue label="Site" value={site.name} />
                ) : (
                  <KeyValue label="Site" value="Not specified" />
                )}
                {customer?.phone ? <KeyValue label="Phone" value={customer.phone} /> : null}
              </View>

              {(call || chat) && active ? (
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  {call ? (
                    <Button
                      label="Call"
                      icon={Phone}
                      variant="tinted"
                      size="sm"
                      onPress={() => void Linking.openURL(call)}
                    />
                  ) : null}
                  {chat ? (
                    <Button
                      label="WhatsApp"
                      icon={MessageCircle}
                      variant="tinted"
                      size="sm"
                      onPress={() => void Linking.openURL(chat)}
                    />
                  ) : null}
                </View>
              ) : null}
            </Card>

            {active ? (
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <Button
                  label={remaining === 1 ? 'Return 1 unit' : `Return equipment`}
                  icon={RotateCcw}
                  style={{ flex: 1 }}
                  onPress={() => router.push(`/rentals/${rental.id}/return`)}
                />
                {rental.status === 'active' ? (
                  <Button label="Cancel" icon={Trash2} variant="danger" onPress={cancel} />
                ) : null}
              </View>
            ) : null}

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Rented items" />
              {items.length ? (
                <ListGroup>
                  {items.map((item) => {
                    const out =
                      item.quantity -
                      item.returned_quantity -
                      item.damaged_quantity -
                      item.missing_quantity;
                    return (
                      <ListRow
                        key={item.id}
                        title={item.item_name}
                        subtitle={`${item.quantity} issued · ${item.returned_quantity} returned${
                          item.damaged_quantity ? ` · ${item.damaged_quantity} damaged` : ''
                        }${item.missing_quantity ? ` · ${item.missing_quantity} missing` : ''}`}
                        icon={Package}
                        badge={
                          out > 0 ? (
                            <Badge label={`${out} out`} tone="accent" size="sm" />
                          ) : (
                            <Badge label="Closed" tone="success" size="sm" />
                          )
                        }
                        value={`₹${(item.line_total / 100).toFixed(2)}`}
                        showChevron={false}
                      />
                    );
                  })}
                </ListGroup>
              ) : (
                <Card variant="flat">
                  <AppText variant="footnote" color="secondary">
                    No item lines recorded.
                  </AppText>
                </Card>
              )}
            </View>

            {invoice ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title="Invoice" />
                <Pressable
                  onPress={() => router.push(`/invoices/${invoice.id}`)}
                  style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
                  <Card variant="outlined" style={{ gap: spacing.md }}>
                    <View style={styles.titleRow}>
                      <View style={{ gap: 2, flex: 1 }}>
                        <AppText variant="callout" weight="semibold">
                          {invoice.invoice_number}
                        </AppText>
                        <AppText variant="caption" color="secondary">
                          Issued {formatDate(invoice.issue_date)}
                          {invoice.due_date ? ` · due ${formatDate(invoice.due_date)}` : ''}
                        </AppText>
                      </View>
                      <InvoiceStatusBadge status={invoice.status} size="sm" />
                    </View>
                    <TotalsRow
                      label="Total"
                      value={`₹${(invoice.total / 100).toFixed(2)}`}
                    />
                    <TotalsRow
                      label="Paid"
                      value={`₹${(invoice.amount_paid / 100).toFixed(2)}`}
                    />
                    <TotalsRow
                      label="Balance"
                      value={`₹${(invoice.balance / 100).toFixed(2)}`}
                      emphasis
                    />
                    <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
                      <Button
                        label="Open invoice"
                        icon={FileText}
                        size="sm"
                        variant="tinted"
                        onPress={() => router.push(`/invoices/${invoice.id}`)}
                      />
                      <Button
                        label="Share PDF"
                        icon={Share2}
                        size="sm"
                        variant="secondary"
                        onPress={() => void share()}
                      />
                      <Button
                        label="Print"
                        icon={Printer}
                        size="sm"
                        variant="secondary"
                        onPress={async () => {
                          const { printInvoice } = await import('@/services/pdf');
                          try {
                            await printInvoice(invoice.id);
                          } catch (error) {
                            toast.error(
                              'Could not print',
                              error instanceof Error ? error.message : undefined
                            );
                          }
                        }}
                      />
                    </View>
                  </Card>
                </Pressable>
              </View>
            ) : null}

            {rental.notes ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title="Notes" />
                <Card variant="flat">
                  <AppText variant="callout" color="secondary">
                    {rental.notes}
                  </AppText>
                </Card>
              </View>
            ) : null}

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Payments" />
              {payments.length ? (
                <ListGroup>
                  {payments.map((payment) => (
                    <ListRow
                      key={payment.id}
                      title={payment.receipt_number}
                      subtitle={`${formatDate(payment.payment_date)} · ${paymentModeLabel(payment.mode)}`}
                      icon={Wallet}
                      value={`₹${(payment.amount / 100).toFixed(2)}`}
                      showChevron={false}
                    />
                  ))}
                </ListGroup>
              ) : (
                <Card variant="flat">
                  <AppText variant="footnote" color="secondary">
                    No payments recorded for this rental.
                  </AppText>
                </Card>
              )}
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Return history" />
              {returns.length ? (
                <ListGroup>
                  {returns.map((batch) => (
                    <ListRow
                      key={batch.id}
                      title={formatDate(batch.return_date)}
                      subtitle={batch.items
                        .map(
                          (line) =>
                            `${line.item_name}: ${line.returned_quantity} returned${
                              line.damaged_quantity ? `, ${line.damaged_quantity} damaged` : ''
                            }${line.missing_quantity ? `, ${line.missing_quantity} missing` : ''}`
                        )
                        .join(' · ')}
                      icon={RotateCcw}
                      value={`${batch.items.reduce(
                        (sum, line) =>
                          sum + line.returned_quantity + line.damaged_quantity + line.missing_quantity,
                        0
                      )} units`}
                      showChevron={false}
                    />
                  ))}
                </ListGroup>
              ) : (
                <Card variant="flat">
                  <AppText variant="footnote" color="secondary">
                    Equipment has not been returned yet.
                  </AppText>
                </Card>
              )}
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Timeline" />
              <ListGroup>
                <ListRow
                  title="Rental created"
                  subtitle={formatDateTime(rental.created_at)}
                  icon={CalendarDays}
                  showChevron={false}
                />
                {site ? (
                  <ListRow
                    title="Site assigned"
                    subtitle={[site.name, site.address].filter(Boolean).join(' · ')}
                    icon={MapPin}
                    showChevron={false}
                  />
                ) : null}
              </ListGroup>
            </View>
          </>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  noteIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
