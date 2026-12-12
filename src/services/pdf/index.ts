import * as Print from 'expo-print';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { getInvoiceDetail } from '@/database/repositories/invoice.repository';
import { getPaymentDetail } from '@/database/repositories/payment.repository';
import { getFirm } from '@/database/repositories/firm.repository';
import { getSettings } from '@/database/repositories/settings.repository';
import type { Firm, Invoice, InvoiceItem, Payment } from '@/types/models';
import { formatDate, formatDateTime } from '@/utils/dates';
import { formatCurrency } from '@/utils/money';
import type { ReportResult } from '@/types/domain';

function esc(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function nl2br(value: string | null | undefined): string {
  return esc(value ?? '').replace(/\n/g, '<br/>');
}

async function logoDataUri(firm: Firm | null): Promise<string> {
  if (!firm?.logo_uri) return '';
  try {
    const file = new File(firm.logo_uri);
    if (!file.exists) return '';
    const base64 = await file.base64();
    const extension = firm.logo_uri.split('.').pop()?.toLowerCase();
    const mime = extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : 'image/jpeg';
    return `data:${mime};base64,${base64}`;
  } catch {
    return '';
  }
}

const baseStyles = `
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1D1D1F; margin: 0; padding: 32px 34px; font-size: 12px; line-height: 1.5; }
  .top { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #007AFF; padding-bottom: 20px; }
  .firm { display: flex; gap: 12px; align-items: flex-start; }
  .firm img { width: 54px; height: 54px; object-fit: contain; border-radius: 10px; }
  .firm-name { font-size: 20px; font-weight: 700; letter-spacing: -0.4px; }
  .muted { color: #86868B; }
  .doc-title { text-align: right; }
  .doc-title h1 { margin: 0; font-size: 26px; letter-spacing: 1px; color: #007AFF; }
  .doc-title .number { font-weight: 600; font-size: 13px; margin-top: 4px; }
  .meta { display: flex; justify-content: space-between; gap: 24px; margin: 24px 0; }
  .meta-block { flex: 1; }
  .label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.8px; color: #86868B; font-weight: 600; margin-bottom: 4px; }
  .strong { font-weight: 600; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { text-align: left; font-size: 9px; letter-spacing: 0.6px; text-transform: uppercase; color: #86868B; border-bottom: 1px solid #E5E5EA; padding: 8px 6px; }
  td { padding: 9px 6px; border-bottom: 1px solid #F2F2F7; vertical-align: top; }
  .right { text-align: right; }
  .center { text-align: center; }
  .totals { margin-left: auto; width: 46%; margin-top: 14px; }
  .totals td { border: 0; padding: 4px 6px; }
  .totals .grand td { border-top: 1px solid #E5E5EA; padding-top: 9px; font-size: 15px; font-weight: 700; }
  .badge { display: inline-block; padding: 3px 9px; border-radius: 10px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; }
  .paid { background: #E9F9EE; color: #1C8A3B; }
  .due { background: #FFF4E5; color: #A86500; }
  .overdue { background: #FFECEB; color: #C4281E; }
  .cancelled { background: #F2F2F7; color: #86868B; }
  .section { margin-top: 24px; }
  .section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; color: #1D1D1F; margin-bottom: 6px; }
  .footer { margin-top: 30px; border-top: 1px solid #E5E5EA; padding-top: 14px; color: #86868B; font-size: 10px; display: flex; justify-content: space-between; gap: 20px; }
  .sign { margin-top: 42px; text-align: right; }
  .sign-line { border-top: 1px solid #86868B; width: 160px; margin-left: auto; padding-top: 4px; }
  .small { font-size: 10px; }
  @page { margin: 0; }
`;

function statusClass(status: string): string {
  if (status === 'paid') return 'paid';
  if (status === 'overdue') return 'overdue';
  if (status === 'cancelled') return 'cancelled';
  return 'due';
}

function statusLabel(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function buildInvoiceHtml(params: {
  firm: Firm | null;
  invoice: Invoice;
  customer: { name: string; phone?: string | null; address?: string | null; company_name?: string | null; gst_number?: string | null };
  siteName?: string | null;
  items: InvoiceItem[];
  payments: Payment[];
  settings: Record<string, string>;
  logo?: string;
}): string {
  const { firm, invoice, customer, siteName, items, payments, settings, logo } = params;
  const balance = invoice.balance;
  const paymentRows = payments
    .map(
      (payment) => `<tr>
        <td>${esc(formatDate(payment.payment_date))}</td>
        <td>${esc(payment.receipt_number)}</td>
        <td>${esc(payment.mode.toUpperCase())}</td>
        <td class="right">${esc(formatCurrency(payment.amount))}</td>
      </tr>`
    )
    .join('');

  const itemRows = items
    .map(
      (item) => `<tr>
        <td>${esc(item.description)}</td>
        <td class="center">${esc(item.quantity)} × ${esc(item.units)}</td>
        <td class="right">${esc(formatCurrency(item.rate))}</td>
        <td class="right strong">${esc(formatCurrency(item.amount))}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html><html><head><meta charset="utf-8"/><style>${baseStyles}</style></head><body>
    <div class="top">
      <div class="firm">
        ${logo ? `<img src="${logo}" alt="logo"/>` : ''}
        <div>
          <div class="firm-name">${esc(firm?.name ?? 'RentUp')}</div>
          ${firm?.address ? `<div class="muted">${nl2br([firm.address, firm.city, firm.state, firm.pincode].filter(Boolean).join(', '))}</div>` : ''}
          ${firm?.mobile ? `<div class="muted">${esc(firm.mobile)}${firm.email ? ` · ${esc(firm.email)}` : ''}</div>` : ''}
          ${firm?.gst_number ? `<div class="muted">GSTIN: ${esc(firm.gst_number)}</div>` : ''}
        </div>
      </div>
      <div class="doc-title">
        <h1>INVOICE</h1>
        <div class="number">${esc(invoice.invoice_number)}</div>
        <div class="muted small">Issued ${esc(formatDate(invoice.issue_date))}</div>
        <div style="margin-top:6px"><span class="badge ${statusClass(invoice.status)}">${esc(statusLabel(invoice.status))}</span></div>
      </div>
    </div>
    <div class="meta">
      <div class="meta-block">
        <div class="label">Billed to</div>
        <div class="strong">${esc(customer.name)}</div>
        ${customer.company_name ? `<div>${esc(customer.company_name)}</div>` : ''}
        ${customer.address ? `<div class="muted">${nl2br(customer.address)}</div>` : ''}
        ${customer.phone ? `<div class="muted">${esc(customer.phone)}</div>` : ''}
        ${customer.gst_number ? `<div class="muted">GSTIN: ${esc(customer.gst_number)}</div>` : ''}
        ${siteName ? `<div class="muted">Site: ${esc(siteName)}</div>` : ''}
      </div>
      <div class="meta-block" style="text-align:right">
        <div class="label">Due date</div>
        <div class="strong">${esc(formatDate(invoice.due_date))}</div>
        ${invoice.rental_id ? `<div class="muted">Equipment rental</div>` : `<div class="muted">Machine rental</div>`}
        ${invoice.notes ? `<div class="muted small" style="margin-top:6px">${nl2br(invoice.notes)}</div>` : ''}
      </div>
    </div>
    <table>
      <thead><tr><th>Description</th><th class="center">Qty × Units</th><th class="right">Rate</th><th class="right">Amount</th></tr></thead>
      <tbody>${itemRows}</tbody>
    </table>
    <table class="totals">
      <tr><td class="muted">Subtotal</td><td class="right">${esc(formatCurrency(invoice.subtotal))}</td></tr>
      ${invoice.tax_amount > 0 ? `<tr><td class="muted">Tax (${esc(invoice.tax_rate)}%)</td><td class="right">${esc(formatCurrency(invoice.tax_amount))}</td></tr>` : ''}
      <tr><td class="muted">Total</td><td class="right strong">${esc(formatCurrency(invoice.total))}</td></tr>
      <tr><td class="muted">Paid</td><td class="right">${esc(formatCurrency(invoice.amount_paid))}</td></tr>
      <tr class="grand"><td>Balance due</td><td class="right">${esc(formatCurrency(balance))}</td></tr>
    </table>
    ${
      payments.length
        ? `<div class="section"><div class="section-title">Payments received</div>
           <table><thead><tr><th>Date</th><th>Receipt</th><th>Mode</th><th class="right">Amount</th></tr></thead><tbody>${paymentRows}</tbody></table></div>`
        : ''
    }
    ${
      settings.upi_id || settings.bank_details
        ? `<div class="section"><div class="section-title">Payment details</div>
           ${settings.upi_id ? `<div>UPI: <span class="strong">${esc(settings.upi_id)}</span></div>` : ''}
           ${settings.bank_details ? `<div class="muted">${nl2br(settings.bank_details)}</div>` : ''}</div>`
        : ''
    }
    ${invoice.terms ? `<div class="section"><div class="section-title">Terms</div><div class="muted small">${nl2br(invoice.terms)}</div></div>` : ''}
    <div class="sign">
      <div class="sign-line strong">${esc(settings.signature_name || firm?.name || 'Authorised Signatory')}</div>
      <div class="muted small">Authorised signatory</div>
    </div>
    <div class="footer">
      <div>${nl2br(settings.invoice_footer || '')}</div>
      <div>Generated ${esc(formatDateTime(new Date()))}</div>
    </div>
  </body></html>`;
}

export async function buildInvoicePdfHtml(invoiceId: string): Promise<{ html: string; filename: string }> {
  const detail = await getInvoiceDetail(invoiceId);
  if (!detail) throw new Error('Invoice not found.');
  const settings = await getSettings();
  const firm = detail.firm ?? (await getFirm());
  const logo = await logoDataUri(firm);
  return {
    html: buildInvoiceHtml({
      firm,
      invoice: detail.invoice,
      customer: detail.customer,
      siteName: detail.site?.name,
      items: detail.items,
      payments: detail.payments.filter((p) => p.invoice_id === invoiceId),
      settings,
      logo,
    }),
    filename: `${detail.invoice.invoice_number}.pdf`,
  };
}

// Prints the HTML to a PDF, saves it in the app's own cache folder, then shares it.
// Sharing a file from our own folder avoids the "Not allowed to read file" error.
async function sharePdfFromHtml(html: string, filename: string, dialogTitle: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');

  const printed = await Print.printToFileAsync({ html, base64: true });
  if (!printed.base64) throw new Error('Could not create the PDF.');

  const safeName = filename.replace(/[^\w.-]+/g, '_');
  const file = new File(Paths.cache, safeName);
  if (file.exists) file.delete();
  file.create();
  file.write(printed.base64, { encoding: 'base64' });

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/pdf',
    dialogTitle,
    UTI: 'com.adobe.pdf',
  });
}

export async function shareInvoicePdf(invoiceId: string): Promise<void> {
  const { html, filename } = await buildInvoicePdfHtml(invoiceId);
  await sharePdfFromHtml(html, filename, 'Share invoice');
}

export async function printInvoice(invoiceId: string): Promise<void> {
  const { html } = await buildInvoicePdfHtml(invoiceId);
  await Print.printAsync({ html });
}

export function buildReceiptHtml(params: {
  firm: Firm | null;
  payment: Payment;
  customer: { name: string; phone?: string | null; address?: string | null };
  invoice: Invoice | null;
  logo?: string;
}): string {
  const { firm, payment, customer, invoice, logo } = params;
  return `<!doctype html><html><head><meta charset="utf-8"/><style>${baseStyles}</style></head><body>
    <div class="top">
      <div class="firm">
        ${logo ? `<img src="${logo}" alt="logo"/>` : ''}
        <div>
          <div class="firm-name">${esc(firm?.name ?? 'RentUp')}</div>
          ${firm?.address ? `<div class="muted">${nl2br([firm.address, firm.city, firm.state].filter(Boolean).join(', '))}</div>` : ''}
          ${firm?.mobile ? `<div class="muted">${esc(firm.mobile)}</div>` : ''}
        </div>
      </div>
      <div class="doc-title">
        <h1>RECEIPT</h1>
        <div class="number">${esc(payment.receipt_number)}</div>
        <div class="muted small">${esc(formatDate(payment.payment_date))}</div>
      </div>
    </div>
    <div class="meta">
      <div class="meta-block">
        <div class="label">Received from</div>
        <div class="strong">${esc(customer.name)}</div>
        ${customer.address ? `<div class="muted">${nl2br(customer.address)}</div>` : ''}
        ${customer.phone ? `<div class="muted">${esc(customer.phone)}</div>` : ''}
      </div>
      <div class="meta-block" style="text-align:right">
        <div class="label">Payment mode</div>
        <div class="strong">${esc(payment.mode.toUpperCase())}</div>
        ${payment.reference ? `<div class="muted">Ref: ${esc(payment.reference)}</div>` : ''}
        ${invoice ? `<div class="muted">Invoice: ${esc(invoice.invoice_number)}</div>` : ''}
      </div>
    </div>
    <table>
      <thead><tr><th>Description</th><th class="right">Amount</th></tr></thead>
      <tbody>
        <tr>
          <td>${esc(payment.notes || (invoice ? `Payment against ${invoice.invoice_number}` : 'Rental payment'))}</td>
          <td class="right strong">${esc(formatCurrency(payment.amount))}</td>
        </tr>
      </tbody>
    </table>
    <table class="totals">
      ${invoice ? `<tr><td class="muted">Invoice total</td><td class="right">${esc(formatCurrency(invoice.total))}</td></tr>
      <tr><td class="muted">Total paid</td><td class="right">${esc(formatCurrency(invoice.amount_paid))}</td></tr>
      <tr class="grand"><td>Balance</td><td class="right">${esc(formatCurrency(invoice.balance))}</td></tr>` : ''}
    </table>
    <div class="sign">
      <div class="sign-line strong">${esc(firm?.name ?? 'Authorised Signatory')}</div>
      <div class="muted small">Authorised signatory</div>
    </div>
    <div class="footer"><div>Thank you for your payment.</div><div>Generated ${esc(formatDateTime(new Date()))}</div></div>
  </body></html>`;
}

export async function shareReceiptPdf(paymentId: string): Promise<void> {
  const detail = await getPaymentDetail(paymentId);
  if (!detail) throw new Error('Payment not found.');
  const firm = detail.firm ?? (await getFirm());
  const html = buildReceiptHtml({
    firm,
    payment: detail.payment,
    customer: detail.customer,
    invoice: detail.invoice,
    logo: await logoDataUri(firm),
  });
  await sharePdfFromHtml(html, `${detail.payment.receipt_number}.pdf`, 'Share receipt');
}

export function buildReportHtml(report: ReportResult, firm: Firm | null): string {
  const header = report.columns.map((column) => `<th class="${column.align === 'right' ? 'right' : ''}">${esc(column.label)}</th>`).join('');
  const rows = report.rows
    .map(
      (row) =>
        `<tr>${report.columns
          .map((column) => {
            const value = row[column.key];
            const text = column.money
              ? formatCurrency(Number(value ?? 0))
              : column.date
                ? formatDate(value ? String(value) : null)
                : String(value ?? '—');
            return `<td class="${column.align === 'right' ? 'right' : ''}">${esc(text)}</td>`;
          })
          .join('')}</tr>`
    )
    .join('');
  const totals = Object.keys(report.totals).length
    ? `<table class="totals">${report.columns
        .filter((column) => column.money)
        .map((column) => `<tr class="grand"><td>Total ${esc(column.label)}</td><td class="right">${esc(formatCurrency(report.totals[column.key] ?? 0))}</td></tr>`)
        .join('')}</table>`
    : '';

  return `<!doctype html><html><head><meta charset="utf-8"/><style>${baseStyles}
    body { padding: 24px; font-size: 10px; }
    @page { size: A4 landscape; margin: 10mm; }
  </style></head><body>
    <div class="top">
      <div>
        <div class="firm-name">${esc(firm?.name ?? 'RentUp')}</div>
        <div class="muted">${esc(report.from)} to ${esc(report.to)}</div>
      </div>
      <div class="doc-title"><h1 style="font-size:20px">${esc(report.title)}</h1><div class="muted small">${esc(report.description)}</div></div>
    </div>
    <table><thead><tr>${header}</tr></thead><tbody>${rows || `<tr><td colspan="${report.columns.length}" class="muted">No records found for this period.</td></tr>`}</tbody></table>
    ${totals}
    <div class="footer"><div>${esc(report.rows.length)} record(s)</div><div>Generated ${esc(formatDateTime(new Date()))}</div></div>
  </body></html>`;
}

export async function shareReportPdf(report: ReportResult): Promise<void> {
  const firm = await getFirm();
  const html = buildReportHtml(report, firm);
  const filename = `rentup-${report.type}-${report.from}-to-${report.to}.pdf`;
  await sharePdfFromHtml(html, filename, 'Share report');
}