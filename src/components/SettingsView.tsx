import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Trash2 } from 'lucide-react';
import { deleteShopDoc, updateShopProfile } from '../lib/db';
import { parseFriendlyError } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import type { Language } from '../lib/plans';
import type { Shop } from '../types/dukaan';

interface SettingsViewProps {
  shop: Shop;
  lang: Language;
  onChangeLang: (next: Language) => void;
  onShopUpdated: (patch: Partial<Shop>) => void;
  onShopDeleted: (shopId: string) => void;
}

export function SettingsView({
  shop,
  lang,
  onChangeLang,
  onShopUpdated,
  onShopDeleted,
}: SettingsViewProps) {
  const t = getTranslations(lang);
  const [name, setName] = useState(shop.name);
  const [category, setCategory] = useState(shop.category);
  const [city, setCity] = useState(shop.city);
  const [phone, setPhone] = useState(shop.phone || '');
  const [address, setAddress] = useState(shop.address || '');
  const [taxRate, setTaxRate] = useState(String(shop.taxRate));
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const tax = Math.min(30, Math.max(0, Number(taxRate) || 0));
      await updateShopProfile(shop.id, { name, category, city, phone, address, taxRate: tax });
      onShopUpdated({ name, category, city, phone, address, taxRate: tax });
      setNotice(t.settings.savedToast);
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteShop = async () => {
    setBusy(true);
    setError('');
    try {
      await deleteShopDoc(shop.id);
      onShopDeleted(shop.id);
    } catch (err) {
      setError(parseFriendlyError(err, lang));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h2 className="text-lg font-semibold text-[#0f1d36]">{t.settings.title}</h2>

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

      {/* Profile Form */}
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#0f1d36]">{t.settings.shopDetails}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.onboarding.shopName}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.onboarding.category}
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
              {t.onboarding.city}
            </label>
            <input
              type="text"
              required
              maxLength={60}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.onboarding.phone}
            </label>
            <input
              type="text"
              maxLength={30}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.onboarding.taxRate}
            </label>
            <input
              type="number"
              min={0}
              max={30}
              step="0.5"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.onboarding.address}
            </label>
            <input
              type="text"
              maxLength={200}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0f1d36] text-white text-xs font-medium rounded-lg hover:bg-[#172a4d] cursor-pointer disabled:opacity-60"
        >
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {t.settings.saveChanges}
        </button>
      </form>

      {/* Language Preference */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#0f1d36]">{t.settings.languagePref}</h3>
          <p className="text-xs text-slate-500 mt-0.5">English / اردو (RTL)</p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => onChangeLang('en')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              lang === 'en' ? 'bg-white text-[#0f1d36] shadow-xs' : 'text-slate-600'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('ur')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              lang === 'ur' ? 'bg-white text-[#0f1d36] shadow-xs' : 'text-slate-600'
            }`}
          >
            اردو
          </button>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="bg-white border border-red-200 rounded-xl p-6 space-y-3">
        <h3 className="text-sm font-semibold text-red-800">{t.settings.dangerZone}</h3>
        <p className="text-xs text-slate-600">{t.settings.deleteShopWarn}</p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-red-300 text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.settings.deleteShop}
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleDeleteShop}
              className="px-3.5 py-2 text-xs font-medium bg-red-700 text-white rounded-lg hover:bg-red-800 cursor-pointer disabled:opacity-60"
            >
              {t.common.confirm}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {t.common.cancel}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
