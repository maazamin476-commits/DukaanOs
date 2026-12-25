import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Lock,
  Mail,
  MessageCircle,
  MessageSquare,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import {
  buildMailtoUrl,
  buildSmsUrl,
  buildWhatsAppUrl,
  downloadTextFile,
  formatSaleMessageText,
} from '../lib/bills';
import { formatPKR } from '../lib/format';
import { getTranslations } from '../lib/i18n';
import { PLANS, type Language } from '../lib/plans';
import type { Sale, SaleItem, Shop } from '../types/dukaan';

interface InvoiceModalProps {
  shop: Shop;
  sale: Sale;
  items: SaleItem[];
  lang: Language;
  onClose: () => void;
  onGoUpgrade?: () => void;
}

export function InvoiceModal({
  shop,
  sale,
  items,
  lang,
  onClose,
  onGoUpgrade,
}: InvoiceModalProps) {
  const t = getTranslations(lang);
  const plan = PLANS[shop.plan];
  const canSend = plan.canSendBills;

  const [sendPhone, setSendPhone] = useState(sale.customerPhone || '');
  const [sendEmail, setSendEmail] = useState('');
  const [copied, setCopied] = useState(false);

  const shareText = useMemo(
    () =>
      formatSaleMessageText({
        shopName: shop.name,
        shopCity: shop.city,
        shopPhone: shop.phone,
        invoiceNumber: sale.invoiceNumber,
        saleDate: sale.saleDate,
        customerName: sale.customerName,
        paymentLabel: t.payments[sale.paymentMethod],
        items: items.map((it) => ({
          productName: it.productName,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          lineTotal: it.lineTotal,
        })),
        subtotal: sale.subtotal,
        discountAmount: sale.discountAmount,
        taxRate: sale.taxRate,
        taxAmount: sale.taxAmount,
        totalAmount: sale.totalAmount,
        amountPaid: sale.amountPaid,
        changeGiven: sale.changeGiven,
        thankYou: t.pos.thankYou,
      }),
    [shop, sale, items, t]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored inside restricted iframes
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${shop.name} — ${sale.invoiceNumber}`,
          text: shareText,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    await handleCopy();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-lg overflow-hidden my-6 print-invoice">
        {/* Modal Actions (hidden on print) */}
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <span className="text-xs font-semibold text-[#0f1d36]">{t.pos.invoiceTitle}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {t.common.print}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.close}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-200/70 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-6 text-slate-900" dir="ltr">
          <div className="text-center border-b border-dashed border-slate-300 pb-4 mb-4">
            <h2 className="text-lg font-bold text-[#0f1d36]">{shop.name}</h2>
            <p className="text-xs text-slate-600">
              {shop.address ? `${shop.address}, ` : ''}
              {shop.city}
            </p>
            {shop.phone && <p className="text-xs text-slate-500 font-mono mt-0.5">{shop.phone}</p>}
            {shop.isDemo && (
              <p className="text-[11px] font-medium text-amber-700 mt-1">DEMO INVOICE · SAMPLE DATA</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs mb-4">
            <div>
              <span className="text-slate-500 block">Invoice #</span>
              <span className="font-mono font-semibold text-[#0f1d36]">{sale.invoiceNumber}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block">Date</span>
              <span className="font-mono text-slate-800">{sale.saleDate}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Payment</span>
              <span className="text-slate-800">{t.payments[sale.paymentMethod]}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block">Customer</span>
              <span className="text-slate-800">{sale.customerName || t.sales.walkIn}</span>
            </div>
          </div>

          <table className="w-full text-xs border-t border-b border-slate-200 my-4">
            <thead>
              <tr className="text-slate-500 border-b border-slate-200">
                <th className="py-2 text-left font-medium">Item</th>
                <th className="py-2 text-right font-medium">Qty</th>
                <th className="py-2 text-right font-medium">Rate</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-2">
                    <div className="font-medium text-slate-900">{item.productName}</div>
                    <div className="text-[10px] text-slate-500 font-mono">{item.sku}</div>
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums">{item.quantity}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{formatPKR(item.unitPrice)}</td>
                  <td className="py-2 text-right font-mono tabular-nums font-medium">
                    {formatPKR(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatPKR(sale.subtotal)}</span>
            </div>
            {sale.discountAmount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Discount</span>
                <span className="font-mono tabular-nums">-{formatPKR(sale.discountAmount)}</span>
              </div>
            )}
            {sale.taxAmount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Tax ({sale.taxRate}%)</span>
                <span className="font-mono tabular-nums">{formatPKR(sale.taxAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold text-[#0f1d36] border-t border-slate-300 pt-2 mt-2">
              <span>Total (PKR)</span>
              <span className="font-mono tabular-nums">{formatPKR(sale.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-600 pt-1">
              <span>Amount Received</span>
              <span className="font-mono tabular-nums">{formatPKR(sale.amountPaid)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Change Returned</span>
              <span className="font-mono tabular-nums">{formatPKR(sale.changeGiven)}</span>
            </div>
          </div>

          {sale.status === 'voided' && (
            <div className="mt-4 py-1.5 text-center border border-red-300 text-red-700 text-xs font-semibold rounded">
              VOIDED INVOICE
            </div>
          )}

          <p className="mt-6 pt-4 border-t border-dashed border-slate-300 text-center text-xs text-slate-500">
            {t.pos.thankYou}
          </p>
        </div>

        {/* Send Bill to Customer Panel (Paid Feature) */}
        <div className="no-print border-t border-slate-200 bg-slate-50 px-5 py-4 space-y-3">
          {canSend ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0f1d36]">
                  {lang === 'ur' ? 'گاہک کو بل بھیجیں' : 'Send Bill to Customer'}
                </p>
                <span className="text-[11px] text-slate-500">
                  {lang === 'ur' ? plan.nameUr : plan.name}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={sendPhone}
                  onChange={(e) => setSendPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="email"
                  value={sendEmail}
                  onChange={(e) => setSendEmail(e.target.value)}
                  placeholder="customer@email.com"
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={buildWhatsAppUrl(sendPhone, shareText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 text-white text-xs font-medium rounded-lg hover:bg-emerald-800 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
                <a
                  href={buildSmsUrl(sendPhone, shareText)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  SMS
                </a>
                <a
                  href={buildMailtoUrl(
                    sendEmail,
                    `${shop.name} — ${sale.invoiceNumber}`,
                    shareText
                  )}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? (lang === 'ur' ? 'کاپی ہو گیا' : 'Copied') : lang === 'ur' ? 'کاپی' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {lang === 'ur' ? 'شیئر' : 'Share'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(`${sale.invoiceNumber}.txt`, shareText)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  .TXT
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'ur'
                    ? 'واٹس ایپ، ایس ایم ایس اور ای میل کے ذریعے گاہکوں کو بل بھیجنے کے لیے اسٹارٹر، بزنس یا پرو پلان منتخب کریں۔'
                    : 'Sending bills to customers via WhatsApp, SMS, Email, and downloadable receipts is available on Starter, Business, and Pro plans.'}
                </p>
              </div>
              {onGoUpgrade && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoUpgrade();
                  }}
                  className="px-3.5 py-2 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {t.common.upgradePlan}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
