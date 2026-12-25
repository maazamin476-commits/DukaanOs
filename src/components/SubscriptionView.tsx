import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  cancelPlanToFree,
  listAllUpgradeRequests,
  listMyUpgradeRequests,
  reviewUpgradeRequest,
  submitUpgradeRequest,
} from '../lib/db';
import { parseFriendlyError } from '../lib/firebase';
import { formatPKR, getCurrentMonthPKT } from '../lib/format';
import { getTranslations } from '../lib/i18n';
import {
  BILLING_ADMIN_EMAIL,
  EASYPAISA_PAYMENT_NUMBER,
  PLAN_ORDER,
  PLANS,
  type Language,
  type PlanConfig,
  type PlanId,
} from '../lib/plans';
import type { Product, Sale, Shop, UpgradeRequest } from '../types/dukaan';

interface SubscriptionViewProps {
  shop: Shop;
  uid: string;
  userEmail: string;
  lang: Language;
  products: Product[];
  sales: Sale[];
  onShopUpdated: (patch: Partial<Shop>) => void;
}

export function SubscriptionView({
  shop,
  uid,
  userEmail,
  lang,
  products,
  sales,
  onShopUpdated,
}: SubscriptionViewProps) {
  const t = getTranslations(lang);
  const currentPlan = PLANS[shop.plan];
  const isAdmin = userEmail.toLowerCase() === BILLING_ADMIN_EMAIL.toLowerCase();
  const thisMonth = getCurrentMonthPKT();
  const monthlySales = sales.filter((s) => s.saleMonth === thisMonth).length;
  const aiUsed = shop.aiQueriesMonth === thisMonth ? shop.aiQueriesUsed : 0;

  const [myRequests, setMyRequests] = useState<UpgradeRequest[]>([]);
  const [adminRequests, setAdminRequests] = useState<UpgradeRequest[]>([]);
  const [loadingReqs, setLoadingReqs] = useState(true);

  // Payment Checkout Modal State
  const [checkoutPlan, setCheckoutPlan] = useState<PlanConfig | null>(null);
  const [verifiedEasypaisa, setVerifiedEasypaisa] = useState(EASYPAISA_PAYMENT_NUMBER);
  const [senderAccount, setSenderAccount] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [notes, setNotes] = useState('');
  const [copiedNum, setCopiedNum] = useState(false);

  const [busy, setBusy] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadRequests = useCallback(async () => {
    setLoadingReqs(true);
    try {
      const mine = await listMyUpgradeRequests(uid);
      setMyRequests(mine);
      if (isAdmin) {
        const all = await listAllUpgradeRequests();
        setAdminRequests(all);
      }
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setLoadingReqs(false);
    }
  }, [uid, isAdmin, lang]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const handleOpenCheckout = async (target: PlanId) => {
    if (target === shop.plan) return;
    setError('');
    setNotice('');

    if (target === 'free') {
      setBusy(true);
      try {
        await cancelPlanToFree(shop.id);
        onShopUpdated({ plan: 'free', planStatus: 'cancelled' });
        setNotice(
          lang === 'ur'
            ? 'آپ کی دکان فری پلان پر واپس آ گئی ہے۔'
            : 'Shop downgraded to the Free plan.'
        );
      } catch (err) {
        setError(parseFriendlyError(err, lang));
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const info = await apiRequest<{
        plan: PlanConfig;
        easypaisaNumber: string;
        requiresPaymentVerification: boolean;
      }>('/api/subscriptions/verify', { plan: target });
      setVerifiedEasypaisa(info.easypaisaNumber || EASYPAISA_PAYMENT_NUMBER);
      setCheckoutPlan(info.plan);
      setSenderAccount('');
      setTransactionId('');
      setNotes('');
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(verifiedEasypaisa);
      setCopiedNum(true);
      setTimeout(() => setCopiedNum(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleSubmitPaymentProof = async (e: FormEvent) => {
    e.preventDefault();
    if (!checkoutPlan || checkoutPlan.id === 'free') return;
    setError('');
    if (senderAccount.trim().length < 4 || transactionId.trim().length < 4) {
      setError(
        lang === 'ur'
          ? 'براہ کرم درست ایزی پیسہ نمبر اور ٹرانزیکشن آئی ڈی (TID) درج کریں۔'
          : 'Please enter a valid sender Easypaisa number and Transaction ID (TID).'
      );
      return;
    }
    setBusy(true);
    try {
      await submitUpgradeRequest({
        shopId: shop.id,
        ownerId: uid,
        ownerEmail: userEmail,
        shopName: shop.name,
        requestedPlan: checkoutPlan.id,
        amountPkr: checkoutPlan.monthlyPricePkr,
        senderAccount,
        transactionId,
        notes,
      });
      setCheckoutPlan(null);
      setNotice(
        lang === 'ur'
          ? 'آپ کی ادائیگی کی درخواست جمع ہو گئی ہے۔ تصدیق کے بعد پلان فعال کر دیا جائے گا۔'
          : 'Payment proof submitted. Your paid plan will activate once payment is verified.'
      );
      await loadRequests();
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleAdminDecision = async (req: UpgradeRequest, decision: 'approved' | 'rejected') => {
    setError('');
    setNotice('');
    setReviewingId(req.id);
    try {
      await reviewUpgradeRequest(req, decision, userEmail);
      if (decision === 'approved' && req.shopId === shop.id) {
        onShopUpdated({ plan: req.requestedPlan, planStatus: 'active' });
      }
      setNotice(
        decision === 'approved'
          ? `${req.shopName} upgraded to ${PLANS[req.requestedPlan].name}.`
          : `Request from ${req.shopName} marked rejected.`
      );
      await loadRequests();
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setReviewingId(null);
    }
  };

  const shopPendingRequest = myRequests.find(
    (r) => r.shopId === shop.id && r.status === 'pending'
  );

  const usagePct = (used: number, max: number) =>
    Math.min(100, Math.round((used / Math.max(1, max)) * 100));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0f1d36]">{t.subscription.title}</h2>
          <p className="text-xs text-slate-500 mt-1">{t.subscription.subtitle}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg px-3.5 py-2 shrink-0">
          <Smartphone className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Easypaisa:</span>
          <span className="font-mono font-semibold text-[#0f1d36]">{EASYPAISA_PAYMENT_NUMBER}</span>
          <button
            type="button"
            onClick={handleCopyNumber}
            className="ms-1 p-1 text-slate-500 hover:text-[#0f1d36] cursor-pointer"
            aria-label="Copy Easypaisa number"
          >
            {copiedNum ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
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

      {/* Pending Payment Banner */}
      {shopPendingRequest && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">
              {lang === 'ur' ? 'ادائیگی کی تصدیق زیر التوا ہے' : 'Upgrade Pending Payment Verification'}
            </p>
            <p className="mt-0.5 font-mono">
              {PLANS[shopPendingRequest.requestedPlan].name} · {formatPKR(shopPendingRequest.amountPkr)} · TID: {shopPendingRequest.transactionId}
            </p>
          </div>
          <span className="font-medium">
            {lang === 'ur' ? 'تصدیق کے بعد فعال ہوگا' : 'Activates upon approval'}
          </span>
        </div>
      )}

      {/* Current Usage */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-semibold text-[#0f1d36]">{t.subscription.usageTitle}</h3>
          <span className="text-xs text-slate-500">
            {t.subscription.currentPlan}:{' '}
            <strong className="text-[#0f1d36]">
              {lang === 'ur' ? currentPlan.nameUr : currentPlan.name}
            </strong>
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
                disabled={isCurrent || busy}
                onClick={() => handleOpenCheckout(planId)}
                className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-default ${
                  isCurrent
                    ? 'bg-white/15 text-white'
                    : 'bg-[#0f1d36] text-white hover:bg-[#172a4d] disabled:opacity-60'
                }`}
              >
                {!isCurrent && planId !== 'free' && <Lock className="w-3.5 h-3.5" />}
                {isCurrent
                  ? t.subscription.activePlan
                  : planId === 'free'
                  ? lang === 'ur'
                    ? 'فری پر واپس جائیں'
                    : 'Downgrade to Free'
                  : lang === 'ur'
                  ? `ایزی پیسہ سے ادائیگی (${formatPKR(p.monthlyPricePkr)})`
                  : `Pay via Easypaisa · ${formatPKR(p.monthlyPricePkr)}`}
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

      {/* User's Payment Requests History */}
      {!loadingReqs && myRequests.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-[#0f1d36]">
              {lang === 'ur' ? 'میری ادائیگی کی درخواستیں' : 'Your Payment Requests'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-4 text-start font-medium">Shop</th>
                  <th className="py-2.5 px-3 text-start font-medium">Plan</th>
                  <th className="py-2.5 px-3 text-end font-medium">Amount</th>
                  <th className="py-2.5 px-3 text-start font-medium">Easypaisa TID</th>
                  <th className="py-2.5 px-4 text-start font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myRequests.map((req) => (
                  <tr key={req.id}>
                    <td className="py-2.5 px-4 text-[#0f1d36] font-medium">{req.shopName}</td>
                    <td className="py-2.5 px-3">{PLANS[req.requestedPlan].name}</td>
                    <td className="py-2.5 px-3 text-end font-mono tabular-nums font-num">
                      {formatPKR(req.amountPkr)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">{req.transactionId}</td>
                    <td className="py-2.5 px-4 font-medium capitalize">
                      <span
                        className={
                          req.status === 'approved'
                            ? 'text-emerald-700'
                            : req.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }
                      >
                        {req.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Admin Payment Approvals Panel (visible & authorized ONLY for verified platform admin) */}
      {isAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0f1d36]" />
              <h3 className="text-sm font-semibold text-[#0f1d36]">
                Billing Approvals (Admin · Easypaisa {EASYPAISA_PAYMENT_NUMBER})
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-500">
              {adminRequests.filter((r) => r.status === 'pending').length} pending
            </span>
          </div>
          {loadingReqs ? (
            <div className="p-6 text-center text-xs text-slate-500">{t.common.loading}</div>
          ) : adminRequests.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No Easypaisa payment submissions yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 px-4 text-start font-medium">Shop / Owner</th>
                    <th className="py-2.5 px-3 text-start font-medium">Plan</th>
                    <th className="py-2.5 px-3 text-end font-medium">Amount</th>
                    <th className="py-2.5 px-3 text-start font-medium">Sender / TID</th>
                    <th className="py-2.5 px-3 text-start font-medium">Status</th>
                    <th className="py-2.5 px-4 text-end font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adminRequests.map((req) => (
                    <tr key={req.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#0f1d36]">{req.shopName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{req.ownerEmail}</div>
                      </td>
                      <td className="py-3 px-3 font-medium">{PLANS[req.requestedPlan].name}</td>
                      <td className="py-3 px-3 text-end font-mono tabular-nums font-semibold">
                        {formatPKR(req.amountPkr)}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600">
                        <div>{req.senderAccount}</div>
                        <div className="text-[11px] text-[#0f1d36]">TID: {req.transactionId}</div>
                      </td>
                      <td className="py-3 px-3 capitalize font-medium">
                        <span
                          className={
                            req.status === 'approved'
                              ? 'text-emerald-700'
                              : req.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-end whitespace-nowrap">
                        {req.status === 'pending' ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={reviewingId === req.id}
                              onClick={() => handleAdminDecision(req, 'approved')}
                              className="px-2.5 py-1.5 bg-emerald-700 text-white text-[11px] font-medium rounded-md hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                            >
                              Approve &amp; Activate
                            </button>
                            <button
                              type="button"
                              disabled={reviewingId === req.id}
                              onClick={() => handleAdminDecision(req, 'rejected')}
                              className="px-2.5 py-1.5 border border-red-300 text-red-700 text-[11px] font-medium rounded-md hover:bg-red-50 cursor-pointer disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <p className="text-[11px] text-slate-500">
        {lang === 'ur'
          ? `تمام پیڈ پلانز کی ادائیگی ایزی پیسہ نمبر ${EASYPAISA_PAYMENT_NUMBER} پر کی جاتی ہے۔ پلان صرف ادائیگی کی تصدیق کے بعد فعال ہوتا ہے۔`
          : `All paid plan subscriptions must be paid via Easypaisa to ${EASYPAISA_PAYMENT_NUMBER}. Plans activate only after payment verification by the billing admin.`}
      </p>

      {/* Easypaisa Payment Checkout Modal */}
      {checkoutPlan && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md overflow-hidden my-6">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-700" />
                <span className="text-sm font-semibold text-[#0f1d36]">
                  {lang === 'ur' ? 'ایزی پیسہ ادائیگی' : 'Pay via Easypaisa'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPaymentProof} className="p-5 space-y-4">
              <div className="p-4 rounded-xl bg-[#0f1d36] text-white space-y-2">
                <div className="flex justify-between items-center text-xs text-slate-300">
                  <span>{lang === 'ur' ? 'منتخب پلان' : 'Selected Plan'}</span>
                  <span className="font-semibold text-white">
                    {lang === 'ur' ? checkoutPlan.nameUr : checkoutPlan.name}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-300">
                    {lang === 'ur' ? 'واجب الادا رقم' : 'Amount Due'}
                  </span>
                  <span className="text-xl font-bold font-mono tabular-nums">
                    {formatPKR(checkoutPlan.monthlyPricePkr)}
                  </span>
                </div>
                <div className="pt-3 mt-2 border-t border-white/15 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-slate-300">
                      {lang === 'ur' ? 'ایزی پیسہ اکاؤنٹ نمبر' : 'Send to Easypaisa Account'}
                    </p>
                    <p className="text-lg font-mono font-bold tracking-wide text-emerald-300">
                      {verifiedEasypaisa}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyNumber}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-xs font-medium rounded-lg cursor-pointer"
                  >
                    {copiedNum ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedNum ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>
                  {lang === 'ur'
                    ? `اپنی Easypaisa ایپ کھولیں یا *786# ڈائل کریں۔`
                    : 'Open your Easypaisa app or dial *786#.'}
                </li>
                <li>
                  {lang === 'ur'
                    ? `${formatPKR(checkoutPlan.monthlyPricePkr)} نمبر ${verifiedEasypaisa} پر بھیجیں۔`
                    : `Send exactly ${formatPKR(checkoutPlan.monthlyPricePkr)} to ${verifiedEasypaisa}.`}
                </li>
                <li>
                  {lang === 'ur'
                    ? 'نیچے اپنا نمبر اور موصول شدہ TID درج کر کے جمع کروائیں۔'
                    : 'Enter your sender number and Transaction ID (TID) below to verify.'}
                </li>
              </ol>

              {error && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === 'ur' ? 'آپ کا ایزی پیسہ نمبر' : 'Your Sender Easypaisa Number'}
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={40}
                  value={senderAccount}
                  onChange={(e) => setSenderAccount(e.target.value)}
                  placeholder="03xx-xxxxxxx"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === 'ur' ? 'ٹرانزیکشن آئی ڈی (TID)' : 'Easypaisa Transaction ID (TID)'}
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={60}
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="e.g. 29481038472"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === 'ur' ? 'اضافی نوٹ (اختیاری)' : 'Note (optional)'}
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Account title or payment time"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCheckoutPlan(null)}
                  className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#0f1d36] text-white text-xs font-semibold rounded-lg hover:bg-[#172a4d] cursor-pointer disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {lang === 'ur' ? 'تصدیق کے لیے جمع کروائیں' : 'Submit Payment Proof'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
