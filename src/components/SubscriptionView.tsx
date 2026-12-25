import { useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { updateShopPlan } from '../lib/db';
import { parseFriendlyError } from '../lib/firebase';
import { formatPKR, getCurrentMonthPKT } from '../lib/format';
import { getTranslations } from '../lib/i18n';
import { PLAN_ORDER, PLANS, type Language, type PlanConfig, type PlanId } from '../lib/plans';
import type { Product, Sale, Shop } from '../types/dukaan';

interface SubscriptionViewProps {
  shop: Shop;
  lang: Language;
  products: Product[];
  sales: Sale[];
  onShopUpdated: (patch: Partial<Shop>) => void;
}

export function SubscriptionView({
  shop,
  lang,
  products,
  sales,
  onShopUpdated,
}: SubscriptionViewProps) {
  const t = getTranslations(lang);
  const currentPlan = PLANS[shop.plan];
  const thisMonth = getCurrentMonthPKT();
  const monthlySales = sales.filter((s) => s.saleMonth === thisMonth).length;
  const aiUsed = shop.aiQueriesMonth === thisMonth ? shop.aiQueriesUsed : 0;

  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSelectPlan = async (target: PlanId) => {
    if (target === shop.plan) return;
    setError('');
    setNotice('');
    setBusyPlan(target);
    try {
      // Server validates plan configuration before persisting to Firestore
      await apiRequest<{ plan: PlanConfig }>('/api/subscriptions/verify', { plan: target });
      await updateShopPlan(shop.id, target);
      onShopUpdated({ plan: target, planStatus: 'active' });
      setNotice(t.subscription.planUpdated);
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusyPlan(null);
    }
  };

  const usagePct = (used: number, max: number) => Math.min(100, Math.round((used / Math.max(1, max)) * 100));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#0f1d36]">{t.subscription.title}</h2>
        <p className="text-xs text-slate-500 mt-1">{t.subscription.subtitle}</p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Current Usage */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-semibold text-[#0f1d36]">{t.subscription.usageTitle}</h3>
          <span className="text-xs text-slate-500">
            {t.subscription.currentPlan}: <strong className="text-[#0f1d36]">{lang === 'ur' ? currentPlan.nameUr : currentPlan.name}</strong>
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { label: t.subscription.productsUsed, used: products.length, max: currentPlan.maxProducts },
            { label: t.subscription.salesUsed, used: monthlySales, max: currentPlan.maxMonthlySales },
            { label: t.subscription.aiUsed, used: aiUsed, max: currentPlan.maxAiQueriesPerMonth },
          ].map((item) => {
            const pct = usagePct(item.used, item.max);
            return (
              <div key={item.label}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-600">{item.label}</span>
                  <span className="font-mono tabular-nums font-medium text-[#0f1d36]">
                    {item.used} / {item.max}
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      pct >= 90 ? 'bg-red-600' : pct >= 70 ? 'bg-amber-600' : 'bg-[#0f1d36]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        {PLAN_ORDER.map((planId) => {
          const p = PLANS[planId];
          const isCurrent = shop.plan === planId;
          const features = lang === 'ur' ? p.featuresUr : p.features;
          return (
            <div
              key={planId}
              className={`rounded-xl border p-5 flex flex-col justify-between ${
                isCurrent
                  ? 'bg-[#0f1d36] text-white border-[#0f1d36]'
                  : 'bg-white text-[#0f1d36] border-slate-200'
              }`}
            >
              <div>
                <h3 className="text-base font-semibold">{lang === 'ur' ? p.nameUr : p.name}</h3>
                <p className={`text-xs mt-1 mb-5 min-h-8 ${isCurrent ? 'text-slate-300' : 'text-slate-500'}`}>
                  {lang === 'ur' ? p.audienceUr : p.audience}
                </p>

                <div className="mb-5 pb-5 border-b border-current/15">
                  {p.monthlyPricePkr === 0 ? (
                    <p className="text-2xl font-bold">{t.subscription.freeForever}</p>
                  ) : (
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-bold font-mono tabular-nums font-num">
                        {formatPKR(p.monthlyPricePkr)}
                      </span>
                      <span className={`text-xs ${isCurrent ? 'text-slate-300' : 'text-slate-500'}`}>
                        {t.subscription.perMonth}
                      </span>
                    </div>
                  )}
                </div>

                <ul className="space-y-2.5 text-xs mb-6">
                  {features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isCurrent ? 'text-emerald-300' : 'text-emerald-700'
                        }`}
                      />
                      <span className={isCurrent ? 'text-slate-200' : 'text-slate-700'}>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || busyPlan !== null}
                onClick={() => handleSelectPlan(planId)}
                className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-default ${
                  isCurrent
                    ? 'bg-white/15 text-white'
                    : 'bg-[#0f1d36] text-white hover:bg-[#172a4d] disabled:opacity-60'
                }`}
              >
                {busyPlan === planId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isCurrent ? t.subscription.activePlan : t.subscription.switchToPlan}
              </button>
            </div>
          );
        })}
      </div>

      {/* Plan Comparison Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-[#0f1d36]">
            {lang === 'ur' ? 'پلانز کا تفصیلی موازنہ' : 'Plan Comparison'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-3 px-4 font-medium text-start">
                  {lang === 'ur' ? 'سہولت' : 'Feature'}
                </th>
                {PLAN_ORDER.map((id) => (
                  <th
                    key={id}
                    className={`py-3 px-3 font-semibold text-center whitespace-nowrap ${
                      shop.plan === id ? 'text-[#0f1d36] bg-slate-100/80' : 'text-slate-700'
                    }`}
                  >
                    {lang === 'ur' ? PLANS[id].nameUr : PLANS[id].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">
                  {lang === 'ur' ? 'انوینٹری مصنوعات' : 'Inventory Products'}
                </td>
                {PLAN_ORDER.map((id) => (
                  <td key={id} className="py-2.5 px-3 text-center font-mono tabular-nums text-[#0f1d36]">
                    {PLANS[id].maxProducts.toLocaleString()}
                    {id === 'free' ? ' (2×)' : ''}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">
                  {lang === 'ur' ? 'ماہانہ پی او ایس بل' : 'Monthly POS Invoices'}
                </td>
                {PLAN_ORDER.map((id) => (
                  <td key={id} className="py-2.5 px-3 text-center font-mono tabular-nums text-[#0f1d36]">
                    {PLANS[id].maxMonthlySales.toLocaleString()}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">
                  {lang === 'ur' ? 'ماہانہ اے آئی سوالات' : 'Monthly AI Assistant Queries'}
                </td>
                {PLAN_ORDER.map((id) => (
                  <td key={id} className="py-2.5 px-3 text-center font-mono tabular-nums text-[#0f1d36]">
                    {PLANS[id].maxAiQueriesPerMonth.toLocaleString()}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">
                  {lang === 'ur' ? 'کسٹم بل میکر اور کوٹیشن' : 'Custom Bill Maker & Quotations'}
                </td>
                {PLAN_ORDER.map((id) => (
                  <td key={id} className="py-2.5 px-3 text-center">
                    {PLANS[id].canMakeCustomBills ? (
                      <span className="text-emerald-700 font-semibold">{lang === 'ur' ? 'شامل' : 'Included'}</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">
                  {lang === 'ur' ? 'گاہک کو بل بھیجیں (واٹس ایپ / ایس ایم ایس / ای میل)' : 'Send Bills (WhatsApp, SMS, Email)'}
                </td>
                {PLAN_ORDER.map((id) => (
                  <td key={id} className="py-2.5 px-3 text-center">
                    {PLANS[id].canSendBills ? (
                      <span className="text-emerald-700 font-semibold">{lang === 'ur' ? 'شامل' : 'Included'}</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">
                  {lang === 'ur' ? 'برانڈڈ بل نوٹس' : 'Custom Bill Footer Notes'}
                </td>
                {PLAN_ORDER.map((id) => (
                  <td key={id} className="py-2.5 px-3 text-center">
                    {PLANS[id].customBillBranding ? (
                      <span className="text-emerald-700 font-semibold">{lang === 'ur' ? 'شامل' : 'Included'}</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">
                  {lang === 'ur' ? 'سی ایس وی رپورٹس ڈاؤن لوڈ' : 'CSV Report Exports'}
                </td>
                {PLAN_ORDER.map((id) => (
                  <td key={id} className="py-2.5 px-3 text-center">
                    {PLANS[id].exportReports ? (
                      <span className="text-emerald-700 font-semibold">{lang === 'ur' ? 'شامل' : 'Included'}</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">
                  {lang === 'ur' ? 'دکان اکاؤنٹس' : 'Shop Workspaces'}
                </td>
                {PLAN_ORDER.map((id) => (
                  <td key={id} className="py-2.5 px-3 text-center font-mono tabular-nums text-[#0f1d36]">
                    {PLANS[id].multiShopLimit}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-slate-500">{t.subscription.demoNote}</p>
    </div>
  );
}
