import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type User,
} from 'firebase/auth';
import { AlertCircle, CheckCircle2, Globe, Loader2, LogOut, Store } from 'lucide-react';
import { auth, googleProvider, parseFriendlyError } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import type { Language } from '../lib/plans';

interface AuthScreenProps {
  lang: Language;
  onToggleLang: (next: Language) => void;
  unverifiedUser?: User | null;
  onVerifiedRefresh?: () => Promise<void>;
  onSignOut?: () => Promise<void>;
}

const AUTH_IMAGE = `${import.meta.env.BASE_URL}src/assets/images/auth_modern_store_1798196264632.jpg`;

export function AuthScreen({
  lang,
  onToggleLang,
  unverifiedUser,
  onVerifiedRefresh,
  onSignOut,
}: AuthScreenProps) {
  const t = getTranslations(lang);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }
        await sendEmailVerification(cred.user);
      }
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await sendEmailVerification(unverifiedUser);
      setNotice(t.auth.verifiedSent);
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!onVerifiedRefresh) return;
    setError('');
    setBusy(true);
    try {
      await onVerifiedRefresh();
    } catch (err) {
      setError(parseFriendlyError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Visual Side Panel */}
      <div className="hidden lg:flex lg:col-span-6 relative bg-[#0f1d36] overflow-hidden items-stretch">
        {!imgFailed ? (
          <img
            src={AUTH_IMAGE}
            alt="Modern retail shop interior in Pakistan"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover opacity-85"
          />
        ) : (
          <div className="w-full h-full bg-[#0f1d36] flex items-center justify-center">
            <Store className="w-20 h-20 text-slate-600" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#081121]/95 via-[#0f1d36]/55 to-[#0f1d36]/20 flex flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white text-[#0f1d36] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">{t.appName}</span>
          </div>

          <div className="max-w-lg">
            <h1 className="text-3xl xl:text-4xl font-semibold leading-tight tracking-tight mb-4 text-balance">
              {t.auth.headline}
            </h1>
            <p className="text-sm xl:text-base text-slate-200 leading-relaxed mb-8">
              {t.auth.subheadline}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300 border-t border-white/15 pt-5">
              <span>PKR Multi-Tenant Ledger</span>
              <span aria-hidden="true">·</span>
              <span>JazzCash &amp; Easypaisa</span>
              <span aria-hidden="true">·</span>
              <span>English &amp; اردو</span>
            </div>
          </div>
        </div>
      </div>

      {/* Form Side Panel */}
      <div className="lg:col-span-6 flex flex-col min-h-screen">
        <div className="flex items-center justify-between px-6 sm:px-10 py-6">
          <div className="flex items-center gap-2.5 lg:invisible">
            <div className="w-8 h-8 rounded-lg bg-[#0f1d36] text-white flex items-center justify-center">
              <Store className="w-4 h-4" />
            </div>
            <span className="text-lg font-bold tracking-tight text-[#0f1d36]">{t.appName}</span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Language">
            <Globe className="w-3.5 h-3.5 text-slate-500 ms-1.5" aria-hidden="true" />
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'en' ? 'bg-white text-[#0f1d36] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('ur')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'ur' ? 'bg-white text-[#0f1d36] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              اردو
            </button>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 sm:px-12 pb-12">
          {unverifiedUser ? (
            <div className="w-full max-w-md">
              <div className="w-11 h-11 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center mb-5 border border-amber-200">
                <AlertCircle className="w-5 h-5" />
              </div>
              <h2 className="text-2xl font-semibold text-[#0f1d36] mb-2">{t.auth.verifyTitle}</h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-2">{t.auth.verifyDesc}</p>
              <p className="text-xs font-mono text-slate-500 mb-6">{unverifiedUser.email}</p>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              {notice && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckVerified}
                  className="w-full py-2.5 px-4 bg-[#0f1d36] text-white text-sm font-medium rounded-lg hover:bg-[#172a4d] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {t.auth.iveVerified}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResendVerification}
                  className="w-full py-2.5 px-4 bg-white border border-slate-300 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {t.auth.resendEmail}
                </button>
                <button
                  type="button"
                  onClick={() => onSignOut?.()}
                  className="w-full py-2 px-4 text-xs text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {t.common.signOut}
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-md">
              <div className="mb-8">
                <h2 className="text-2xl font-semibold text-[#0f1d36] tracking-tight mb-1.5">
                  {mode === 'login' ? t.auth.loginTab : t.auth.signupTab}
                </h2>
                <p className="text-sm text-slate-500">{t.tagline}</p>
              </div>

              {/* Google Primary Sign-In */}
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 mb-6"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                {t.auth.continueWithGoogle}
              </button>

              <div className="relative flex items-center justify-center mb-6">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-xs text-slate-400 whitespace-nowrap">{t.auth.orDivider}</span>
                <div className="border-t border-slate-200 w-full" />
              </div>

              {/* Segmented mode switch */}
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    mode === 'login' ? 'bg-white text-[#0f1d36] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.auth.loginTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError('');
                  }}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    mode === 'signup' ? 'bg-white text-[#0f1d36] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.auth.signupTab}
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {t.auth.fullName}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-[#0f1d36]"
                      placeholder="Ahmed Raza"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.auth.email}
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={200}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-[#0f1d36]"
                    placeholder="owner@myshop.pk"
                    autoComplete="email"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.auth.password}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-[#0f1d36]"
                    placeholder="••••••••"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 bg-[#0f1d36] text-white text-sm font-medium rounded-lg hover:bg-[#172a4d] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {mode === 'login' ? t.auth.signInBtn : t.auth.createAccountBtn}
                </button>
              </form>

              <p className="mt-5 text-xs text-slate-500 leading-relaxed">{t.auth.emailNote}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
