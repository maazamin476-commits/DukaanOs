import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, Loader2, LogOut, Store } from 'lucide-react';
import { createDemoShopWithSampleData, createShop } from '../lib/db';
import { parseFriendlyError } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import type { Language } from '../lib/plans';
import type { Shop } from '../types/dukaan';

const CATEGORIES = [
  'Grocery / Kiryana',
  'Electronics & Mobile',
  'Garments & Apparel',
  'Pharmacy & Medical',
  'Cosmetics & Beauty',
  'Hardware & Paints',
  'Bakery & Confectionery',
  'General Store',
];

const CITIES = [
  'Lahore',
  'Karachi',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
];

interface OnboardingScreenProps {
  uid: string;
  lang: Language;
  onShopCreated: (shop: Shop) => void;
  onCancel?: () => void;
  onSignOut?: () => Promise<void>;
}

export function OnboardingScreen({
  uid,
  lang,
  onShopCreated,
  onCancel,
  onSignOut,
}: OnboardingScreenProps) {
  const t = getTranslations(lang);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [city, setCity] = useState(CITIES[0]);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [taxRate, setTaxRate] = useState('0');
  const [busy, setBusy] = useState<'real' | 'demo' | null>(null);
  const [error, setError] = useState('');

  const handleCreateReal = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Please enter a shop name with at least 2 characters.');
      return;
    }
    setError('');
    setBusy('real');
    try {
      const shop = await createShop(uid, {
        name,
        category,
        city,
        phone,
        address,
        taxRate: Number(taxRate) || 0,
        isDemo: false,
      });
      onShopCreated(shop);
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(null);
    }
  };

  const handleCreateDemo = async () => {
    setError('');
    setBusy('demo');
    try {
      const demoShop = await createDemoShopWithSampleData(uid);
      onShopCreated(demoShop);
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8fb] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0f1d36] text-white flex items-center justify-center">
            <Store className="w-4 h-4" />
          </div>
          <span className="text-base font-bold text-[#0f1d36]">{t.appName}</span>
        </div>
        <div className="flex items-center gap-3">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0f1d36] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.common.cancel}
            </button>
          )}
          {onSignOut && (
            <button
              type="button"
              onClick={() => onSignOut()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0f1d36] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t.common.signOut}
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <h1 className="text-2xl font-semibold text-[#0f1d36] mb-1">{t.onboarding.title}</h1>
          <p className="text-sm text-slate-500 mb-6">{t.onboarding.subtitle}</p>

          {error && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreateReal} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.onboarding.shopName}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.onboarding.shopNamePlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.onboarding.category}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.onboarding.city}
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.onboarding.phone}
                </label>
                <input
                  type="text"
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.onboarding.taxRate}
                </label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  step="0.5"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono tabular-nums"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.onboarding.address}
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Main Boulevard, Market Area"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy !== null}
              className="w-full py-2.5 px-4 bg-[#0f1d36] text-white text-sm font-medium rounded-lg hover:bg-[#172a4d] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busy === 'real' && <Loader2 className="w-4 h-4 animate-spin" />}
              {t.onboarding.createRealShop}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-600 max-w-md leading-relaxed">
              {t.onboarding.demoHelper}
            </p>
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleCreateDemo}
              className="px-4 py-2.5 border border-slate-300 bg-slate-50 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-100 transition-colors flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {busy === 'demo' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {t.onboarding.createDemoShop}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
