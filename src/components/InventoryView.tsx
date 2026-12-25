import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Edit2, Loader2, Package, Plus, Search, Trash2, X } from 'lucide-react';
import { createProduct, deleteProduct, restockProduct, updateProduct } from '../lib/db';
import { parseFriendlyError } from '../lib/firebase';
import { formatPKR } from '../lib/format';
import { getTranslations } from '../lib/i18n';
import { PLANS, type Language, type ProductUnit } from '../lib/plans';
import type { Product, Shop } from '../types/dukaan';

const UNITS: ProductUnit[] = ['pcs', 'kg', 'g', 'pack', 'bottle', 'box', 'liter', 'dozen', 'meter'];

interface InventoryViewProps {
  shop: Shop;
  uid: string;
  lang: Language;
  products: Product[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onGoUpgrade: () => void;
}

export function InventoryView({
  shop,
  uid,
  lang,
  products,
  loading,
  onRefresh,
  onGoUpgrade,
}: InventoryViewProps) {
  const t = getTranslations(lang);
  const plan = PLANS[shop.plan];

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [stockQty, setStockQty] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [unit, setUnit] = useState<ProductUnit>('pcs');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockAmount, setRestockAmount] = useState('10');

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => set.add(p.category));
    return Array.from(set).sort();
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (lowStockOnly && p.stockQty > p.lowStockThreshold) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, search, categoryFilter, lowStockOnly]);

  const openAddModal = () => {
    if (products.length >= plan.maxProducts) {
      setError(t.inventory.limitReached);
      return;
    }
    setEditing(null);
    setName('');
    setSku('');
    setCategory(categories[0] || 'General');
    setPurchasePrice('');
    setSellingPrice('');
    setStockQty('0');
    setLowStockThreshold('5');
    setUnit('pcs');
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setSku(p.sku);
    setCategory(p.category);
    setPurchasePrice(String(p.purchasePrice));
    setSellingPrice(String(p.sellingPrice));
    setStockQty(String(p.stockQty));
    setLowStockThreshold(String(p.lowStockThreshold));
    setUnit(p.unit);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const pPrice = Number(purchasePrice);
    const sPrice = Number(sellingPrice);
    const qty = Math.floor(Number(stockQty));
    const threshold = Math.floor(Number(lowStockThreshold));

    if (!name.trim() || !sku.trim() || !category.trim()) {
      setError('Name, SKU, and category are required.');
      return;
    }
    if (Number.isNaN(pPrice) || pPrice < 0 || Number.isNaN(sPrice) || sPrice < 0) {
      setError('Prices must be valid non-negative numbers.');
      return;
    }
    if (Number.isNaN(qty) || qty < 0 || Number.isNaN(threshold) || threshold < 0) {
      setError('Stock quantities must be non-negative whole numbers.');
      return;
    }

    setBusy(true);
    try {
      const payload = {
        name,
        sku,
        category,
        purchasePrice: pPrice,
        sellingPrice: sPrice,
        stockQty: qty,
        lowStockThreshold: threshold,
        unit,
      };
      if (editing) {
        await updateProduct(shop.id, editing.id, payload);
      } else {
        await createProduct(shop.id, uid, payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (p: Product) => {
    setError('');
    setBusy(true);
    try {
      await deleteProduct(shop.id, p.id);
      await onRefresh();
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleQuickRestock = async (e: FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    const addQty = Math.floor(Number(restockAmount));
    if (Number.isNaN(addQty) || addQty <= 0) return;
    setBusy(true);
    try {
      await restockProduct(shop.id, restockTarget.id, restockTarget.stockQty + addQty);
      setRestockTarget(null);
      await onRefresh();
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#0f1d36]">{t.inventory.title}</h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono">
            {products.length} / {plan.maxProducts} · {plan.name}
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {t.inventory.addProduct}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          {error === t.inventory.limitReached && (
            <button
              type="button"
              onClick={onGoUpgrade}
              className="font-semibold underline whitespace-nowrap cursor-pointer"
            >
              {t.common.upgradePlan}
            </button>
          )}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.pos.searchProducts}
            className="w-full ps-9 pe-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800"
        >
          <option value="all">{t.common.all}</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setLowStockOnly((v) => !v)}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
            lowStockOnly
              ? 'bg-amber-50 border-amber-300 text-amber-800'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          {t.inventory.lowStockOnly}
        </button>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <Package className="w-9 h-9 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-[#0f1d36] mb-1">
              {products.length === 0 ? t.inventory.emptyTitle : t.common.empty}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-5">
              {products.length === 0 ? t.inventory.emptyDesc : ''}
            </p>
            {products.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {t.inventory.addProduct}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 px-4 font-medium text-start">{t.inventory.productName}</th>
                  <th className="py-3 px-3 font-medium text-start">{t.inventory.sku}</th>
                  <th className="py-3 px-3 font-medium text-start">{t.inventory.category}</th>
                  <th className="py-3 px-3 font-medium text-end">{t.inventory.purchasePrice}</th>
                  <th className="py-3 px-3 font-medium text-end">{t.inventory.sellingPrice}</th>
                  <th className="py-3 px-3 font-medium text-end">{t.inventory.margin}</th>
                  <th className="py-3 px-3 font-medium text-end">{t.inventory.stockQty}</th>
                  <th className="py-3 px-4 font-medium text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const margin = p.sellingPrice - p.purchasePrice;
                  const isLow = p.stockQty <= p.lowStockThreshold;
                  const isOut = p.stockQty === 0;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#0f1d36]">{p.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {isOut ? (
                            <span className="text-red-700 font-medium">{t.common.outOfStock}</span>
                          ) : isLow ? (
                            <span className="text-amber-700 font-medium">{t.common.lowStock}</span>
                          ) : (
                            t.common.inStock
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {p.sku}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {p.category}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-xs text-end text-slate-600 whitespace-nowrap font-num">
                        {formatPKR(p.purchasePrice)}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-xs text-end font-semibold text-[#0f1d36] whitespace-nowrap font-num">
                        {formatPKR(p.sellingPrice)}
                      </td>
                      <td
                        className={`py-3 px-3 font-mono tabular-nums text-xs text-end whitespace-nowrap font-num ${
                          margin >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatPKR(margin)}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-xs text-end whitespace-nowrap">
                        <span
                          className={
                            isOut
                              ? 'text-red-700 font-semibold'
                              : isLow
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-800'
                          }
                        >
                          {p.stockQty} {t.units[p.unit]}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setRestockTarget(p);
                              setRestockAmount('10');
                            }}
                            className="px-2 py-1 text-[11px] font-medium border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            {t.inventory.restock}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            aria-label={t.common.edit}
                            className="p-1.5 text-slate-500 hover:text-[#0f1d36] rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            aria-label={t.common.delete}
                            className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-semibold text-[#0f1d36]">
                {editing ? t.inventory.editProduct : t.inventory.addProduct}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.inventory.productName}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.inventory.sku}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.inventory.category}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.inventory.purchasePrice}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.inventory.sellingPrice}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.inventory.stockQty}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="1"
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.inventory.lowStockThreshold}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="1"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.inventory.unit}
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as ProductUnit)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {t.units[u]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] cursor-pointer disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Restock Modal */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickRestock}
            className="bg-white rounded-xl border border-slate-200 w-full max-w-sm p-6 space-y-4"
          >
            <h3 className="text-sm font-semibold text-[#0f1d36]">{t.inventory.restock}</h3>
            <p className="text-xs text-slate-600">
              {restockTarget.name} · {restockTarget.stockQty} {t.units[restockTarget.unit]}
            </p>
            <input
              type="number"
              min={1}
              step="1"
              required
              value={restockAmount}
              onChange={(e) => setRestockAmount(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
            />
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] cursor-pointer disabled:opacity-60"
              >
                {t.common.confirm}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
