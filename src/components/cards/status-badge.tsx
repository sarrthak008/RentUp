import { Badge, type BadgeTone } from '@/components/ui/badge';
import type { InvoiceStatus, MachineStatus, RentalStatus } from '@/types/models';

const rentalMap: Record<RentalStatus, { label: string; tone: BadgeTone }> = {
  active: { label: 'Active', tone: 'accent' },
  partially_returned: { label: 'Partially returned', tone: 'warning' },
  returned: { label: 'Returned', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

const invoiceMap: Record<InvoiceStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Pending', tone: 'warning' },
  partial: { label: 'Partial', tone: 'accent' },
  paid: { label: 'Paid', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

const machineMap: Record<MachineStatus, { label: string; tone: BadgeTone }> = {
  available: { label: 'Available', tone: 'success' },
  rented: { label: 'In use', tone: 'accent' },
  maintenance: { label: 'Maintenance', tone: 'warning' },
  retired: { label: 'Retired', tone: 'neutral' },
};

export function RentalStatusBadge({ status, size }: { status: RentalStatus; size?: 'sm' | 'md' }) {
  const item = rentalMap[status];
  return <Badge label={item.label} tone={item.tone} size={size} dot />;
}

export function InvoiceStatusBadge({ status, size }: { status: InvoiceStatus; size?: 'sm' | 'md' }) {
  const item = invoiceMap[status];
  return <Badge label={item.label} tone={item.tone} size={size} dot />;
}

export function MachineStatusBadge({ status, size }: { status: MachineStatus; size?: 'sm' | 'md' }) {
  const item = machineMap[status];
  return <Badge label={item.label} tone={item.tone} size={size} dot />;
}

export function invoiceStatusLabel(status: InvoiceStatus): string {
  return invoiceMap[status].label;
}
