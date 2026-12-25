import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { commitValidatedSale } from '../lib/db';
import { parseFriendlyError } from '../lib/firebase';
import { formatPKR, getCurrentMonthPKT, roundMoney } from '../lib/format';
import { getTranslations } from '../lib/i18n';
import { PLANS, type Language, type PaymentMethod } from '../lib/plans';
import type { CartItem, Product, Sale, SaleItem, Shop, ValidatedSalePayload } from '../types/dukaan';
import { InvoiceModal } from './InvoiceModal';
import { BillMakerPanel } from './BillMakerPanel';

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'jazzcash', 'easypaisa', 'bank_transfer', 'card'];

interface PosViewProps {
  shop: Shop;
  uid: string;
  lang: Language;
  products: Product[];
  sales: Sale[];
  onRefresh: () => Promise<void>;
  onGoUpgrade: () => void;
}

export function PosView({
  shop,
  uid,
  lang,
  products,
  sales,
  onRefresh,
  onGoUpgrade,
}: PosViewProps) {
  const t = getTranslations(lang);
  const plan = PLANS[shop.plan];
  const thisMonth = getCurrentMonthPKT();
  const monthlySalesCount = sales.filter((s) => s.saleMonth === thisMonth).length;

  const [mode, setMode] = useState<'pos' | 'bill'>('pos');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountInput, setDiscountInput] = useState('0');
  const [taxRateInput, setTaxRateInput] = useState(String(shop.taxRate ?? 0));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [completedReceipt, setCompletedReceipt] = useState<{ sale: Sale; items: SaleItem[] } | null>(
    null
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search]);

  const totals = useMemo(() => {
    const subtotal = roundMoney(
      cart.reduce((acc, item) => acc + item.product.sellingPrice * item.quantity, 0)
    );
    const discount = Math.max(0, Math.min(subtotal, roundMoney(Number(discountInput) || 0)));
    const taxRate = Math.max(0, Math.min(30, Number(taxRateInput) || 0));
    const taxable = roundMoney(subtotal - discount);
    const taxAmount = roundMoney((taxable * taxRate) / 100);
    const grandTotal = roundMoney(taxable + taxAmount);
    const paid = amountPaidInput === '' ? grandTotal : roundMoney(Number(amountPaidInput) || 0);
    const change = Math.max(0, roundMoney(paid - grandTotal));
    return { subtotal, discount, taxRate, taxAmount, grandTotal, paid, change };
  }, [cart, discountInput, taxRateInput, amountPaidInput]);

  const addToCart = (product: Product) => {
    setError('');
    if (product.stockQty <= 0) {
      setError(`${product.name}: ${t.common.outOfStock}`);
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.product.id === product.id);
      if (idx === -1) {
        return [...prev, { product, quantity: 1 }];
      }
      const nextQty = prev[idx].quantity + 1;
      if (nextQty > product.stockQty) {
        setError(t.pos.insufficientStock);
        return prev;
      }
      const copy = [...prev];
      copy[idx] = { ...copy[idx], quantity: nextQty };
      return copy;
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setError('');
    setCart((prev) => {
      const target = prev.find((i) => i.product.id === productId);
      if (!target) return prev;
      const nextQty = target.quantity + delta;
      if (nextQty <= 0) {
        return prev.filter((i) => i.product.id !== productId);
      }
      if (nextQty > target.product.stockQty) {
        setError(t.pos.insufficientStock);
        return prev;
      }
      return prev.map((i) => (i.product.id === productId ? { ...i, quantity: nextQty } : i));
    });
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (monthlySalesCount >= plan.maxMonthlySales) {
      setError(`Monthly invoice limit reached (${plan.maxMonthlySales} on ${plan.name} plan).`);
      return;
    }
    setError('');
    setBusy(true);
    try {
      // Step 1: Validate all financial calculations strictly on the Node.js server
      const validated = await apiRequest<ValidatedSalePayload>('/api/sales/validate', {
        items: cart.map((item) => ({
          productId: item.product.id,
          productName: item.product.name,
          sku: item.product.sku,
          quantity: item.quantity,
          unitCost: item.product.purchasePrice,
          unitPrice: item.product.sellingPrice,
        })),
        discountAmount: Number(discountInput) || 0,
        taxRate: Number(taxRateInput) || 0,
        amountPaid: amountPaidInput === '' ? totals.grandTotal : Number(amountPaidInput) || 0,
        paymentMethod,
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
      });

      // Step 2: Atomically commit sale, normalized line items, and inventory stock deductions to Firestore
      const receipt = await commitValidatedSale(shop.id, uid, validated);
      setCompletedReceipt(receipt);
      setCart([]);
      setDiscountInput('0');
      setAmountPaidInput('');
      setCustomerName('');
      setCustomerPhone('');
      await onRefresh();
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Mode Switch: POS Checkout vs Custom Bill Maker & Send */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('pos')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'pos'
                ? 'bg-white text-[#0f1d36] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.pos.title}
          </button>
          <button
            type="button"
            onClick={() => setMode('bill')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'bill'
                ? 'bg-white text-[#0f1d36] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'ur' ? 'بل میکر اور بھیجیں' : 'Bill Maker & Send'}
            {!plan.canMakeCustomBills ? (lang === 'ur' ? ' · پیڈ' : ' · Paid') : ''}
          </button>
        </div>
        <span className="text-xs text-slate-500 font-mono">
          {monthlySalesCount} / {plan.maxMonthlySales} {t.dashboard.invoices}
        </span>
      </div>

      {mode === 'bill' ? (
        <BillMakerPanel shop={shop} lang={lang} products={products} onGoUpgrade={onGoUpgrade} />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Product Picker Grid */}
          <div className="xl:col-span-7 space-y-4">

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.pos.searchProducts}
            className="w-full ps-9 pe-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900"
          />
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
            <p className="text-sm text-slate-600">{t.inventory.emptyTitle}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredProducts.map((p) => {
              const inCart = cart.find((i) => i.product.id === p.id);
              const out = p.stockQty <= 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={out}
                  onClick={() => addToCart(p)}
                  className={`text-start p-4 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between min-h-28 ${
                    out
                      ? 'bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed'
                      : inCart
                      ? 'bg-[#0f1d36]/5 border-[#0f1d36]'
                      : 'bg-white border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium text-[#0f1d36] leading-snug line-clamp-2">
                      {p.name}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono mt-1">
                      {p.sku} · {p.stockQty} {t.units[p.unit]}
                    </p>
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
                    <span className="text-sm font-semibold text-[#0f1d36] font-mono tabular-nums font-num">
                      {formatPKR(p.sellingPrice)}
                    </span>
                    <span className="text-[11px] font-medium text-slate-600">
                      {inCart ? `× ${inCart.quantity}` : out ? t.common.outOfStock : `+ ${t.pos.addToCart}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Cart & Checkout */}
      <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 xl:sticky xl:top-20">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-sm font-semibold text-[#0f1d36] flex items-center gap-2">
            <ShoppingCart className="w-4 h-4" />
            {t.pos.cart}
          </h3>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-xs text-slate-500 hover:text-red-700 cursor-pointer"
            >
              {t.pos.clearCart}
            </button>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {error.includes('limit') && (
              <button type="button" onClick={onGoUpgrade} className="underline font-semibold shrink-0 cursor-pointer">
                {t.common.upgradePlan}
              </button>
            )}
          </div>
        )}

        {cart.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">{t.pos.emptyCart}</div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {cart.map((item) => (
              <div key={item.product.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#0f1d36] truncate">{item.product.name}</p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {formatPKR(item.product.sellingPrice)} × {item.quantity}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center border border-slate-200 rounded-md">
                    <button
                      type="button"
                      onClick={() => updateQty(item.product.id, -1)}
                      className="p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-2 text-xs font-mono tabular-nums font-medium">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.product.id, 1)}
                      className="p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="w-16 text-end text-xs font-mono tabular-nums font-semibold text-[#0f1d36] font-num">
                    {formatPKR(item.product.sellingPrice * item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCart((prev) => prev.filter((i) => i.product.id !== item.product.id))}
                    className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Payment Inputs */}
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {t.pos.customerName}
              </label>
              <input
                type="text"
                maxLength={100}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {t.pos.customerPhone}
              </label>
              <input
                type="text"
                maxLength={30}
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {t.common.discount}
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
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {t.payments[pm]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {t.pos.amountPaid}
            </label>
            <input
              type="number"
              min={0}
              value={amountPaidInput}
              onChange={(e) => setAmountPaidInput(e.target.value)}
              placeholder={String(totals.grandTotal)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
        </div>

        {/* Summary */}
        <div className="space-y-1.5 text-xs border-t border-slate-200 pt-3">
          <div className="flex justify-between text-slate-600">
            <span>{t.common.subtotal}</span>
            <span className="font-mono tabular-nums font-num">{formatPKR(totals.subtotal)}</span>
          </div>
          {totals.discount > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>{t.common.discount}</span>
              <span className="font-mono tabular-nums font-num">-{formatPKR(totals.discount)}</span>
            </div>
          )}
          {totals.taxAmount > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>
                {t.common.tax} ({totals.taxRate}%)
              </span>
              <span className="font-mono tabular-nums font-num">{formatPKR(totals.taxAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-bold text-[#0f1d36] pt-2 border-t border-slate-200">
            <span>{t.common.total}</span>
            <span className="font-mono tabular-nums font-num">{formatPKR(totals.grandTotal)}</span>
          </div>
          <div className="flex justify-between text-emerald-700 font-medium">
            <span>{t.pos.changeDue}</span>
            <span className="font-mono tabular-nums font-num">{formatPKR(totals.change)}</span>
          </div>
        </div>

        <button
          type="button"
          disabled={cart.length === 0 || busy}
          onClick={handleCheckout}
          className="w-full py-2.5 px-4 bg-[#0f1d36] text-white text-sm font-semibold rounded-lg hover:bg-[#172a4d] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {busy ? t.pos.processing : t.pos.completeSale}
        </button>
      </div>

        </div>
      )}

      {completedReceipt && (
        <InvoiceModal
          shop={shop}
          sale={completedReceipt.sale}
          items={completedReceipt.items}
          lang={lang}
          onClose={() => setCompletedReceipt(null)}
          onGoUpgrade={onGoUpgrade}
        />
      )}
    </div>
  );
}
