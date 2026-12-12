import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { TextField } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { SelectField } from '@/components/ui/select-field';
import { listItems } from '@/database/repositories/item.repository';
import { createMachine } from '@/database/repositories/machine.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { toast } from '@/store/toast';
import { spacing } from '@/theme';
import { successFeedback } from '@/utils/haptics';
import { rupeesToPaise } from '@/utils/money';
import type { MachineStatus } from '@/types/models';

const statuses: { value: MachineStatus; label: string }[] = [
  { value: 'available', label: 'Available' },
  { value: 'maintenance', label: 'Under maintenance' },
  { value: 'retired', label: 'Retired' },
];

export default function NewMachineScreen() {
  const { data: items } = useAsyncData(() => listItems({ filter: 'all' }));
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [itemId, setItemId] = useState<string | null>(null);
  const [purchaseDate, setPurchaseDate] = useState<string | null>(null);
  const [status, setStatus] = useState<MachineStatus>('available');
  const [hourMeter, setHourMeter] = useState('');
  const [rate, setRate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) {
      toast.error('Enter a machine name');
      return;
    }
    if (!number.trim()) {
      toast.error('Enter the machine number');
      return;
    }
    if (rupeesToPaise(rate) <= 0) {
      toast.error('Enter an hourly rate');
      return;
    }
    const meter = Number.parseFloat(hourMeter) || 0;
    if (meter < 0) {
      toast.error('Hour meter cannot be negative');
      return;
    }
    setSaving(true);
    try {
      await createMachine({
        name: name.trim(),
        machine_number: number.trim(),
        item_id: itemId,
        purchase_date: purchaseDate,
        status,
        hour_meter: meter,
        hourly_rate: rupeesToPaise(rate),
        notes: notes || null,
      });
      successFeedback();
      toast.success('Machine added');
      router.back();
    } catch (error) {
      toast.error('Could not add machine', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      keyboardAvoiding
      footer={
        <Button
          label="Save machine"
          fullWidth
          size="lg"
          loading={saving}
          onPress={() => void save()}
        />
      }>
      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          MACHINE DETAILS
        </AppText>
        <TextField
          label="Machine name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. JCB 3DX"
          required
          autoCapitalize="words"
        />
        <TextField
          label="Machine number"
          value={number}
          onChangeText={setNumber}
          placeholder="Registration or asset number"
          required
          autoCapitalize="characters"
        />
        <SelectField
          label="Linked inventory item"
          value={itemId}
          onChange={setItemId}
          placeholder="Not linked"
          options={(items ?? []).map((item) => ({
            value: item.id,
            label: item.name,
            description: item.sku ?? undefined,
          }))}
          emptyLabel="Create an inventory item first if you want to link stock."
        />
        <DateField
          label="Purchase date"
          value={purchaseDate}
          onChange={setPurchaseDate}
          optional
        />
      </View>

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          METER & RATE
        </AppText>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Current hour meter"
              value={hourMeter}
              onChangeText={setHourMeter}
              keyboardType="decimal-pad"
              placeholder="0"
            />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label="Hourly rate"
              value={rate}
              onChangeText={setRate}
              prefix="₹"
              money
              required
            />
          </View>
        </View>
        <SelectField
          label="Status"
          value={status}
          onChange={(value) => setStatus(value as MachineStatus)}
          options={statuses}
        />
        <TextField
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Ownership, capacity, attachments"
          multiline
          numberOfLines={3}
        />
      </View>

      <View style={{ gap: spacing.sm }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          HOW SESSIONS WORK
        </AppText>
        <AppText variant="caption" color="secondary">
          Start a session when the machine goes out, then enter the end meter reading. RentUp
          calculates hours and can generate a standalone invoice for the customer.
        </AppText>
      </View>
    </Screen>
  );
}
