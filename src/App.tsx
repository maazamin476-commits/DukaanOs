import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  AlertCircle,
  BarChart3,
  Bot,
  CreditCard,
  FileText,
  Globe,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Package,
  Plus,
  Settings,
  ShoppingCart,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { AssistantView } from './components/AssistantView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpensesView } from './components/ExpensesView';
import { InventoryView } from './components/InventoryView';
import { OnboardingScreen } from './components/OnboardingScreen';
import { PosView } from './components/PosView';
import { ReportsView } from './components/ReportsView';
import { SalesView } from './components/SalesView';
import { SettingsView } from './components/SettingsView';
import { SubscriptionView } from './components/SubscriptionView';
import {
  ensureUserProfile,
  listExpenses,
  listProducts,
  listSales,
  listUserShops,
  updateUserPreferences,
} from './lib/db';
import { auth, parseFriendlyError } from './lib/firebase';
import { getTranslations } from './lib/i18n';
import type { Language } from './lib/plans';
import type { AppSection, Expense, Product, Sale, Shop } from './types/dukaan';

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [lang, setLang] = useState<Language>('en');

  const [shops, setShops] = useState<Shop[]>([]);
  const [activeShopId, setActiveShopId] = useState<string>('');
  const [loadingShops, setLoadingShops] = useState(false);
  const [creatingNewShop, setCreatingNewShop] = useState(false);

  const [section, setSection] = useState<AppSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  const t = getTranslations(lang);
  const activeShop = shops.find((s) => s.id === activeShopId) || shops[0] || null;

  // Apply RTL direction dynamically when Urdu is selected
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setEmailVerified(Boolean(fbUser?.emailVerified));
      setAuthReady(true);
      if (!fbUser) {
        setShops([]);
        setActiveShopId('');
        setProducts([]);
        setSales([]);
        setExpenses([]);
      }
    });
    return unsub;
  }, []);

  // Load user profile & isolated tenant shops once verified
  useEffect(() => {
    if (!authReady || !user || !emailVerified) return;
    let cancelled = false;
    async function boot() {
      setLoadingShops(true);
      setDataError('');
      try {
        const profile = await ensureUserProfile(
          user!.uid,
          user!.email || '',
          user!.displayName || ''
        );
        if (cancelled) return;
        if (profile.preferredLang === 'ur' || profile.preferredLang === 'en') {
          setLang(profile.preferredLang);
        }
        const ownedShops = await listUserShops(user!.uid);
        if (cancelled) return;
        setShops(ownedShops);
        if (ownedShops.length > 0) {
          const preferred = ownedShops.find((s) => s.id === profile.activeShopId);
          setActiveShopId(preferred ? preferred.id : ownedShops[0].id);
        }
      } catch (err) {
        if (!cancelled) setDataError(parseFriendlyError(err, lang));
      } finally {
        if (!cancelled) setLoadingShops(false);
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, emailVerified]);

  const loadShopData = useCallback(async () => {
    if (!user || !emailVerified || !activeShop) return;
    setLoadingData(true);
    setDataError('');
    try {
      const [prods, sls, exps] = await Promise.all([
        listProducts(activeShop.id, user.uid),
        listSales(activeShop.id, user.uid),
        listExpenses(activeShop.id, user.uid),
      ]);
      setProducts(prods);
      setSales(sls);
      setExpenses(exps);
    } catch (err) {
      setDataError(parseFriendlyError(err, lang));
    } finally {
      setLoadingData(false);
    }
  }, [user, emailVerified, activeShop?.id, lang]);

  useEffect(() => {
    if (activeShop && emailVerified) {
      void loadShopData();
    }
  }, [activeShop?.id, emailVerified, loadShopData]);

  const handleToggleLang = (next: Language) => {
    setLang(next);
    if (user && emailVerified) {
      void updateUserPreferences(user.uid, { preferredLang: next }).catch(() => {});
    }
  };

  const handleSelectShop = (shopId: string) => {
    setActiveShopId(shopId);
    setSection('dashboard');
    setMobileMenuOpen(false);
    if (user && emailVerified) {
      void updateUserPreferences(user.uid, { activeShopId: shopId }).catch(() => {});
    }
  };

  const handleShopCreated = (shop: Shop) => {
    setShops((prev) => [...prev, shop]);
    setActiveShopId(shop.id);
    setCreatingNewShop(false);
    setSection('dashboard');
  };

  const handleShopUpdated = (patch: Partial<Shop>) => {
    if (!activeShop) return;
    setShops((prev) => prev.map((s) => (s.id === activeShop.id ? { ...s, ...patch } : s)));
  };

  const handleShopDeleted = (shopId: string) => {
    const remaining = shops.filter((s) => s.id !== shopId);
    setShops(remaining);
    setActiveShopId(remaining[0]?.id || '');
    setProducts([]);
    setSales([]);
    setExpenses([]);
    setSection('dashboard');
  };

  const handleVerifiedRefresh = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setUser(auth.currentUser);
    setEmailVerified(Boolean(auth.currentUser.emailVerified));
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  // Boot spinner
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f6f8fb] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0f1d36]" />
      </div>
    );
  }

  // Auth gate
  if (!user) {
    return <AuthScreen lang={lang} onToggleLang={handleToggleLang} />;
  }

  // Email verification gate
  if (!emailVerified) {
    return (
      <AuthScreen
        lang={lang}
        onToggleLang={handleToggleLang}
        unverifiedUser={user}
        onVerifiedRefresh={handleVerifiedRefresh}
        onSignOut={handleSignOut}
      />
    );
  }

  // Loading user's shops
  if (loadingShops) {
    return (
      <div className="min-h-screen bg-[#f6f8fb] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#0f1d36]" />
        <p className="text-xs text-slate-600">{t.common.loading}</p>
      </div>
    );
  }

  // First-shop or new-shop onboarding
  if (shops.length === 0 || creatingNewShop || !activeShop) {
    return (
      <OnboardingScreen
        uid={user.uid}
        lang={lang}
        onShopCreated={handleShopCreated}
        onCancel={shops.length > 0 ? () => setCreatingNewShop(false) : undefined}
        onSignOut={handleSignOut}
      />
    );
  }

  const navItems: Array<{ id: AppSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'pos', label: t.nav.pos, icon: ShoppingCart },
    { id: 'inventory', label: t.nav.inventory, icon: Package },
    { id: 'sales', label: t.nav.sales, icon: FileText },
    { id: 'expenses', label: t.nav.expenses, icon: Wallet },
    { id: 'reports', label: t.nav.reports, icon: BarChart3 },
    { id: 'assistant', label: t.nav.assistant, icon: Bot },
    { id: 'subscription', label: t.nav.subscription, icon: CreditCard },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0f1d36] text-white w-64">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white text-[#0f1d36] flex items-center justify-center shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <span className="text-base font-bold tracking-tight truncate">{t.appName}</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-300 hover:text-white cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Shop Switcher */}
      <div className="px-4 py-4 border-b border-white/10 space-y-2">
        <select
          value={activeShop.id}
          onChange={(e) => handleSelectShop(e.target.value)}
          aria-label={t.common.switchShop}
          className="w-full px-3 py-2 text-xs font-medium bg-white/10 border border-white/15 rounded-lg text-white cursor-pointer"
        >
          {shops.map((s) => (
            <option key={s.id} value={s.id} className="text-slate-900 bg-white">
              {s.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setCreatingNewShop(true);
            setMobileMenuOpen(false);
          }}
          className="w-full px-3 py-1.5 text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/10 rounded-md flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {t.common.newShop}
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white text-[#0f1d36]'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="px-4 py-4 border-t border-white/10 space-y-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-white truncate">
            {user.displayName || user.email}
          </p>
          <p className="text-[11px] text-slate-400 truncate font-mono">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          {t.common.signOut}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f8fb] text-[#0f1d36]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div className="relative z-50 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-[#0f1d36] truncate">
                {activeShop.name}
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {activeShop.city} · {activeShop.currency}
                {activeShop.isDemo ? ` · ${t.demoBadge}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <Globe className="w-3.5 h-3.5 text-slate-500 ms-1.5 hidden sm:block" aria-hidden="true" />
              <button
                type="button"
                onClick={() => handleToggleLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  lang === 'en' ? 'bg-white text-[#0f1d36] shadow-xs' : 'text-slate-600'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleToggleLang('ur')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  lang === 'ur' ? 'bg-white text-[#0f1d36] shadow-xs' : 'text-slate-600'
                }`}
              >
                اردو
              </button>
            </div>
          </div>
        </header>

        {/* Clearly Labelled Demo Banner */}
        {activeShop.isDemo && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 no-print">
            <span>{t.demoBanner}</span>
            <button
              type="button"
              onClick={() => setCreatingNewShop(true)}
              className="font-semibold underline whitespace-nowrap cursor-pointer"
            >
              {t.common.newShop}
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {dataError && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{dataError}</span>
              </div>
              <button
                type="button"
                onClick={() => loadShopData()}
                className="font-semibold underline whitespace-nowrap cursor-pointer"
              >
                {t.common.retry}
              </button>
            </div>
          )}

          {section === 'dashboard' && (
            <DashboardView
              lang={lang}
              products={products}
              sales={sales}
              expenses={expenses}
              loading={loadingData}
              onNavigate={setSection}
            />
          )}

          {section === 'pos' && (
            <PosView
              shop={activeShop}
              uid={user.uid}
              lang={lang}
              products={products}
              sales={sales}
              onRefresh={loadShopData}
              onGoUpgrade={() => setSection('subscription')}
            />
          )}

          {section === 'inventory' && (
            <InventoryView
              shop={activeShop}
              uid={user.uid}
              lang={lang}
              products={products}
              loading={loadingData}
              onRefresh={loadShopData}
              onGoUpgrade={() => setSection('subscription')}
            />
          )}

          {section === 'sales' && (
            <SalesView
              shop={activeShop}
              uid={user.uid}
              lang={lang}
              sales={sales}
              loading={loadingData}
              onRefresh={loadShopData}
              onGoUpgrade={() => setSection('subscription')}
            />
          )}

          {section === 'expenses' && (
            <ExpensesView
              shop={activeShop}
              uid={user.uid}
              lang={lang}
              expenses={expenses}
              loading={loadingData}
              onRefresh={loadShopData}
            />
          )}

          {section === 'reports' && (
            <ReportsView
              shop={activeShop}
              uid={user.uid}
              lang={lang}
              sales={sales}
              expenses={expenses}
              onGoUpgrade={() => setSection('subscription')}
            />
          )}

          {section === 'assistant' && (
            <AssistantView
              shop={activeShop}
              uid={user.uid}
              lang={lang}
              products={products}
              sales={sales}
              expenses={expenses}
              onShopUpdated={handleShopUpdated}
              onGoUpgrade={() => setSection('subscription')}
            />
          )}

          {section === 'subscription' && (
            <SubscriptionView
              shop={activeShop}
              uid={user.uid}
              userEmail={user.email || ''}
              lang={lang}
              products={products}
              sales={sales}
              onShopUpdated={handleShopUpdated}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              shop={activeShop}
              lang={lang}
              onChangeLang={handleToggleLang}
              onShopUpdated={handleShopUpdated}
              onShopDeleted={handleShopDeleted}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
