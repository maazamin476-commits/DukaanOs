import { useMemo, useState } from 'react';
import { AlertCircle, FileText, Loader2, Printer, Search } from 'lucide-react';
import { listSaleItems, voidSale } from '../lib/db';
import { parseFriendlyError } from '../lib/firebase';
import { exportToCsv, formatPKR } from '../lib/format';
import { getTranslations } from '../lib/i18n';
import { PLANS, type Language } from '../lib/plans';
import type { Sale, SaleItem, Shop } from '../types/dukaan';
import { InvoiceModal } from './InvoiceModal';

interface SalesViewProps {
  shop: Shop;
  uid: string;
  lang: Language;
  sales: Sale[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onGoUpgrade: () => void;
}

export function SalesView({ shop, uid, lang, sales, loading, onRefresh, onGoUpgrade }: SalesViewProps) {
  const t = getTranslations(lang);
  const plan = PLANS[shop.plan];

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'voided'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<{ sale: Sale; items: SaleItem[] } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (q) {
        return (
          s.invoiceNumber.toLowerCase().includes(q) ||
          (s.customerName || '').toLowerCase().includes(q) ||
          s.topItemName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sales, search, statusFilter]);

  const handleOpenReceipt = async (sale: Sale) => {
    setError('');
    setBusyId(sale.id);
    try {
      const items = await listSaleItems(shop.id, uid, sale.id);
      setReceipt({ sale, items });
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleVoid = async (sale: Sale) => {
    setError('');
    setBusyId(sale.id);
    try {
      await voidSale(shop.id, sale.id);
      await onRefresh();
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = () => {
    exportToCsv(
      `${shop.name.replace(/\s+/g, '_')}_sales.csv`,
      filtered.map((s) => ({
        Invoice: s.invoiceNumber,
        Date: s.saleDate,
        Customer: s.customerName || 'Walk-in',
        Payment: s.paymentMethod,
        Subtotal_PKR: s.subtotal,
        Discount_PKR: s.discountAmount,
        Tax_PKR: s.taxAmount,
        Total_PKR: s.totalAmount,
        Profit_PKR: s.grossProfit,
        Status: s.status,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-[#0f1d36]">{t.sales.title}</h2>
        {plan.exportReports && filtered.length > 0 && (
          <button
            type="button"
            onClick={handleExport}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            {t.common.exportCsv}
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`${t.common.search}...`}
            className="w-full ps-9 pe-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['all', 'completed', 'voided'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-[#0f1d36] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'all' ? t.common.all : st === 'completed' ? t.sales.completed : t.sales.voided}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <FileText className="w-9 h-9 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-[#0f1d36] mb-1">{t.sales.emptyTitle}</h3>
            <p className="text-xs text-slate-500">{t.sales.emptyDesc}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 px-4 font-medium text-start">{t.pos.invoiceNumber}</th>
                  <th className="py-3 px-3 font-medium text-start">{t.common.date}</th>
                  <th className="py-3 px-3 font-medium text-start">{t.sales.customer}</th>
                  <th className="py-3 px-3 font-medium text-start">{t.pos.paymentMethod}</th>
                  <th className="py-3 px-3 font-medium text-end">{t.common.total}</th>
                  <th className="py-3 px-3 font-medium text-end">{t.common.profit}</th>
                  <th className="py-3 px-3 font-medium text-start">{t.common.status}</th>
                  <th className="py-3 px-4 font-medium text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0f1d36] whitespace-nowrap">
                      {s.invoiceNumber}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {s.saleDate}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {s.customerName || t.sales.walkIn}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {t.payments[s.paymentMethod]}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums font-semibold text-end text-[#0f1d36] whitespace-nowrap font-num">
                      {formatPKR(s.totalAmount)}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums text-end text-emerald-700 whitespace-nowrap font-num">
                      {formatPKR(s.grossProfit)}
                    </td>
                    <td className="py-3 px-3 text-xs whitespace-nowrap">
                      <span
                        className={
                          s.status === 'voided'
                            ? 'text-red-700 font-medium'
                            : 'text-emerald-700 font-medium'
                        }
                      >
                        {s.status === 'voided' ? t.sales.voided : t.sales.completed}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={() => handleOpenReceipt(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                        >
                          {busyId === s.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Printer className="w-3 h-3" />
                          )}
                          {t.sales.viewInvoice}
                        </button>
                        {s.status === 'completed' && (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => handleVoid(s)}
                            className="px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            {t.sales.voidSale}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {receipt && (
        <InvoiceModal
          shop={shop}
          sale={receipt.sale}
          items={receipt.items}
          lang={lang}
          onClose={() => setReceipt(null)}
          onGoUpgrade={onGoUpgrade}
        />
      )}
    </div>
  );
}
