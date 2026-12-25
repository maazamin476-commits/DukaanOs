import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Package, Plus, ShoppingCart } from 'lucide-react';
import { formatPKR, formatShortDate, getCurrentMonthPKT, getDateDaysAgoPKT, getTodayPKT } from '../lib/format';
import { getTranslations } from '../lib/i18n';
import type { Language } from '../lib/plans';
import type { AppSection, Expense, Product, Sale } from '../types/dukaan';

interface DashboardViewProps {
  lang: Language;
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  loading: boolean;
  onNavigate: (section: AppSection) => void;
}

export function DashboardView({
  lang,
  products,
  sales,
  expenses,
  loading,
  onNavigate,
}: DashboardViewProps) {
  const t = getTranslations(lang);
  const today = getTodayPKT();
  const thisMonth = getCurrentMonthPKT();

  const stats = useMemo(() => {
    const activeSales = sales.filter((s) => s.status === 'completed');
    const todaySalesList = activeSales.filter((s) => s.saleDate === today);
    const todaySalesTotal = todaySalesList.reduce((acc, s) => acc + s.totalAmount, 0);
    const todayGrossProfit = todaySalesList.reduce((acc, s) => acc + s.grossProfit, 0);

    const todayExpensesTotal = expenses
      .filter((e) => e.expenseDate === today)
      .reduce((acc, e) => acc + e.amount, 0);

    const monthSalesList = activeSales.filter((s) => s.saleMonth === thisMonth);
    const monthSalesTotal = monthSalesList.reduce((acc, s) => acc + s.totalAmount, 0);
    const monthGrossProfit = monthSalesList.reduce((acc, s) => acc + s.grossProfit, 0);
    const monthExpensesTotal = expenses
      .filter((e) => e.expenseMonth === thisMonth)
      .reduce((acc, e) => acc + e.amount, 0);

    const lowStock = products.filter((p) => p.stockQty <= p.lowStockThreshold);

    // Build 14-day series strictly from actual Firestore records
    const chartData: Array<{ date: string; label: string; revenue: number; profit: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const dateStr = getDateDaysAgoPKT(i);
      const daySales = activeSales.filter((s) => s.saleDate === dateStr);
      chartData.push({
        date: dateStr,
        label: formatShortDate(dateStr),
        revenue: Math.round(daySales.reduce((acc, s) => acc + s.totalAmount, 0)),
        profit: Math.round(daySales.reduce((acc, s) => acc + s.grossProfit, 0)),
      });
    }

    return {
      todaySalesTotal,
      todayInvoicesCount: todaySalesList.length,
      todayGrossProfit,
      todayExpensesTotal,
      monthSalesTotal,
      monthInvoicesCount: monthSalesList.length,
      monthGrossProfit,
      monthExpensesTotal,
      monthNetProfit: monthGrossProfit - monthExpensesTotal,
      lowStock,
      chartData,
      recentSales: activeSales.slice(0, 6),
      hasAnySales: activeSales.length > 0,
    };
  }, [products, sales, expenses, today, thisMonth]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">{t.dashboard.todaySales}</p>
          <p className="text-2xl font-semibold text-[#0f1d36] font-mono tabular-nums font-num">
            {formatPKR(stats.todaySalesTotal)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {stats.todayInvoicesCount} {t.dashboard.invoices}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">{t.dashboard.todayExpenses}</p>
          <p className="text-2xl font-semibold text-[#0f1d36] font-mono tabular-nums font-num">
            {formatPKR(stats.todayExpensesTotal)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">{today}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">{t.dashboard.estimatedProfit}</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums font-num ${
              stats.todayGrossProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatPKR(stats.todayGrossProfit)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">{t.dashboard.monthSummary}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">{t.dashboard.totalProducts}</p>
          <p className="text-2xl font-semibold text-[#0f1d36] font-mono tabular-nums font-num">
            {products.length}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="text-xs text-[#0f1d36] hover:underline mt-1.5 inline-flex items-center gap-1 cursor-pointer"
          >
            {t.nav.inventory}
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">{t.dashboard.lowStockAlerts}</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums font-num ${
              stats.lowStock.length > 0 ? 'text-amber-700' : 'text-[#0f1d36]'
            }`}
          >
            {stats.lowStock.length}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            {stats.lowStock.length > 0 ? t.common.lowStock : t.common.inStock}
          </p>
        </div>
      </div>

      {/* Main Chart + This Month Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <h2 className="text-sm font-semibold text-[#0f1d36]">{t.dashboard.salesChartTitle}</h2>
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span>{t.common.revenue}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700">{t.common.profit}</span>
            </div>
          </div>

          {!stats.hasAnySales ? (
            <div className="flex-1 min-h-64 flex flex-col items-center justify-center text-center px-6 py-10 border border-dashed border-slate-200 rounded-lg">
              <ShoppingCart className="w-8 h-8 text-slate-300 mb-3" />
              <p className="text-sm text-slate-600 max-w-md mb-4">{t.dashboard.noSalesYet}</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('pos')}
                  className="px-4 py-2 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t.dashboard.startPos}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('inventory')}
                  className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t.dashboard.addInventory}
                </button>
              </div>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0f1d36" stopOpacity={0.14} />
                      <stop offset="95%" stopColor="#0f1d36" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                    tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatPKR(Number(value) || 0),
                      name === 'revenue' ? t.common.revenue : t.common.profit,
                    ]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#0f1d36"
                    strokeWidth={2}
                    fill="url(#revFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="profit"
                    stroke="#059669"
                    strokeWidth={2}
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Monthly Ledger Card */}
        <div className="lg:col-span-4 bg-[#0f1d36] text-white rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-medium text-slate-300 mb-1">{t.dashboard.monthSummary}</h2>
            <p className="text-xs text-slate-400 font-mono mb-6">{thisMonth}</p>

            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-xs text-slate-300">{t.common.revenue}</span>
                <span className="text-sm font-semibold font-mono tabular-nums font-num">
                  {formatPKR(stats.monthSalesTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-xs text-slate-300">{t.common.profit}</span>
                <span className="text-sm font-semibold text-emerald-300 font-mono tabular-nums font-num">
                  {formatPKR(stats.monthGrossProfit)}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-xs text-slate-300">{t.nav.expenses}</span>
                <span className="text-sm font-semibold text-amber-300 font-mono tabular-nums font-num">
                  {formatPKR(stats.monthExpensesTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-sm font-medium text-white">{t.dashboard.netProfit}</span>
                <span
                  className={`text-lg font-bold font-mono tabular-nums font-num ${
                    stats.monthNetProfit >= 0 ? 'text-emerald-300' : 'text-red-300'
                  }`}
                >
                  {formatPKR(stats.monthNetProfit)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-6 pt-5 border-t border-white/10">
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="py-2 px-3 bg-white text-[#0f1d36] text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              {t.nav.pos}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="py-2 px-3 bg-white/10 text-white text-xs font-medium rounded-lg hover:bg-white/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.expenses.addExpense}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Split: Recent Sales & Restock Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0f1d36]">{t.dashboard.recentSalesTitle}</h2>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="text-xs font-medium text-slate-600 hover:text-[#0f1d36] cursor-pointer"
            >
              {t.common.all}
            </button>
          </div>

          {stats.recentSales.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">{t.sales.emptyTitle}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 text-start">
                    <th className="py-2.5 pe-3 font-medium text-start">{t.pos.invoiceNumber}</th>
                    <th className="py-2.5 px-3 font-medium text-start">{t.common.date}</th>
                    <th className="py-2.5 px-3 font-medium text-start">{t.pos.paymentMethod}</th>
                    <th className="py-2.5 ps-3 font-medium text-end">{t.common.total}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.recentSales.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pe-3 font-mono text-xs text-[#0f1d36] font-medium whitespace-nowrap">
                        {s.invoiceNumber}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap font-mono">
                        {s.saleDate}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {t.payments[s.paymentMethod]}
                      </td>
                      <td className="py-2.5 ps-3 text-xs font-mono tabular-nums font-semibold text-end text-[#0f1d36] whitespace-nowrap font-num">
                        {formatPKR(s.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0f1d36]">{t.dashboard.topProductsTitle}</h2>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-slate-600 hover:text-[#0f1d36] cursor-pointer"
            >
              {t.nav.inventory}
            </button>
          </div>

          {stats.lowStock.length === 0 ? (
            <div className="py-8 text-center">
              <Package className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-500">
                {products.length === 0 ? t.inventory.emptyTitle : t.common.inStock}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.lowStock.slice(0, 6).map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0f1d36] truncate">{p.name}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      {p.sku} · {p.category}
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <p
                      className={`text-xs font-semibold font-mono tabular-nums ${
                        p.stockQty === 0 ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {p.stockQty} {t.units[p.unit]}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {p.stockQty === 0 ? t.common.outOfStock : t.common.lowStock}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
