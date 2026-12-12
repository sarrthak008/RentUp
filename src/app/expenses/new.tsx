import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Camera, ImagePlus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { TextField } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { SelectField } from '@/components/ui/select-field';
import { EXPENSE_CATEGORIES, createExpense } from '@/database/repositories/expense.repository';
import { accountForPaymentMode } from '@/services/calculations';
import { captureImage, deleteStoredImage, pickImageFromLibrary } from '@/services/images';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { todayIso } from '@/utils/dates';
import { successFeedback } from '@/utils/haptics';
import { PAYMENT_MODES } from '@/utils/labels';
import { rupeesToPaise } from '@/utils/money';
import type { PaymentMode } from '@/types/models';

export default function NewExpenseScreen() {
  const { colors } = useAppTheme();
  const settings = useAppStore((state) => state.settings);
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIso());
  const [mode, setMode] = useState<PaymentMode>(
    (settings.default_payment_mode as PaymentMode) || 'cash'
  );
  const [notes, setNotes] = useState('');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const addReceipt = async (source: 'camera' | 'library') => {
    try {
      const uri = source === 'camera' ? await captureImage('receipt') : await pickImageFromLibrary('receipt');
      if (uri) {
        if (receiptUri) await deleteStoredImage(receiptUri);
        setReceiptUri(uri);
      }
    } catch (error) {
      toast.error('Could not add receipt', error instanceof Error ? error.message : undefined);
    }
  };

  const save = async () => {
    if (!description.trim()) {
      toast.error('Add a description');
      return;
    }
    const paid = rupeesToPaise(amount);
    if (paid <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setSaving(true);
    try {
      await createExpense({
        category,
        description: description.trim(),
        amount: paid,
        expense_date: date,
        mode,
        account: accountForPaymentMode(mode),
        notes: notes || null,
        receipt_uri: receiptUri,
      });
      successFeedback();
      toast.success('Expense saved');
      router.back();
    } catch (error) {
      toast.error('Could not save expense', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      keyboardAvoiding
      footer={
        <Button
          label="Save expense"
          fullWidth
          size="lg"
          loading={saving}
          onPress={() => void save()}
        />
      }>
      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          EXPENSE DETAILS
        </AppText>
        <SelectField
          label="Category"
          value={category}
          onChange={setCategory}
          options={EXPENSE_CATEGORIES.map((item) => ({ value: item, label: item }))}
        />
        <TextField
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="e.g. Diesel for pickup truck"
          required
          autoCapitalize="sentences"
        />
        <TextField
          label="Amount"
          value={amount}
          onChangeText={setAmount}
          prefix="₹"
          money
          required
        />
        <DateField label="Expense date" value={date} onChange={(value) => setDate(value ?? todayIso())} required />
        <SelectField
          label="Paid by"
          value={mode}
          onChange={(value) => setMode(value as PaymentMode)}
          options={PAYMENT_MODES}
        />
        <View style={[styles.account, { backgroundColor: colors.cardSecondary }]}>
          <AppText variant="caption" color="secondary">
            Recorded against the {accountForPaymentMode(mode)} account in the ledger.
          </AppText>
        </View>
        <TextField
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Supplier, bill number or reason"
          multiline
          numberOfLines={3}
        />
      </View>

      <View style={{ gap: spacing.md }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          RECEIPT (OPTIONAL)
        </AppText>
        {receiptUri ? (
          <Card variant="outlined" style={{ gap: spacing.md }}>
            <Image
              source={{ uri: receiptUri }}
              style={{ width: '100%', height: 180, borderRadius: radius.md }}
              contentFit="cover"
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                label="Replace"
                icon={Camera}
                size="sm"
                variant="tinted"
                onPress={() => void addReceipt('camera')}
              />
              <Button
                label="Remove"
                icon={Trash2}
                size="sm"
                variant="danger"
                onPress={async () => {
                  await deleteStoredImage(receiptUri);
                  setReceiptUri(null);
                }}
              />
            </View>
          </Card>
        ) : (
          <Pressable
            onPress={() => void addReceipt('camera')}
            style={[styles.dropzone, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <View style={[styles.dropIcon, { backgroundColor: colors.cardSecondary }]}>
              <ImagePlus size={22} color={colors.textTertiary} />
            </View>
            <AppText variant="callout" weight="medium">
              Add a receipt photo
            </AppText>
            <AppText variant="caption" color="secondary" align="center">
              Stored on this device only. Image bytes are not included in JSON backups.
            </AppText>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                label="Camera"
                icon={Camera}
                size="sm"
                variant="tinted"
                onPress={() => void addReceipt('camera')}
              />
              <Button
                label="Library"
                icon={ImagePlus}
                size="sm"
                variant="secondary"
                onPress={() => void addReceipt('library')}
              />
            </View>
          </Pressable>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  account: {
    borderRadius: radius.sm,
    padding: spacing.md,
  },
  dropzone: {
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
    padding: spacing.xl,
  },
  dropIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
