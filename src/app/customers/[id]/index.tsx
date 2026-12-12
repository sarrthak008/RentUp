import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  ArchiveRestore,
  Building,
  ClipboardList,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Trash,
  UserRound,
  Wallet,
} from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { InvoiceCard } from '@/components/cards/invoice-card';
import { RentalCard } from '@/components/cards/rental-card';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { TextField } from '@/components/ui/input';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Money } from '@/components/ui/money';
import { Screen } from '@/components/ui/screen';
import {
  createSite,
  deleteSite,
  updateSite,
} from '@/database/repositories/site.repository';
import {
  getCustomerDetail,
  setCustomerArchived,
} from '@/database/repositories/customer.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { toast } from '@/store/toast';
import { spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatDate } from '@/utils/dates';
import { successFeedback } from '@/utils/haptics';
import { callLink, paymentModeLabel, whatsappLink } from '@/utils/labels';
import { formatCurrency } from '@/utils/money';
import type { Site } from '@/types/models';

export default function CustomerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { data: detail, refresh, loading } = useAsyncData(() => getCustomerDetail(id));

  const [siteOpen, setSiteOpen] = useState(false);
  const [editingSite, setEditingSite] = useState<Site | null>(null);
  const [siteName, setSiteName] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [siteNotes, setSiteNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const customer = detail?.customer ?? null;

  const openSite = (site?: Site) => {
    setEditingSite(site ?? null);
    setSiteName(site?.name ?? '');
    setSiteAddress(site?.address ?? '');
    setContactPerson(site?.contact_person ?? '');
    setContactNumber(site?.contact_number ?? '');
    setSiteNotes(site?.notes ?? '');
    setSiteOpen(true);
  };

  const saveSite = async () => {
    if (!siteName.trim()) {
      toast.error('Site name is required');
      return;
    }
    setSaving(true);
    try {
      if (editingSite) {
        await updateSite(editingSite.id, {
          name: siteName,
          address: siteAddress,
          contact_person: contactPerson,
          contact_number: contactNumber,
          notes: siteNotes,
        });
        toast.success('Site updated');
      } else {
        await createSite({
          customer_id: id,
          name: siteName,
          address: siteAddress,
          contact_person: contactPerson,
          contact_number: contactNumber,
          notes: siteNotes,
        });
        toast.success('Site added');
      }
      successFeedback();
      setSiteOpen(false);
      await refresh();
    } catch (error) {
      toast.error('Could not save site', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const removeSite = (site: Site) => {
    Alert.alert('Delete site?', `${site.name} will be removed if it is not used by any rental.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSite(site.id);
            toast.success('Site deleted');
            await refresh();
          } catch (error) {
            toast.error('Could not delete site', error instanceof Error ? error.message : undefined);
          }
        },
      },
    ]);
  };

  const toggleArchive = () => {
    if (!customer) return;
    const archive = !customer.archived;
    Alert.alert(
      archive ? 'Archive customer?' : 'Restore customer?',
      archive ? 'Active rentals must be closed first.' : undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: archive ? 'Archive' : 'Restore',
          style: archive ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await setCustomerArchived(customer.id, archive);
              toast.success(archive ? 'Customer archived' : 'Customer restored');
              await refresh();
            } catch (error) {
              toast.error('Could not update customer', error instanceof Error ? error.message : undefined);
            }
          },
        },
      ]
    );
  };

  const phone = customer?.whatsapp || customer?.phone;
  const call = callLink(customer?.phone ?? customer?.whatsapp);
  const chat = whatsappLink(phone, `Hello ${customer?.name ?? ''},`);

  return (
    <>
      <Stack.Screen
        options={{
          title: customer?.name ?? 'Customer',
          headerRight: customer
            ? () => (
                <HeaderButton
                  icon={Pencil}
                  label="Edit customer"
                  onPress={() => router.push(`/customers/${customer.id}/edit`)}
                />
              )
            : undefined,
        }}
      />
      <Screen>
        {!customer && !loading ? (
          <EmptyState icon={UserRound} title="Customer not found" message="They may have been removed." />
        ) : detail && customer ? (
          <>
            <Card style={{ gap: spacing.lg }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <Avatar name={customer.name} size={56} />
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="title2" numberOfLines={1}>
                    {customer.name}
                  </AppText>
                  {customer.company_name ? (
                    <AppText variant="footnote" color="secondary" numberOfLines={1}>
                      {customer.company_name}
                    </AppText>
                  ) : null}
                  <AppText variant="caption" color="tertiary">
                    Customer since {formatDate(customer.created_at, 'MMM yyyy')}
                  </AppText>
                </View>
                {customer.archived ? (
                  <AppText variant="caption" color="secondary">
                    Archived
                  </AppText>
                ) : null}
              </View>

              <View style={[styles.statsRow, { borderTopColor: colors.divider }]}>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption" color="secondary">
                    Outstanding
                  </AppText>
                  <Money value={detail.outstanding} variant="title3" color={detail.outstanding > 0 ? 'danger' : 'success'} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption" color="secondary">
                    Active rentals
                  </AppText>
                  <AppText variant="title3">{detail.activeRentals.length}</AppText>
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption" color="secondary">
                    Sites
                  </AppText>
                  <AppText variant="title3">{detail.sites.length}</AppText>
                </View>
              </View>

              {customer.phone || customer.whatsapp ? (
                <View style={styles.contactRow}>
                  {call ? (
                    <Button
                      label={customer.phone ?? 'Call'}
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

              {customer.address ? (
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <MapPin size={16} color={colors.textTertiary} style={{ marginTop: 2 }} />
                  <AppText variant="footnote" color="secondary" style={{ flex: 1 }}>
                    {customer.address}
                  </AppText>
                </View>
              ) : null}
              {customer.gst_number ? (
                <AppText variant="caption" color="secondary">
                  GSTIN {customer.gst_number}
                </AppText>
              ) : null}
              {customer.notes ? (
                <AppText variant="footnote" color="secondary">
                  {customer.notes}
                </AppText>
              ) : null}
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <Button
                label="New rental"
                icon={ClipboardList}
                style={{ flex: 1 }}
                onPress={() => router.push(`/rentals/new?customerId=${customer.id}`)}
              />
              <Button
                label="Add site"
                icon={Plus}
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => openSite()}
              />
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Active rentals" />
              {detail.activeRentals.length ? (
                detail.activeRentals.map((rental) => (
                  <RentalCard
                    key={rental.id}
                    rental={{ ...rental, customer_name: customer.name }}
                    onPress={() => router.push(`/rentals/${rental.id}`)}
                  />
                ))
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No active rentals"
                  message="Create a rental to issue equipment to this customer."
                  compact
                />
              )}
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title="Sites"
                action={
                  <Pressable onPress={() => openSite()} hitSlop={8}>
                    <AppText variant="caption" color="accent" weight="semibold">
                      Add
                    </AppText>
                  </Pressable>
                }
              />
              {detail.sites.length ? (
                <ListGroup>
                  {detail.sites.map((site) => (
                    <ListRow
                      key={site.id}
                      title={site.name}
                      subtitle={[site.address, site.contact_person, site.contact_number]
                        .filter(Boolean)
                        .join(' · ')}
                      icon={MapPin}
                      onPress={() => openSite(site)}
                      right={
                        <Pressable hitSlop={10} onPress={() => removeSite(site)} style={{ padding: 4 }}>
                          <Trash size={16} color={colors.textTertiary} />
                        </Pressable>
                      }
                    />
                  ))}
                </ListGroup>
              ) : (
                <Card variant="flat">
                  <AppText variant="footnote" color="secondary">
                    Add sites to track where equipment is used and who to contact on site.
                  </AppText>
                </Card>
              )}
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Invoices" />
              {detail.invoices.length ? (
                detail.invoices.map((invoice) => (
                  <InvoiceCard
                    key={invoice.id}
                    invoice={{ ...invoice, customer_name: customer.name }}
                    onPress={() => router.push(`/invoices/${invoice.id}`)}
                  />
                ))
              ) : (
                <Card variant="flat">
                  <AppText variant="footnote" color="secondary">
                    No invoices for this customer yet.
                  </AppText>
                </Card>
              )}
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Recent payments" />
              {detail.payments.length ? (
                <ListGroup>
                  {detail.payments.slice(0, 6).map((payment) => (
                    <ListRow
                      key={payment.id}
                      title={payment.receipt_number}
                      subtitle={`${formatDate(payment.payment_date)} · ${paymentModeLabel(payment.mode)}`}
                      icon={Wallet}
                      value={formatCurrency(payment.amount)}
                      showChevron={false}
                    />
                  ))}
                </ListGroup>
              ) : (
                <Card variant="flat">
                  <AppText variant="footnote" color="secondary">
                    Payments will appear after receipts are recorded.
                  </AppText>
                </Card>
              )}
            </View>

            <ListGroup>
              <ListRow
                title={customer.archived ? 'Restore customer' : 'Archive customer'}
                subtitle={
                  customer.archived
                    ? 'Make this customer available again'
                    : 'Hide from new rentals, keep history'
                }
                icon={ArchiveRestore}
                destructive={!customer.archived}
                onPress={toggleArchive}
              />
            </ListGroup>

            <View style={{ gap: spacing.sm }}>
              <AppText variant="footnote" weight="semibold" color="secondary">
                RECENT RENTALS
              </AppText>
              {detail.rentals.slice(0, 5).map((rental) => (
                <ListRow
                  key={rental.id}
                  title={rental.rental_number}
                  subtitle={formatDate(rental.start_date)}
                  icon={Building}
                  value={rental.status.replace(/_/g, ' ')}
                  onPress={() => router.push(`/rentals/${rental.id}`)}
                />
              ))}
            </View>
          </>
        ) : null}
      </Screen>

      <BottomSheet
        visible={siteOpen}
        onClose={() => setSiteOpen(false)}
        title={editingSite ? 'Edit site' : 'Add site'}
        footer={
          <Button
            label={editingSite ? 'Save site' : 'Add site'}
            fullWidth
            loading={saving}
            onPress={() => void saveSite()}
          />
        }>
        <TextField
          label="Site name"
          value={siteName}
          onChangeText={setSiteName}
          placeholder="e.g. Whitefield project"
          required
          autoFocus
        />
        <TextField
          label="Address"
          value={siteAddress}
          onChangeText={setSiteAddress}
          placeholder="Site location"
        />
        <TextField
          label="Contact person"
          value={contactPerson}
          onChangeText={setContactPerson}
          placeholder="Supervisor name"
        />
        <TextField
          label="Contact number"
          value={contactNumber}
          onChangeText={setContactNumber}
          keyboardType="phone-pad"
        />
        <TextField
          label="Notes"
          value={siteNotes}
          onChangeText={setSiteNotes}
          placeholder="Gate codes, working hours"
        />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
  },
  contactRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
});
