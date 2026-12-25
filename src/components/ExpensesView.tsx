import { useMemo, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, Edit2, Loader2, Plus, Trash2, Wallet, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { createExpense, deleteExpense, updateExpense } from '../lib/db';
import { parseFriendlyError } from '../lib/firebase';
import { exportToCsv, formatPKR, getCurrentMonthPKT, getTodayPKT } from '../lib/format';
import { getTranslations } from '../lib/i18n';
import { PLANS, type ExpenseCategory, type Language, type PaymentMethod } from '../lib/plans';
import type { Expense, Shop } from '../types/dukaan';

const CATEGORIES: ExpenseCategory[] = [
  'rent',
  'electricity',
  'salaries',
  'supplies',
  'transport',
  'marketing',
  'maintenance',
  'internet',
  'other',
];

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'jazzcash', 'easypaisa', 'bank_transfer', 'card'];

interface ExpensesViewProps {
  shop: Shop;
  uid: string;
  lang: Language;
  expenses: Expense[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

export function ExpensesView({ shop, uid, lang, expenses, loading, onRefresh }: ExpensesViewProps) {
  const t = getTranslations(lang);
  const plan = PLANS[shop.plan];
  const today = getTodayPKT();
  const thisMonth = getCurrentMonthPKT();

  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('supplies');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [expenseDate, setExpenseDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const summary = useMemo(() => {
    const todayTotal = expenses
      .filter((e) => e.expenseDate === today)
      .reduce((acc, e) => acc + e.amount, 0);
    const monthExpenses = expenses.filter((e) => e.expenseMonth === thisMonth);
    const monthTotal = monthExpenses.reduce((acc, e) => acc + e.amount, 0);

    const byCatMap = new Map<ExpenseCategory, number>();
    monthExpenses.forEach((e) => {
      byCatMap.set(e.category, (byCatMap.get(e.category) || 0) + e.amount);
    });
    const byCategory = Array.from(byCatMap.entries())
      .map(([cat, val]) => ({
        category: t.expenseCategories[cat],
        amount: Math.round(val),
      }))
      .sort((a, b) => b.amount - a.amount);

    return { todayTotal, monthTotal, byCategory };
  }, [expenses, today, thisMonth, t]);

  const filtered = useMemo(() => {
    if (categoryFilter === 'all') return expenses;
    return expenses.filter((e) => e.category === categoryFilter);
  }, [expenses, categoryFilter]);

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setCategory('supplies');
    setAmount('');
    setPaymentMethod('cash');
    setExpenseDate(today);
    setNotes('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (e: Expense) => {
    setEditing(e);
    setTitle(e.title);
    setCategory(e.category);
    setAmount(String(e.amount));
    setPaymentMethod(e.paymentMethod);
    setExpenseDate(e.expenseDate);
    setNotes(e.notes || '');
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError('');
    setBusy(true);
    try {
      // Server-side validation of expense amount & schema
      const validated = await apiRequest<{
        title: string;
        category: ExpenseCategory;
        amount: number;
        paymentMethod: PaymentMethod;
        expenseDate: string;
        expenseMonth: string;
        notes?: string;
      }>('/api/expenses/validate', {
        title,
        category,
        amount: Number(amount),
        paymentMethod,
        expenseDate,
        notes: notes.trim() || undefined,
      });

      if (editing) {
        await updateExpense(shop.id, editing.id, validated);
      } else {
        await createExpense(shop.id, uid, validated);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (e: Expense) => {
    setBusy(true);
    try {
      await deleteExpense(shop.id, e.id);
      await onRefresh();
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-[#0f1d36]">{t.expenses.title}</h2>
        <div className="flex items-center gap-2">
          {plan.exportReports && filtered.length > 0 && (
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  `${shop.name.replace(/\s+/g, '_')}_expenses.csv`,
                  filtered.map((e) => ({
                    Date: e.expenseDate,
                    Title: e.title,
                    Category: e.category,
                    Amount_PKR: e.amount,
                    Payment: e.paymentMethod,
                    Notes: e.notes || '',
                  }))
                )
              }
              className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              {t.common.exportCsv}
            </button>
          )}
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {t.expenses.addExpense}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Totals + Category Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 mb-2">{t.expenses.todayTotal}</p>
            <p className="text-2xl font-semibold text-[#0f1d36] font-mono tabular-nums font-num">
              {formatPKR(summary.todayTotal)}
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono">{today}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 mb-2">{t.expenses.monthTotal}</p>
            <p className="text-2xl font-semibold text-[#0f1d36] font-mono tabular-nums font-num">
              {formatPKR(summary.monthTotal)}
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono">{thisMonth}</p>
          </div>
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#0f1d36] mb-4">
            {t.expenses.monthTotal} · {t.common.category}
          </h3>
          {summary.byCategory.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              {t.expenses.emptyTitle}
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byCategory} margin={{ top: 4, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    width={60}
                    tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [formatPKR(Number(val) || 0), t.common.amount]}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                  />
                  <Bar dataKey="amount" fill="#0f1d36" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-3">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
        >
          <option value="all">{t.common.all}</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t.expenseCategories[c]}
            </option>
          ))}
        </select>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <Wallet className="w-9 h-9 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-[#0f1d36] mb-1">{t.expenses.emptyTitle}</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">{t.expenses.emptyDesc}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 px-4 font-medium text-start">{t.common.date}</th>
                  <th className="py-3 px-3 font-medium text-start">{t.expenses.expenseTitle}</th>
                  <th className="py-3 px-3 font-medium text-start">{t.common.category}</th>
                  <th className="py-3 px-3 font-medium text-start">{t.pos.paymentMethod}</th>
                  <th className="py-3 px-3 font-medium text-end">{t.common.amount}</th>
                  <th className="py-3 px-4 font-medium text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {e.expenseDate}
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-xs font-medium text-[#0f1d36]">{e.title}</div>
                      {e.notes && <div className="text-[11px] text-slate-500">{e.notes}</div>}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {t.expenseCategories[e.category]}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {t.payments[e.paymentMethod]}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums font-semibold text-end text-[#0f1d36] whitespace-nowrap font-num">
                      {formatPKR(e.amount)}
                    </td>
                    <td className="py-3 px-4 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(e)}
                          aria-label={t.common.edit}
                          className="p-1.5 text-slate-500 hover:text-[#0f1d36] rounded-md hover:bg-slate-100 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(e)}
                          aria-label={t.common.delete}
                          className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Expense Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-semibold text-[#0f1d36]">
                {editing ? t.expenses.editExpense : t.expenses.addExpense}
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
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.expenses.expenseTitle}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.common.category}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t.expenseCategories[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.common.amount} (PKR)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.common.date}
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.pos.paymentMethod}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.common.notes}
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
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
    </div>
  );
}
