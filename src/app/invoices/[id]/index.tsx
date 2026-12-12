import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  Building,
  FileText,
  MapPin,
  Printer,
  Share2,
  ShieldCheck,
  Wallet,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { InvoiceStatusBadge } from '@/components/cards/status-badge';
import { AppText } from '@/components/ui/app-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { EmptyState } from '@/components/ui/empty-state';
import { TextField } from '@/components/ui/input';
import { TotalsRow } from '@/components/ui/key-value';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Money } from '@/components/ui/money';
import { Screen } from '@/components/ui/screen';
import { SelectField } from '@/components/ui/select-field';
import { getInvoiceDetail } from '@/database/repositories/invoice.repository';
import { recordPayment } from '@/database/repositories/payment.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { printInvoice, shareInvoicePdf, shareReceiptPdf } from '@/services/pdf';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatDate, todayIso } from '@/utils/dates';
import { successFeedback } from '@/utils/haptics';
import { PAYMENT_MODES, paymentModeLabel } from '@/utils/labels';
import { rupeesToPaise } from '@/utils/money';
import type { PaymentMode } from '@/types/models';

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { data, refresh, loading } = useAsyncData(() => getInvoiceDetail(id));
  const [payOpen, setPayOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<PaymentMode>('cash');
  const [paymentDate, setPaymentDate] = useState(todayIso());
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);

  const invoice = data?.invoice ?? null;
  const detail = data;

  const openPayment = () => {
    if (!invoice) return;
    setAmount((invoice.balance / 100).toFixed(2));
    setMode('cash');
    setPaymentDate(todayIso());
    setReference('');
    setPayOpen(true);
  };

  const share = async () => {
    if (!invoice) return;
    try {
      await shareInvoicePdf(invoice.id);
    } catch (error) {
      toast.error('Could not share invoice', error instanceof Error ? error.message : undefined);
    }
  };

  const print = async () => {
    if (!invoice) return;
    try {
      await printInvoice(invoice.id);
    } catch (error) {
      toast.error('Could not print invoice', error instanceof Error ? error.message : undefined);
    }
  };

  const savePayment = async () => {
    if (!invoice) return;
    const paid = rupeesToPaise(amount);
    if (paid <= 0) {
      toast.error('Enter a payment amount');
      return;
    }
    if (paid > invoice.balance) {
      toast.error('Payment cannot exceed the balance');
      return;
    }
    setSaving(true);
    try {
      await recordPayment({
        invoice_id: invoice.id,
        amount: paid,
        payment_date: paymentDate,
        mode,
        reference: reference || null,
      });
      successFeedback();
      toast.success('Payment recorded', 'A receipt has been created.');
      setPayOpen(false);
      setAmount('');
      setReference('');
      await refresh();
    } catch (error) {
      toast.error('Could not record payment', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: invoice?.invoice_number ?? 'Invoice',
          headerRight: invoice
            ? () => (
                <View style={{ flexDirection: 'row', gap: spacing.lg }}>
                  <Pressable accessibilityRole="button" hitSlop={10} onPress={() => void print()}>
                    <Printer size={20} color={colors.accent} />
                  </Pressable>
                  <Pressable accessibilityRole="button" hitSlop={10} onPress={() => void share()}>
                    <Share2 size={20} color={colors.accent} />
                  </Pressable>
                </View>
              )
            : undefined,
        }}
      />
      <Screen>
        {!invoice && !loading ? (
          <EmptyState
            icon={FileText}
            title="Invoice not found"
            message="It may have been removed."
          />
        ) : invoice && detail ? (
          <>
            <Card style={{ gap: spacing.lg }}>
              <View style={styles.header}>
                <View style={{ flex: 1, gap: 3 }}>
                  <AppText variant="title2">{invoice.invoice_number}</AppText>
                  <AppText variant="footnote" color="secondary">
                    Issued {formatDate(invoice.issue_date)}
                    {invoice.due_date ? ` · due ${formatDate(invoice.due_date)}` : ''}
                  </AppText>
                </View>
                <InvoiceStatusBadge status={invoice.status} />
              </View>

              <View style={[styles.amountRow, { borderTopColor: colors.divider }]}>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption" color="secondary">
                    Balance due
                  </AppText>
                  <Money
                    value={invoice.balance}
                    variant="hero"
                    color={invoice.balance > 0 ? 'danger' : 'success'}
                  />
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <AppText variant="caption" color="secondary">
                    Total
                  </AppText>
                  <Money value={invoice.total} variant="title3" />
                  <AppText variant="caption" color="secondary">
                    Paid {`₹${(invoice.amount_paid / 100).toFixed(2)}`}
                  </AppText>
                </View>
              </View>

              {invoice.balance > 0 && invoice.status !== 'cancelled' ? (
                <Button
                  label="Record payment"
                  icon={Wallet}
                  fullWidth
                  onPress={openPayment}
                />
              ) : null}
            </Card>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Billed to" />
              <Card variant="outlined" style={{ gap: spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
                    <Building size={20} color={colors.accent} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Pressable onPress={() => router.push(`/customers/${detail.customer.id}`)}>
                      <AppText variant="callout" weight="semibold" color="accent">
                        {detail.customer.name}
                      </AppText>
                    </Pressable>
                    {detail.customer.company_name ? (
                      <AppText variant="caption" color="secondary">
                        {detail.customer.company_name}
                      </AppText>
                    ) : null}
                    {detail.customer.phone ? (
                      <AppText variant="caption" color="secondary">
                        {detail.customer.phone}
                      </AppText>
                    ) : null}
                  </View>
                </View>
                {detail.customer.address ? (
                  <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                    <MapPin size={15} color={colors.textTertiary} style={{ marginTop: 2 }} />
                    <AppText variant="footnote" color="secondary" style={{ flex: 1 }}>
                      {detail.customer.address}
                    </AppText>
                  </View>
                ) : null}
                {detail.site ? (
                  <AppText variant="footnote" color="secondary">
                    Site: {detail.site.name}
                  </AppText>
                ) : null}
                {detail.customer.gst_number ? (
                  <AppText variant="caption" color="secondary">
                    GSTIN {detail.customer.gst_number}
                  </AppText>
                ) : null}
                {detail.rental ? (
                  <Pressable onPress={() => router.push(`/rentals/${detail.rental!.id}`)}>
                    <AppText variant="caption" color="accent" weight="semibold">
                      Rental {detail.rental.rental_number}
                    </AppText>
                  </Pressable>
                ) : null}
              </Card>
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Line items" />
              {detail.items.length ? (
                <ListGroup>
                  {detail.items.map((item) => (
                    <ListRow
                      key={item.id}
                      title={item.description}
                      subtitle={`${item.quantity} × ₹${(item.rate / 100).toFixed(2)}${
                        item.units > 1 ? ` · ${item.units} billing units` : ''
                      }`}
                      showChevron={false}
                      value={`₹${(item.amount / 100).toFixed(2)}`}
                    />
                  ))}
                </ListGroup>
              ) : (
                <Card variant="flat">
                  <AppText variant="footnote" color="secondary">
                    No line items.
                  </AppText>
                </Card>
              )}
            </View>

            <Card variant="outlined" style={{ gap: spacing.sm }}>
              <TotalsRow label="Subtotal" value={`₹${(invoice.subtotal / 100).toFixed(2)}`} />
              {invoice.tax_amount > 0 ? (
                <TotalsRow
                  label={`Tax (${invoice.tax_rate}%)`}
                  value={`₹${(invoice.tax_amount / 100).toFixed(2)}`}
                />
              ) : null}
              <TotalsRow label="Total" value={`₹${(invoice.total / 100).toFixed(2)}`} emphasis />
              <TotalsRow
                label="Amount paid"
                value={`₹${(invoice.amount_paid / 100).toFixed(2)}`}
              />
              <TotalsRow
                label="Balance due"
                value={`₹${(invoice.balance / 100).toFixed(2)}`}
                emphasis
              />
            </Card>

            {detail.payments.length ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title="Payments received" />
                <ListGroup>
                  {detail.payments.map((payment) => (
                    <ListRow
                      key={payment.id}
                      title={payment.receipt_number}
                      subtitle={`${formatDate(payment.payment_date)} · ${paymentModeLabel(payment.mode)}${
                        payment.reference ? ` · ${payment.reference}` : ''
                      }`}
                      icon={Wallet}
                      value={`₹${(payment.amount / 100).toFixed(2)}`}
                      onPress={async () => {
                        try {
                          await shareReceiptPdf(payment.id);
                        } catch (error) {
                          toast.error(
                            'Could not share receipt',
                            error instanceof Error ? error.message : undefined
                          );
                        }
                      }}
                    />
                  ))}
                </ListGroup>
              </View>
            ) : null}

            {invoice.terms ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title="Terms" />
                <Card variant="flat">
                  <AppText variant="footnote" color="secondary">
                    {invoice.terms}
                  </AppText>
                </Card>
              </View>
            ) : null}

            {detail.firm ? (
              <Card variant="flat" style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <ShieldCheck size={16} color={colors.success} />
                  <AppText variant="footnote" weight="semibold">
                    Issued by {detail.firm.name}
                  </AppText>
                </View>
                <AppText variant="caption" color="secondary">
                  {[detail.firm.address, detail.firm.city, detail.firm.state, detail.firm.pincode]
                    .filter(Boolean)
                    .join(', ')}
                </AppText>
                {detail.firm.gst_number ? (
                  <AppText variant="caption" color="secondary">
                    GSTIN {detail.firm.gst_number}
                  </AppText>
                ) : null}
              </Card>
            ) : null}
          </>
        ) : null}
      </Screen>

      <BottomSheet
        visible={payOpen}
        onClose={() => setPayOpen(false)}
        title="Record payment"
        subtitle={invoice ? `${invoice.invoice_number} · ₹${(invoice.balance / 100).toFixed(2)} due` : undefined}
        footer={
          <Button
            label="Save receipt"
            fullWidth
            loading={saving}
            onPress={() => void savePayment()}
          />
        }>
        <TextField
          label="Amount"
          value={amount}
          onChangeText={setAmount}
          prefix="₹"
          money
          required
        />
        <SelectField
          label="Payment mode"
          value={mode}
          onChange={(value) => setMode(value as PaymentMode)}
          options={PAYMENT_MODES}
        />
        <DateField
          label="Payment date"
          value={paymentDate}
          onChange={(value) => setPaymentDate(value ?? todayIso())}
          required
        />
        <TextField
          label="Reference"
          value={reference}
          onChangeText={setReference}
          placeholder="UPI transaction ID, cheque number"
        />
        <View style={[styles.note, { backgroundColor: colors.cardSecondary }]}>
          <AppText variant="caption" color="secondary">
            A receipt number is generated automatically. Partial payments are supported.
          </AppText>
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    borderRadius: radius.sm,
    padding: spacing.md,
  },
});
