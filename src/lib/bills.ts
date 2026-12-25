/**
 * Normalizes Pakistani phone numbers (e.g. 0300-1234567 -> 923001234567) for wa.me links.
 * Returns empty string if input has fewer than 8 digits.
 */
export function normalizePakistanPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 8) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppUrl(phoneRaw: string, message: string): string {
  const normalized = normalizePakistanPhone(phoneRaw);
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildSmsUrl(phoneRaw: string, message: string): string {
  const digits = phoneRaw.replace(/[^\d+]/g, '');
  const encoded = encodeURIComponent(message);
  return digits ? `sms:${digits}?body=${encoded}` : `sms:?body=${encoded}`;
}

export function buildMailtoUrl(emailRaw: string, subject: string, body: string): string {
  const email = emailRaw.trim();
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function formatSaleMessageText(input: {
  shopName: string;
  shopCity?: string;
  shopPhone?: string;
  invoiceNumber: string;
  saleDate: string;
  customerName?: string;
  paymentLabel: string;
  items: Array<{ productName: string; quantity: number; unitPrice: number; lineTotal: number }>;
  subtotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  changeGiven: number;
  thankYou: string;
}): string {
  const lines: string[] = [
    `*${input.shopName}*`,
    input.shopCity || '',
    input.shopPhone ? `Tel: ${input.shopPhone}` : '',
    '----------------------------',
    `Invoice #: ${input.invoiceNumber}`,
    `Date: ${input.saleDate}`,
    input.customerName ? `Customer: ${input.customerName}` : '',
    `Payment: ${input.paymentLabel}`,
    '----------------------------',
    ...input.items.map(
      (it) =>
        `${it.productName}\n  ${it.quantity} x Rs. ${it.unitPrice.toLocaleString('en-PK')} = Rs. ${it.lineTotal.toLocaleString('en-PK')}`
    ),
    '----------------------------',
    `Subtotal: Rs. ${input.subtotal.toLocaleString('en-PK')}`,
    input.discountAmount > 0 ? `Discount: -Rs. ${input.discountAmount.toLocaleString('en-PK')}` : '',
    input.taxAmount > 0 ? `Tax (${input.taxRate}%): Rs. ${input.taxAmount.toLocaleString('en-PK')}` : '',
    `*TOTAL: Rs. ${input.totalAmount.toLocaleString('en-PK')}*`,
    `Paid: Rs. ${input.amountPaid.toLocaleString('en-PK')}`,
    input.changeGiven > 0 ? `Change: Rs. ${input.changeGiven.toLocaleString('en-PK')}` : '',
    `\n${input.thankYou}`,
  ].filter(Boolean);
  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
