import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download, Loader2 } from 'lucide-react';
import { listSaleItems } from '../lib/db';
import {
  exportToCsv,
  formatPKR,
  formatShortDate,
  getCurrentMonthPKT,
  getDateDaysAgoPKT,
  getPreviousMonthPKT,
} from '../lib/format';
import { getTranslations } from '../lib/i18n';
import { PLANS, type Language } from '../lib/plans';
import type { Expense, Sale, Shop } from '../types/dukaan';

interface TopProductStat {
  productId: string;
  name: string;
  sku: string;
  qtySold: number;
  revenue: number;
  profit: number;
}

interface ReportsViewProps {
  shop: Shop;
  uid: string;
  lang: Language;
  sales: Sale[];
  expenses: Expense[];
  onGoUpgrade: () => void;
}

export function ReportsView({ shop, uid, lang, sales, expenses, onGoUpgrade }: ReportsViewProps) {
  const t = getTranslations(lang);
  const plan = PLANS[shop.plan];
  const thisMonth = getCurrentMonthPKT();
  const lastMonth = getPreviousMonthPKT(thisMonth);

  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [topProducts, setTopProducts] = useState<TopProductStat[]>([]);
  const [loadingTop, setLoadingTop] = useState(false);

  const activeSales = useMemo(() => sales.filter((s) => s.status === 'completed'), [sales]);

  useEffect(() => {
    let cancelled = false;
    async function loadTop() {
      const targetSales = activeSales.slice(0, 40);
      if (targetSales.length === 0) {
        setTopProducts([]);
        return;
      }
      setLoadingTop(true);
      try {
        const allLists = await Promise.all(
          targetSales.map((s) => listSaleItems(shop.id, uid, s.id).catch(() => []))
        );
        if (cancelled) return;
        const map = new Map<string, TopProductStat>();
        allLists.flat().forEach((it) => {
          const existing = map.get(it.productId) || {
            productId: it.productId,
            name: it.productName,
            sku: it.sku,
            qtySold: 0,
            revenue: 0,
            profit: 0,
          };
          existing.qtySold += it.quantity;
          existing.revenue += it.lineTotal;
          existing.profit += it.lineProfit;
          map.set(it.productId, existing);
        });
        setTopProducts(
          Array.from(map.values())
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 10)
        );
      } finally {
        if (!cancelled) setLoadingTop(false);
      }
    }
    void loadTop();
    return () => {
      cancelled = true;
    };
  }, [shop.id, uid, activeSales]);

  const series = useMemo(() => {
    if (period === 'daily') {
      const rows: Array<{ label: string; revenue: number; profit: number; expenses: number }> = [];
      for (let i = 13; i >= 0; i--) {
        const d = getDateDaysAgoPKT(i);
        const daySales = activeSales.filter((s) => s.saleDate === d);
        const dayExp = expenses.filter((e) => e.expenseDate === d);
        rows.push({
          label: formatShortDate(d),
          revenue: Math.round(daySales.reduce((a, s) => a + s.totalAmount, 0)),
          profit: Math.round(daySales.reduce((a, s) => a + s.grossProfit, 0)),
          expenses: Math.round(dayExp.reduce((a, e) => a + e.amount, 0)),
        });
      }
      return rows;
    }

    if (period === 'weekly') {
      const rows: Array<{ label: string; revenue: number; profit: number; expenses: number }> = [];
      for (let w = 3; w >= 0; w--) {
        const start = getDateDaysAgoPKT((w + 1) * 7 - 1);
        const end = getDateDaysAgoPKT(w * 7);
        const wkSales = activeSales.filter((s) => s.saleDate >= start && s.saleDate <= end);
        const wkExp = expenses.filter((e) => e.expenseDate >= start && e.expenseDate <= end);
        rows.push({
          label: `${formatShortDate(start)}–${formatShortDate(end)}`,
          revenue: Math.round(wkSales.reduce((a, s) => a + s.totalAmount, 0)),
          profit: Math.round(wkSales.reduce((a, s) => a + s.grossProfit, 0)),
          expenses: Math.round(wkExp.reduce((a, e) => a + e.amount, 0)),
        });
      }
      return rows;
    }

    // Monthly (last 6 months)
    const months: string[] = [];
    let cursor = thisMonth;
    for (let i = 0; i < 6; i++) {
      months.unshift(cursor);
      cursor = getPreviousMonthPKT(cursor);
    }
    return months.map((m) => {
      const mSales = activeSales.filter((s) => s.saleMonth === m);
      const mExp = expenses.filter((e) => e.expenseMonth === m);
      return {
        label: m,
        revenue: Math.round(mSales.reduce((a, s) => a + s.totalAmount, 0)),
        profit: Math.round(mSales.reduce((a, s) => a + s.grossProfit, 0)),
        expenses: Math.round(mExp.reduce((a, e) => a + e.amount, 0)),
      };
    });
  }, [period, activeSales, expenses, thisMonth]);

  const monthComparison = useMemo(() => {
    const curSales = activeSales.filter((s) => s.saleMonth === thisMonth);
    const prevSales = activeSales.filter((s) => s.saleMonth === lastMonth);
    const curExp = expenses.filter((e) => e.expenseMonth === thisMonth);
    const prevExp = expenses.filter((e) => e.expenseMonth === lastMonth);

    const curRev = curSales.reduce((a, s) => a + s.totalAmount, 0);
    const prevRev = prevSales.reduce((a, s) => a + s.totalAmount, 0);
    const curProfit = curSales.reduce((a, s) => a + s.grossProfit, 0);
    const curExpenses = curExp.reduce((a, e) => a + e.amount, 0);
    const prevExpenses = prevExp.reduce((a, e) => a + e.amount, 0);
    const curNet = curProfit - curExpenses;

    const deltaPct = prevRev > 0 ? ((curRev - prevRev) / prevRev) * 100 : null;

    return { curRev, prevRev, curProfit, curExpenses, prevExpenses, curNet, deltaPct };
  }, [activeSales, expenses, thisMonth, lastMonth]);

  const handleExport = () => {
    if (!plan.exportReports) {
      onGoUpgrade();
      return;
    }
    exportToCsv(
      `${shop.name.replace(/\s+/g, '_')}_report_${period}.csv`,
      series.map((r) => ({
        Period: r.label,
        Revenue_PKR: r.revenue,
        GrossProfit_PKR: r.profit,
        Expenses_PKR: r.expenses,
        NetProfit_PKR: r.profit - r.expenses,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-[#0f1d36]">{t.reports.title}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['daily', 'weekly', 'monthly'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setPeriod(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  period === tab
                    ? 'bg-white text-[#0f1d36] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'daily'
                  ? t.reports.dailyTab
                  : tab === 'weekly'
                  ? t.reports.weeklyTab
                  : t.reports.monthlyTab}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {plan.exportReports ? t.common.exportCsv : t.common.upgradePlan}
          </button>
        </div>
      </div>

      {/* KPI Strip: Month comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">{t.reports.totalRevenue} ({thisMonth})</p>
          <p className="text-2xl font-semibold text-[#0f1d36] font-mono tabular-nums font-num">
            {formatPKR(monthComparison.curRev)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono">
            {lastMonth}: {formatPKR(monthComparison.prevRev)}
            {monthComparison.deltaPct !== null && (
              <span className={monthComparison.deltaPct >= 0 ? ' text-emerald-700' : ' text-red-700'}>
                {' '}({monthComparison.deltaPct >= 0 ? '+' : ''}
                {monthComparison.deltaPct.toFixed(1)}%)
              </span>
            )}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">{t.reports.grossProfit}</p>
          <p className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums font-num">
            {formatPKR(monthComparison.curProfit)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono">{thisMonth}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">{t.reports.totalExpenses}</p>
          <p className="text-2xl font-semibold text-amber-700 font-mono tabular-nums font-num">
            {formatPKR(monthComparison.curExpenses)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono">
            {lastMonth}: {formatPKR(monthComparison.prevExpenses)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">{t.reports.netProfit}</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums font-num ${
              monthComparison.curNet >= 0 ? 'text-[#0f1d36]' : 'text-red-700'
            }`}
          >
            {formatPKR(monthComparison.curNet)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{t.reports.compareMonths}</p>
        </div>
      </div>

      {/* Main Comparison Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-[#0f1d36] mb-4">
          {t.reports.totalRevenue} · {t.reports.grossProfit} · {t.reports.totalExpenses}
        </h3>
        {activeSales.length === 0 && expenses.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 border border-dashed border-slate-200 rounded-lg">
            <BarChart3 className="w-8 h-8 text-slate-300 mb-2" />
            <p className="text-xs">{t.reports.noData}</p>
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={64}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
                />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [formatPKR(Number(v) || 0), String(name)]}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="revenue" name={t.reports.totalRevenue} fill="#0f1d36" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name={t.reports.grossProfit} fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name={t.reports.totalExpenses} fill="#d97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Best Selling Products */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0f1d36]">{t.reports.bestSelling}</h3>
          {loadingTop && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
        </div>
        {topProducts.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">{t.reports.noData}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 px-4 font-medium text-start">#</th>
                  <th className="py-2.5 px-3 font-medium text-start">{t.inventory.productName}</th>
                  <th className="py-2.5 px-3 font-medium text-start">{t.inventory.sku}</th>
                  <th className="py-2.5 px-3 font-medium text-end">{t.reports.unitsSold}</th>
                  <th className="py-2.5 px-3 font-medium text-end">{t.reports.totalRevenue}</th>
                  <th className="py-2.5 px-4 font-medium text-end">{t.reports.grossProfit}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topProducts.map((tp, idx) => (
                  <tr key={tp.productId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3 text-xs font-medium text-[#0f1d36]">{tp.name}</td>
                    <td className="py-2.5 px-3 text-xs font-mono text-slate-500">{tp.sku}</td>
                    <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-end text-slate-700">
                      {tp.qtySold}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-mono tabular-nums font-semibold text-end text-[#0f1d36] font-num">
                      {formatPKR(tp.revenue)}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-end text-emerald-700 font-num">
                      {formatPKR(tp.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
