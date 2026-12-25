import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
  Printer,
  Share2,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  buildMailtoUrl,
  buildSmsUrl,
  buildWhatsAppUrl,
  downloadTextFile,
} from '../lib/bills';
import { formatPKR, getTodayPKT, roundMoney } from '../lib/format';
import { getTranslations } from '../lib/i18n';
import { PLANS, type Language } from '../lib/plans';
import type { Product, Shop } from '../types/dukaan';

interface BillLine {
  id: string;
  name: string;
  quantity: string;
  unitPrice: string;
}

interface PreparedBill {
  billNumber: string;
  billDate: string;
  subtotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  items: Array<{ name: string; quantity: number; unitPrice: number; lineTotal: number }>;
  messageText: string;
}

interface BillMakerPanelProps {
  shop: Shop;
  lang: Language;
  products: Product[];
  onGoUpgrade: () => void;
}

export function BillMakerPanel({ shop, lang, products, onGoUpgrade }: BillMakerPanelProps) {
  const t = getTranslations(lang);
  const plan = PLANS[shop.plan];

  const [billType, setBillType] = useState<'invoice' | 'quotation'>('invoice');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash / JazzCash / Easypaisa');
  const [discountInput, setDiscountInput] = useState('0');
  const [taxRateInput, setTaxRateInput] = useState(String(shop.taxRate ?? 0));
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<BillLine[]>([
    { id: 'ln_1', name: '', quantity: '1', unitPrice: '' },
  ]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [prepared, setPrepared] = useState<PreparedBill | null>(null);
  const [copied, setCopied] = useState(false);

  const previewTotals = useMemo(() => {
    const subtotal = roundMoney(
      lines.reduce(
        (acc, ln) => acc + (Number(ln.quantity) || 0) * (Number(ln.unitPrice) || 0),
        0
      )
    );
    const discount = Math.max(0, Math.min(subtotal, roundMoney(Number(discountInput) || 0)));
    const taxRate = Math.max(0, Math.min(30, Number(taxRateInput) || 0));
    const taxable = roundMoney(subtotal - discount);
    const taxAmount = roundMoney((taxable * taxRate) / 100);
    return { subtotal, discount, taxRate, taxAmount, total: roundMoney(taxable + taxAmount) };
  }, [lines, discountInput, taxRateInput]);

  if (!plan.canMakeCustomBills) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-2xl mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#0f1d36]/5 text-[#0f1d36] flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <h3 className="text-lg font-semibold text-[#0f1d36]">
          {lang === 'ur'
            ? 'بل میکر اور گاہک کو بھیجنے کی سہولت پیڈ پلان میں ہے'
            : 'Custom Bill Maker & Customer Sending'}
        </h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          {lang === 'ur'
            ? 'اپنے گاہکوں کے لیے کسٹم بل اور کوٹیشنز بنائیں اور واٹس ایپ، ایس ایم ایس یا ای میل سے فوراً بھیجیں۔ یہ سہولت اسٹارٹر، بزنس اور پرو پلان میں دستیاب ہے۔'
            : 'Create branded bills and quotations with custom items or inventory products, then send them straight to your customers via WhatsApp, SMS, Email, or printable receipt. Available on Starter, Business, and Pro plans.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
          <span>WhatsApp</span>
          <span aria-hidden="true">·</span>
          <span>SMS</span>
          <span aria-hidden="true">·</span>
          <span>Email</span>
          <span aria-hidden="true">·</span>
          <span>Print / Download</span>
        </div>
        <button
          type="button"
          onClick={onGoUpgrade}
          className="px-5 py-2.5 bg-[#0f1d36] text-white text-xs font-semibold rounded-lg hover:bg-[#172a4d] transition-colors cursor-pointer"
        >
          {t.common.upgradePlan}
        </button>
      </div>
    );
  }

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      { id: `ln_${Date.now()}_${prev.length}`, name: '', quantity: '1', unitPrice: '' },
    ]);
  };

  const addFromInventory = (productId: string) => {
    const p = products.find((item) => item.id === productId);
    if (!p) return;
    setLines((prev) => {
      const cleaned = prev.filter((l) => l.name.trim() !== '' || l.unitPrice !== '');
      return [
        ...cleaned,
        {
          id: `ln_${p.id}_${Date.now()}`,
          name: p.name,
          quantity: '1',
          unitPrice: String(p.sellingPrice),
        },
      ];
    });
  };

  const updateLine = (id: string, field: keyof BillLine, value: string) => {
    setLines((prev) => prev.map((ln) => (ln.id === id ? { ...ln, [field]: value } : ln)));
  };

  const removeLine = (id: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((ln) => ln.id !== id) : prev));
  };

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const validItems = lines
      .filter((ln) => ln.name.trim().length > 0)
      .map((ln) => ({
        name: ln.name.trim(),
        quantity: Number(ln.quantity) || 0,
        unitPrice: Number(ln.unitPrice) || 0,
      }));

    if (validItems.length === 0 || validItems.some((it) => it.quantity <= 0 || it.unitPrice < 0)) {
      setError(
        lang === 'ur'
          ? 'براہ کرم کم از کم ایک درست آئٹم اور قیمت درج کریں۔'
          : 'Please add at least one valid item with positive quantity and non-negative price.'
      );
      return;
    }

    setBusy(true);
    try {
      const result = await apiRequest<PreparedBill>('/api/bills/prepare', {
        plan: shop.plan,
        shopName: shop.name,
        shopCity: shop.city,
        shopPhone: shop.phone || undefined,
        billType,
        billDate: getTodayPKT(),
        dueDate: dueDate || undefined,
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        customerEmail: customerEmail.trim() || undefined,
        paymentMethod: paymentMethod.trim() || undefined,
        notes: notes.trim() || undefined,
        discountAmount: Number(discountInput) || 0,
        taxRate: Number(taxRateInput) || 0,
        items: validItems,
      });
      setPrepared(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!prepared) return;
    try {
      await navigator.clipboard.writeText(prepared.messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard restricted
    }
  };

  const handleNativeShare = async () => {
    if (!prepared) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${shop.name} — ${prepared.billNumber}`,
          text: prepared.messageText,
        });
        return;
      } catch {
        // Cancelled or unavailable
      }
    }
    await handleCopy();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Builder Form */}
      <form
        onSubmit={handleGenerate}
        className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5 no-print"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-base font-semibold text-[#0f1d36]">
              {lang === 'ur' ? 'کسٹم بل اور کوٹیشن میکر' : 'Custom Bill & Quotation Maker'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'ur'
                ? 'اسٹاک کاٹے بغیر گاہک کو بل یا ریٹ لسٹ بھیجیں'
                : 'Generate server-verified PKR bills to send directly to customers'}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setBillType('invoice')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                billType === 'invoice' ? 'bg-white text-[#0f1d36] shadow-xs' : 'text-slate-600'
              }`}
            >
              {lang === 'ur' ? 'بل' : 'Bill / Invoice'}
            </button>
            <button
              type="button"
              onClick={() => setBillType('quotation')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                billType === 'quotation' ? 'bg-white text-[#0f1d36] shadow-xs' : 'text-slate-600'
              }`}
            >
              {lang === 'ur' ? 'کوٹیشن' : 'Quotation'}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Customer Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.pos.customerName}
            </label>
            <input
              type="text"
              maxLength={100}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Muhammad Ali"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {lang === 'ur' ? 'واٹس ایپ / فون نمبر' : 'WhatsApp / Phone'}
            </label>
            <input
              type="text"
              maxLength={30}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="0300-1234567"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {lang === 'ur' ? 'گاہک کا ای میل (اختیاری)' : 'Customer Email (optional)'}
            </label>
            <input
              type="email"
              maxLength={150}
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="customer@email.com"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {lang === 'ur' ? 'آخری تاریخ (اختیاری)' : 'Due Date (optional)'}
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
            />
          </div>
        </div>

        {/* Add Item from Inventory */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#0f1d36]">
              {lang === 'ur' ? 'بل کی اشیاء' : 'Line Items'}
            </span>
            <div className="flex items-center gap-2">
              {products.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      addFromInventory(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg max-w-48"
                >
                  <option value="">
                    {lang === 'ur' ? '+ انوینٹری سے شامل کریں' : '+ Quick add from stock'}
                  </option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatPKR(p.sellingPrice)})
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={addLine}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'ur' ? 'نئی لائن' : 'Add row'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {lines.map((ln) => (
              <div key={ln.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  maxLength={120}
                  value={ln.name}
                  onChange={(e) => updateLine(ln.id, 'name', e.target.value)}
                  placeholder={lang === 'ur' ? 'آئٹم کا نام' : 'Item description'}
                  className="col-span-6 sm:col-span-6 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={0.01}
                  step="any"
                  value={ln.quantity}
                  onChange={(e) => updateLine(ln.id, 'quantity', e.target.value)}
                  placeholder="Qty"
                  className="col-span-2 px-2 py-2 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={ln.unitPrice}
                  onChange={(e) => updateLine(ln.id, 'unitPrice', e.target.value)}
                  placeholder="PKR"
                  className="col-span-3 px-2 py-2 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => removeLine(ln.id)}
                  aria-label="Remove item"
                  className="col-span-1 flex items-center justify-center p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Discount / Tax / Payment / Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.common.discount} (PKR)
            </label>
            <input
              type="number"
              min={0}
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.common.tax} (%)
            </label>
            <input
              type="number"
              min={0}
              max={30}
              step="0.5"
              value={taxRateInput}
              onChange={(e) => setTaxRateInput(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.pos.paymentMethod}
            </label>
            <input
              type="text"
              maxLength={40}
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            {lang === 'ur' ? 'کسٹم نوٹ / ادائیگی کی شرائط' : 'Bill Note / Payment Terms'}
          </label>
          <input
            type="text"
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              plan.customBillBranding
                ? 'JazzCash: 0300-XXXXXXX · Goods once sold are exchangeable within 7 days.'
                : 'Thank you for shopping with us!'
            }
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <div className="text-xs text-slate-600">
            {t.common.total}:{' '}
            <strong className="text-base text-[#0f1d36] font-mono tabular-nums font-num">
              {formatPKR(previewTotals.total)}
            </strong>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0f1d36] text-white text-xs font-semibold rounded-lg hover:bg-[#172a4d] cursor-pointer disabled:opacity-60"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {lang === 'ur' ? 'بل تیار کریں' : 'Generate Bill'}
          </button>
        </div>
      </form>

      {/* Live Preview & Send Actions */}
      <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden print-invoice">
        {!prepared ? (
          <div className="p-8 text-center text-xs text-slate-500 min-h-72 flex flex-col items-center justify-center">
            <Printer className="w-8 h-8 text-slate-300 mb-3" />
            <p className="max-w-xs leading-relaxed">
              {lang === 'ur'
                ? 'بائیں طرف سے تفصیلات درج کر کے "بل تیار کریں" پر کلک کریں، پھر واٹس ایپ، ایس ایم ایس یا ای میل سے بھیجیں۔'
                : 'Fill in the bill items and click Generate Bill to preview, print, download, or send directly to your customer.'}
            </p>
          </div>
        ) : (
          <>
            <div className="p-6 text-slate-900" dir="ltr">
              <div className="text-center border-b border-dashed border-slate-300 pb-3 mb-4">
                <h4 className="text-base font-bold text-[#0f1d36]">{shop.name}</h4>
                <p className="text-xs text-slate-600">{shop.city}</p>
                {shop.phone && <p className="text-[11px] font-mono text-slate-500">{shop.phone}</p>}
                <p className="text-[11px] font-semibold text-slate-700 mt-2">
                  {billType === 'quotation' ? 'ESTIMATE / QUOTATION' : 'CUSTOMER BILL'}
                </p>
              </div>
              <div className="flex justify-between text-xs mb-3">
                <span className="font-mono font-semibold text-[#0f1d36]">{prepared.billNumber}</span>
                <span className="font-mono text-slate-600">{prepared.billDate}</span>
              </div>
              {customerName && (
                <p className="text-xs text-slate-700 mb-3">
                  Customer: <strong>{customerName}</strong>
                  {dueDate ? ` · Due: ${dueDate}` : ''}
                </p>
              )}
              <table className="w-full text-xs border-t border-b border-slate-200 my-3">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-200">
                    <th className="py-1.5 text-left font-medium">Item</th>
                    <th className="py-1.5 text-right font-medium">Qty</th>
                    <th className="py-1.5 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {prepared.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 pr-2">
                        <div className="font-medium text-slate-900">{it.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          @ {formatPKR(it.unitPrice)}
                        </div>
                      </td>
                      <td className="py-1.5 text-right font-mono tabular-nums">{it.quantity}</td>
                      <td className="py-1.5 text-right font-mono tabular-nums font-medium">
                        {formatPKR(it.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatPKR(prepared.subtotal)}</span>
                </div>
                {prepared.discountAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums">-{formatPKR(prepared.discountAmount)}</span>
                  </div>
                )}
                {prepared.taxAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax ({prepared.taxRate}%)</span>
                    <span className="font-mono tabular-nums">{formatPKR(prepared.taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-[#0f1d36] border-t border-slate-300 pt-2 mt-2">
                  <span>Total (PKR)</span>
                  <span className="font-mono tabular-nums">{formatPKR(prepared.totalAmount)}</span>
                </div>
              </div>
              {notes && (
                <p className="mt-4 pt-3 border-t border-dashed border-slate-300 text-[11px] text-slate-600">
                  {notes}
                </p>
              )}
            </div>

            {/* Customer Send Controls */}
            <div className="no-print border-t border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#0f1d36]">
                {lang === 'ur' ? 'گاہک کو بل بھیجیں' : 'Send to Customer'}
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildWhatsAppUrl(customerPhone, prepared.messageText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 text-white text-xs font-medium rounded-lg hover:bg-emerald-800 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
                <a
                  href={buildSmsUrl(customerPhone, prepared.messageText)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  SMS
                </a>
                <a
                  href={buildMailtoUrl(
                    customerEmail,
                    `${shop.name} — ${prepared.billNumber}`,
                    prepared.messageText
                  )}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(`${prepared.billNumber}.txt`, prepared.messageText)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  .TXT
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
