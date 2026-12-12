import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  CircleAlert,
  Gauge,
  Pencil,
  Play,
  Receipt,
  Square,
  Trash2,
  Wrench,
} from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { MachineStatusBadge } from '@/components/cards/status-badge';
import { AppText } from '@/components/ui/app-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { TextField } from '@/components/ui/input';
import { KeyValue, TotalsRow } from '@/components/ui/key-value';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Money } from '@/components/ui/money';
import { Screen } from '@/components/ui/screen';
import { SelectField } from '@/components/ui/select-field';
import { getCustomerOptions } from '@/database/repositories/customer.repository';
import {
  addMaintenance,
  completeMachineSession,
  deleteMachine,
  generateMachineInvoice,
  getMachineDetail,
  startMachineSession,
  updateMachine,
} from '@/database/repositories/machine.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatDate, formatDateTime, nowIso, todayIso } from '@/utils/dates';
import { successFeedback } from '@/utils/haptics';
import { paiseToInput, rupeesToPaise } from '@/utils/money';
import type { MachineStatus } from '@/types/models';

const statuses: { value: MachineStatus; label: string }[] = [
  { value: 'available', label: 'Available' },
  { value: 'maintenance', label: 'Under maintenance' },
  { value: 'retired', label: 'Retired' },
];

function currentTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function combine(date: string, time: string): string {
  const parsed = new Date(`${date}T${time || '00:00'}:00`);
  return Number.isNaN(parsed.getTime()) ? nowIso() : parsed.toISOString();
}

export default function MachineDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { data, refresh, loading } = useAsyncData(async () => {
    const [detail, customers] = await Promise.all([getMachineDetail(id), getCustomerOptions()]);
    return { detail, customers };
  });

  const machine = data?.detail?.machine ?? null;
  const detail = data?.detail ?? null;
  const customers = data?.customers ?? [];
  const sessions = detail?.sessions ?? [];
  const maintenanceEntries = detail?.maintenance ?? [];

  const [startOpen, setStartOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(todayIso());
  const [startTime, setStartTime] = useState(currentTime());
  const [startMeter, setStartMeter] = useState('');
  const [sessionRate, setSessionRate] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');

  const [endDate, setEndDate] = useState(todayIso());
  const [endTime, setEndTime] = useState(currentTime());
  const [endMeter, setEndMeter] = useState('');
  const [endNotes, setEndNotes] = useState('');

  const [serviceType, setServiceType] = useState('Service');
  const [serviceDescription, setServiceDescription] = useState('');
  const [serviceCost, setServiceCost] = useState('');
  const [serviceDate, setServiceDate] = useState(todayIso());
  const [nextService, setNextService] = useState<string | null>(null);
  const [serviceNotes, setServiceNotes] = useState('');

  const [editName, setEditName] = useState('');
  const [editNumber, setEditNumber] = useState('');
  const [editStatus, setEditStatus] = useState<MachineStatus>('available');
  const [editMeter, setEditMeter] = useState('');
  const [editRate, setEditRate] = useState('');

  const openStart = () => {
    if (!machine) return;
    setCustomerId(null);
    setStartDate(todayIso());
    setStartTime(currentTime());
    setStartMeter(String(machine.hour_meter));
    setSessionRate(paiseToInput(machine.hourly_rate));
    setSessionNotes('');
    setStartOpen(true);
  };

  const openEnd = () => {
    if (!machine) return;
    setEndDate(todayIso());
    setEndTime(currentTime());
    setEndMeter(String(machine.hour_meter));
    setEndNotes('');
    setEndOpen(true);
  };

  const openEdit = () => {
    if (!machine) return;
    setEditName(machine.name);
    setEditNumber(machine.machine_number);
    setEditStatus(machine.status);
    setEditMeter(String(machine.hour_meter));
    setEditRate(paiseToInput(machine.hourly_rate));
    setEditOpen(true);
  };

  const start = async () => {
    if (!machine) return;
    const meter = Number.parseFloat(startMeter);
    if (!Number.isFinite(meter) || meter < 0) {
      toast.error('Enter a valid start meter reading');
      return;
    }
    const rate = rupeesToPaise(sessionRate);
    if (rate <= 0) {
      toast.error('Enter a valid hourly rate');
      return;
    }
    setSaving(true);
    try {
      await startMachineSession({
        machine_id: machine.id,
        customer_id: customerId,
        start_at: combine(startDate, startTime),
        start_meter: meter,
        hourly_rate: rate,
        notes: sessionNotes || null,
      });
      successFeedback();
      toast.success('Session started');
      setStartOpen(false);
      await refresh();
    } catch (error) {
      toast.error('Could not start session', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const finish = async () => {
    if (!detail?.activeSession) return;
    const meter = Number.parseFloat(endMeter);
    if (!Number.isFinite(meter) || meter < 0) {
      toast.error('Enter a valid end meter reading');
      return;
    }
    setSaving(true);
    try {
      const amount = await completeMachineSession(detail.activeSession.id, {
        end_at: combine(endDate, endTime),
        end_meter: meter,
        notes: endNotes || null,
      });
      successFeedback();
      toast.success('Session completed', `Billable amount ₹${(amount / 100).toFixed(2)}.`);
      setEndOpen(false);
      await refresh();
    } catch (error) {
      toast.error('Could not complete session', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const addService = async () => {
    if (!machine) return;
    if (!serviceType.trim()) {
      toast.error('Enter a maintenance type');
      return;
    }
    setSaving(true);
    try {
      await addMaintenance({
        machine_id: machine.id,
        type: serviceType,
        description: serviceDescription || null,
        cost: rupeesToPaise(serviceCost),
        service_date: serviceDate,
        next_service_date: nextService,
        notes: serviceNotes || null,
      });
      successFeedback();
      toast.success('Maintenance recorded', 'It is not posted as an expense automatically.');
      setMaintenanceOpen(false);
      setServiceDescription('');
      setServiceCost('');
      setServiceNotes('');
      setNextService(null);
      await refresh();
    } catch (error) {
      toast.error('Could not record maintenance', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const edit = async () => {
    if (!machine) return;
    if (!editName.trim() || !editNumber.trim()) {
      toast.error('Name and number are required');
      return;
    }
    const meter = Number.parseFloat(editMeter);
    if (!Number.isFinite(meter) || meter < 0) {
      toast.error('Enter a valid hour meter');
      return;
    }
    const rate = rupeesToPaise(editRate);
    if (rate <= 0) {
      toast.error('Enter a valid hourly rate');
      return;
    }
    setSaving(true);
    try {
      await updateMachine(machine.id, {
        name: editName.trim(),
        machine_number: editNumber.trim(),
        item_id: machine.item_id,
        purchase_date: machine.purchase_date,
        status: editStatus,
        hour_meter: meter,
        hourly_rate: rate,
        notes: machine.notes,
      });
      successFeedback();
      toast.success('Machine updated');
      setEditOpen(false);
      await refresh();
    } catch (error) {
      toast.error('Could not update machine', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const invoiceSession = async (sessionId: string) => {
    try {
      const invoiceId = await generateMachineInvoice(sessionId);
      successFeedback();
      toast.success('Invoice generated');
      await refresh();
      router.push(`/invoices/${invoiceId}`);
    } catch (error) {
      toast.error('Could not generate invoice', error instanceof Error ? error.message : undefined);
    }
  };

  const remove = () => {
    if (!machine) return;
    Alert.alert('Delete machine?', 'Sessions and maintenance history for this machine are kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMachine(machine.id);
            toast.success('Machine deleted');
            router.back();
          } catch (error) {
            toast.error('Could not delete machine', error instanceof Error ? error.message : undefined);
          }
        },
      },
    ]);
  };

  const activeSession = detail?.activeSession ?? null;

  return (
    <>
      <Stack.Screen
        options={{
          title: machine?.name ?? 'Machine',
          headerRight: machine
            ? () => <HeaderButton icon={Pencil} label="Edit machine" onPress={openEdit} />
            : undefined,
        }}
      />
      <Screen>
        {!machine && !loading ? (
          <EmptyState
            icon={CircleAlert}
            title="Machine not found"
            message="It may have been deleted."
          />
        ) : machine ? (
          <>
            <Card style={{ gap: spacing.lg }}>
              <View style={styles.headerRow}>
                <View style={{ flex: 1, gap: 3 }}>
                  <AppText variant="title2">{machine.name}</AppText>
                  <AppText variant="callout" color="secondary">
                    {machine.machine_number}
                  </AppText>
                  {machine.item_name ? (
                    <AppText variant="caption" color="tertiary">
                      Linked inventory: {machine.item_name}
                    </AppText>
                  ) : null}
                </View>
                <MachineStatusBadge status={machine.status} />
              </View>

              <View style={[styles.meterRow, { borderTopColor: colors.divider }]}>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption" color="secondary">
                    Hour meter
                  </AppText>
                  <AppText variant="title2" tabular>
                    {machine.hour_meter.toFixed(1)} hrs
                  </AppText>
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption" color="secondary">
                    Hourly rate
                  </AppText>
                  <Money value={machine.hourly_rate} variant="title3" color="accent" />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption" color="secondary">
                    Purchase
                  </AppText>
                  <AppText variant="callout">{formatDate(machine.purchase_date)}</AppText>
                </View>
              </View>

              {machine.notes ? (
                <AppText variant="footnote" color="secondary">
                  {machine.notes}
                </AppText>
              ) : null}
            </Card>

            {activeSession ? (
              <Card variant="outlined" style={{ gap: spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Play size={16} color={colors.accent} />
                  <AppText variant="callout" weight="semibold">
                    Active session
                  </AppText>
                </View>
                <View style={{ gap: 4 }}>
                  <KeyValue label="Customer" value={activeSession.customer_name ?? 'Walk-in'} />
                  <KeyValue label="Started" value={formatDateTime(activeSession.start_at)} />
                  <KeyValue label="Start meter" value={`${activeSession.start_meter} hrs`} />
                  <KeyValue
                    label="Rate"
                    value={`₹${(activeSession.hourly_rate / 100).toFixed(2)} / hr`}
                  />
                </View>
                <Button label="Complete session" icon={Square} onPress={openEnd} />
              </Card>
            ) : (
              <Button
                label="Start session"
                icon={Play}
                onPress={openStart}
                disabled={machine.status === 'retired' || machine.status === 'maintenance'}
              />
            )}

            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <Button
                label="Maintenance"
                icon={Wrench}
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => setMaintenanceOpen(true)}
              />
              <Button
                label="Delete"
                icon={Trash2}
                variant="danger"
                style={{ flex: 1 }}
                onPress={remove}
              />
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Sessions" />
              {sessions.length ? (
                <ListGroup>
                  {sessions.map((session) => (
                    <ListRow
                      key={session.id}
                      title={session.customer_name ?? 'Walk-in'}
                      subtitle={`${formatDateTime(session.start_at)}${
                        session.end_at ? ` → ${formatDateTime(session.end_at)}` : ' · running'
                      }`}
                      icon={Gauge}
                      value={
                        session.amount !== null
                          ? `₹${(session.amount / 100).toFixed(2)}`
                          : session.status === 'active'
                            ? 'Active'
                            : '—'
                      }
                      onPress={
                        session.status === 'completed' && !session.invoice_id && session.customer_id
                          ? () => void invoiceSession(session.id)
                          : session.invoice_id
                            ? () => router.push(`/invoices/${session.invoice_id}`)
                            : undefined
                      }
                      right={
                        session.status === 'completed' && !session.invoice_id && session.customer_id ? (
                          <Pressable
                            hitSlop={8}
                            onPress={() => void invoiceSession(session.id)}
                            style={[styles.invoiceButton, { backgroundColor: colors.accentSoft }]}>
                            <Receipt size={14} color={colors.accent} />
                            <AppText variant="caption" color="accent" weight="semibold">
                              Invoice
                            </AppText>
                          </Pressable>
                        ) : undefined
                      }
                    />
                  ))}
                </ListGroup>
              ) : (
                <Card variant="flat">
                  <AppText variant="footnote" color="secondary">
                    No sessions recorded yet.
                  </AppText>
                </Card>
              )}
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title="Maintenance"
                action={
                  <Pressable onPress={() => setMaintenanceOpen(true)} hitSlop={8}>
                    <AppText variant="caption" color="accent" weight="semibold">
                      Add
                    </AppText>
                  </Pressable>
                }
              />
              {maintenanceEntries.length ? (
                <ListGroup>
                  {maintenanceEntries.map((entry) => (
                    <ListRow
                      key={entry.id}
                      title={entry.type}
                      subtitle={`${formatDate(entry.service_date)}${
                        entry.next_service_date ? ` · next ${formatDate(entry.next_service_date)}` : ''
                      }${entry.description ? ` · ${entry.description}` : ''}`}
                      icon={Wrench}
                      value={entry.cost ? `₹${(entry.cost / 100).toFixed(2)}` : undefined}
                      showChevron={false}
                    />
                  ))}
                </ListGroup>
              ) : (
                <Card variant="flat">
                  <AppText variant="footnote" color="secondary">
                    No maintenance logged. Add services to track costs and next due dates.
                  </AppText>
                </Card>
              )}
            </View>
          </>
        ) : null}
      </Screen>

      <BottomSheet
        visible={startOpen}
        onClose={() => setStartOpen(false)}
        title="Start session"
        subtitle={machine ? `${machine.name} · meter ${machine.hour_meter} hrs` : undefined}
        footer={<Button label="Start session" fullWidth loading={saving} onPress={() => void start()} />}>
        <SelectField
          label="Customer"
          value={customerId}
          onChange={setCustomerId}
          placeholder="Walk-in / no customer"
          options={customers.map((customer) => ({
            value: customer.id,
            label: customer.name,
            description: customer.phone ?? undefined,
          }))}
          searchable
        />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <DateField label="Start date" value={startDate} onChange={(value) => setStartDate(value ?? todayIso())} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label="Time (HH:MM)" value={startTime} onChangeText={setStartTime} keyboardType="numbers-and-punctuation" />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Start meter"
              value={startMeter}
              onChangeText={setStartMeter}
              keyboardType="decimal-pad"
              required
            />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label="Hourly rate"
              value={sessionRate}
              onChangeText={setSessionRate}
              prefix="₹"
              money
              required
            />
          </View>
        </View>
        <TextField
          label="Notes"
          value={sessionNotes}
          onChangeText={setSessionNotes}
          placeholder="Site, operator, work type"
        />
      </BottomSheet>

      <BottomSheet
        visible={endOpen}
        onClose={() => setEndOpen(false)}
        title="Complete session"
        subtitle={activeSession ? `Started ${formatDateTime(activeSession.start_at)}` : undefined}
        footer={<Button label="Complete session" fullWidth loading={saving} onPress={() => void finish()} />}>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <DateField label="End date" value={endDate} onChange={(value) => setEndDate(value ?? todayIso())} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label="Time (HH:MM)" value={endTime} onChangeText={setEndTime} keyboardType="numbers-and-punctuation" />
          </View>
        </View>
        <TextField
          label="End meter"
          value={endMeter}
          onChangeText={setEndMeter}
          keyboardType="decimal-pad"
          required
        />
        <TextField
          label="Notes"
          value={endNotes}
          onChangeText={setEndNotes}
          placeholder="Work completed, issues"
        />
        <View style={[styles.note, { backgroundColor: colors.cardSecondary }]}>
          <AppText variant="caption" color="secondary">
            Amount is calculated from the session duration × hourly rate. You can generate an
            invoice from the session afterwards.
          </AppText>
        </View>
      </BottomSheet>

      <BottomSheet
        visible={maintenanceOpen}
        onClose={() => setMaintenanceOpen(false)}
        title="Record maintenance"
        footer={<Button label="Save maintenance" fullWidth loading={saving} onPress={() => void addService()} />}>
        <SelectField
          label="Type"
          value={serviceType}
          onChange={setServiceType}
          options={['Service', 'Repair', 'Inspection', 'Other'].map((item) => ({
            value: item,
            label: item,
          }))}
        />
        <TextField
          label="Description"
          value={serviceDescription}
          onChangeText={setServiceDescription}
          placeholder="What was done"
        />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Cost"
              value={serviceCost}
              onChangeText={setServiceCost}
              prefix="₹"
              money
            />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label="Service date" value={serviceDate} onChange={(value) => setServiceDate(value ?? todayIso())} />
          </View>
        </View>
        <DateField
          label="Next service date"
          value={nextService}
          onChange={setNextService}
          optional
        />
        <TextField label="Notes" value={serviceNotes} onChangeText={setServiceNotes} multiline numberOfLines={3} />
        <AppText variant="caption" color="tertiary">
          Maintenance cost is tracked here but not posted as an expense automatically. Add an
          expense separately if it was paid.
        </AppText>
      </BottomSheet>

      <BottomSheet
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit machine"
        footer={<Button label="Save changes" fullWidth loading={saving} onPress={() => void edit()} />}>
        <TextField label="Name" value={editName} onChangeText={setEditName} required />
        <TextField label="Machine number" value={editNumber} onChangeText={setEditNumber} required autoCapitalize="characters" />
        <SelectField
          label="Status"
          value={editStatus}
          onChange={(value) => setEditStatus(value as MachineStatus)}
          options={statuses}
        />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Hour meter"
              value={editMeter}
              onChangeText={setEditMeter}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label="Hourly rate" value={editRate} onChangeText={setEditRate} prefix="₹" money />
          </View>
        </View>
        <TotalsRow
          label="Current status"
          value={machine?.status.replace(/_/g, ' ') ?? ''}
        />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  meterRow: {
    flexDirection: 'row',
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
  },
  invoiceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  note: {
    borderRadius: radius.sm,
    padding: spacing.md,
  },
});
