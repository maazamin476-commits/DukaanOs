import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Bot, Loader2, Send, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { deleteAiLog, incrementShopAiUsage, listAiLogs, listSaleItems, saveAiLog } from '../lib/db';
import { parseFriendlyError } from '../lib/firebase';
import { getCurrentMonthPKT, getPreviousMonthPKT, getTodayPKT } from '../lib/format';
import { getTranslations } from '../lib/i18n';
import { PLANS, type Language } from '../lib/plans';
import type { AiLog, Expense, Product, Sale, Shop } from '../types/dukaan';

interface AssistantViewProps {
  shop: Shop;
  uid: string;
  lang: Language;
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  onShopUpdated: (patch: Partial<Shop>) => void;
  onGoUpgrade: () => void;
}

export function AssistantView({
  shop,
  uid,
  lang,
  products,
  sales,
  expenses,
  onShopUpdated,
  onGoUpgrade,
}: AssistantViewProps) {
  const t = getTranslations(lang);
  const plan = PLANS[shop.plan];
  const thisMonth = getCurrentMonthPKT();
  const prevMonth = getPreviousMonthPKT(thisMonth);
  const usedThisMonth = shop.aiQueriesMonth === thisMonth ? shop.aiQueriesUsed : 0;

  const [question, setQuestion] = useState('');
  const [logs, setLogs] = useState<AiLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingLogs(true);
      try {
        const list = await listAiLogs(shop.id, uid);
        if (active) setLogs(list);
      } catch (err) {
        if (active) setError(parseFriendlyError(err, lang));
      } finally {
        if (active) setLoadingLogs(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [shop.id, uid, lang]);

  const buildBusinessSnapshot = async () => {
    const today = getTodayPKT();
    const activeSales = sales.filter((s) => s.status === 'completed');
    const todaySales = activeSales.filter((s) => s.saleDate === today);
    const monthSales = activeSales.filter((s) => s.saleMonth === thisMonth);
    const lastMonthSales = activeSales.filter((s) => s.saleMonth === prevMonth);

    const todayExp = expenses.filter((e) => e.expenseDate === today);
    const monthExp = expenses.filter((e) => e.expenseMonth === thisMonth);
    const lastMonthExp = expenses.filter((e) => e.expenseMonth === prevMonth);

    // Aggregate top-selling items strictly from the shop's real Firestore sale item subcollections
    const latestSales = activeSales.slice(0, 30);
    const itemLists = await Promise.all(
      latestSales.map((s) => listSaleItems(shop.id, uid, s.id).catch(() => []))
    );
    const productStats = new Map<
      string,
      { name: string; sku: string; qtySold: number; revenue: number; profit: number }
    >();
    itemLists.flat().forEach((it) => {
      const cur = productStats.get(it.productId) || {
        name: it.productName,
        sku: it.sku,
        qtySold: 0,
        revenue: 0,
        profit: 0,
      };
      cur.qtySold += it.quantity;
      cur.revenue += it.lineTotal;
      cur.profit += it.lineProfit;
      productStats.set(it.productId, cur);
    });

    const expCatMap = new Map<string, number>();
    monthExp.forEach((e) => {
      expCatMap.set(e.category, (expCatMap.get(e.category) || 0) + e.amount);
    });

    const byDateMap = new Map<string, { date: string; revenue: number; profit: number; invoices: number }>();
    activeSales.forEach((s) => {
      const cur = byDateMap.get(s.saleDate) || {
        date: s.saleDate,
        revenue: 0,
        profit: 0,
        invoices: 0,
      };
      cur.revenue += s.totalAmount;
      cur.profit += s.grossProfit;
      cur.invoices += 1;
      byDateMap.set(s.saleDate, cur);
    });

    const thisMonthGrossProfit = monthSales.reduce((a, s) => a + s.grossProfit, 0);
    const thisMonthExpenses = monthExp.reduce((a, e) => a + e.amount, 0);

    return {
      shopName: shop.name,
      category: shop.category,
      city: shop.city,
      isDemo: shop.isDemo,
      todayDate: today,
      currentMonth: thisMonth,
      previousMonth: prevMonth,
      totals: {
        todaySales: todaySales.reduce((a, s) => a + s.totalAmount, 0),
        todayInvoices: todaySales.length,
        todayExpenses: todayExp.reduce((a, e) => a + e.amount, 0),
        thisMonthSales: monthSales.reduce((a, s) => a + s.totalAmount, 0),
        thisMonthInvoices: monthSales.length,
        thisMonthGrossProfit,
        thisMonthExpenses,
        thisMonthNetProfit: thisMonthGrossProfit - thisMonthExpenses,
        lastMonthSales: lastMonthSales.reduce((a, s) => a + s.totalAmount, 0),
        lastMonthInvoices: lastMonthSales.length,
        lastMonthGrossProfit: lastMonthSales.reduce((a, s) => a + s.grossProfit, 0),
        lastMonthExpenses: lastMonthExp.reduce((a, e) => a + e.amount, 0),
        totalProducts: products.length,
        lowStockCount: products.filter((p) => p.stockQty > 0 && p.stockQty <= p.lowStockThreshold).length,
        outOfStockCount: products.filter((p) => p.stockQty === 0).length,
        inventoryValueAtCost: products.reduce((a, p) => a + p.purchasePrice * p.stockQty, 0),
        inventoryValueAtRetail: products.reduce((a, p) => a + p.sellingPrice * p.stockQty, 0),
      },
      lowStockProducts: products
        .filter((p) => p.stockQty <= p.lowStockThreshold)
        .slice(0, 30)
        .map((p) => ({
          name: p.name,
          sku: p.sku,
          stockQty: p.stockQty,
          lowStockThreshold: p.lowStockThreshold,
          unit: p.unit,
        })),
      topSellingProducts: Array.from(productStats.values())
        .sort((a, b) => b.qtySold - a.qtySold)
        .slice(0, 20),
      expensesByCategory: Array.from(expCatMap.entries()).map(([category, amount]) => ({
        category,
        amount,
      })),
      recentSalesDates: Array.from(byDateMap.values())
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 31),
    };
  };

  const handleAsk = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    if (usedThisMonth >= plan.maxAiQueriesPerMonth) {
      setError(
        `Monthly AI query limit reached (${plan.maxAiQueriesPerMonth} queries on ${plan.name} plan).`
      );
      return;
    }
    setError('');
    setAsking(true);
    try {
      const businessData = await buildBusinessSnapshot();
      const result = await apiRequest<{ answer: string; remainingQueries: number }>('/api/ai/assist', {
        question: trimmed,
        language: lang,
        plan: shop.plan,
        aiQueriesUsed: usedThisMonth,
        businessData,
      });

      const saved = await saveAiLog(shop.id, uid, {
        question: trimmed,
        answer: result.answer,
        language: lang,
      });
      const updated = await incrementShopAiUsage(shop.id, usedThisMonth, shop.aiQueriesMonth);
      onShopUpdated(updated);
      setLogs((prev) => [saved, ...prev]);
      setQuestion('');
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setAsking(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleAsk(question);
  };

  const handleClearOne = async (logId: string) => {
    try {
      await deleteAiLog(shop.id, logId);
      setLogs((prev) => prev.filter((l) => l.id !== logId));
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0f1d36]">{t.assistant.title}</h2>
          <p className="text-xs text-slate-500 mt-1">{t.assistant.subtitle}</p>
        </div>
        <div className="text-xs text-slate-600 font-mono">
          {usedThisMonth} / {plan.maxAiQueriesPerMonth} {t.assistant.queriesUsed}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {error.includes('limit') && (
            <button
              type="button"
              onClick={onGoUpgrade}
              className="underline font-semibold whitespace-nowrap cursor-pointer"
            >
              {t.common.upgradePlan}
            </button>
          )}
        </div>
      )}

      {/* Quick Prompt Suggestions */}
      <div className="flex flex-wrap gap-2">
        {t.assistant.suggestions.map((sug) => (
          <button
            key={sug}
            type="button"
            disabled={asking}
            onClick={() => handleAsk(sug)}
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 hover:border-[#0f1d36] hover:text-[#0f1d36] transition-colors cursor-pointer disabled:opacity-50"
          >
            {sug}
          </button>
        ))}
      </div>

      {/* Question Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          maxLength={500}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t.assistant.placeholder}
          className="flex-1 px-3 py-2 text-sm text-slate-900 bg-transparent focus:outline-none"
          disabled={asking}
        />
        <button
          type="submit"
          disabled={asking || !question.trim()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {asking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          {asking ? t.assistant.thinking : t.assistant.askBtn}
        </button>
      </form>

      <p className="text-[11px] text-slate-500">{t.assistant.disclaimer}</p>

      {/* Conversation History */}
      <div className="space-y-4">
        {loadingLogs ? (
          <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ) : logs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
            <Bot className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-xs text-slate-500">{t.assistant.emptyState}</p>
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-[#0f1d36]">{log.question}</p>
                <button
                  type="button"
                  onClick={() => handleClearOne(log.id)}
                  aria-label={t.common.delete}
                  className="p-1 text-slate-400 hover:text-red-700 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div
                className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed border-t border-slate-100 pt-3"
                dir={log.language === 'ur' ? 'rtl' : 'ltr'}
              >
                {log.answer}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
