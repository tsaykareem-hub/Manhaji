import { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, BookOpen, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import type { Language, TranslationCopy } from '../lib/i18n';
import { LanguageToggle } from './LanguageToggle';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthViewProps {
  language: Language;
  t: TranslationCopy;
  onLanguageChange: (lang: Language) => void;
  onGoogleSignIn: () => Promise<void>;
  onGuestEnter: () => void;
  signingIn: boolean;
  authError: string | null;
  statusNotice?: string | null;
}

const HERO_IMAGE_SRC = '/src/assets/images/study_desk_hero_1798373661779.jpg';

export function AuthView({
  language,
  t,
  onLanguageChange,
  onGoogleSignIn,
  onGuestEnter,
  signingIn,
  authError,
  statusNotice,
}: AuthViewProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-slate-900">
      <header className="w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            {t.brand}
          </span>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <PWAInstallButton t={t} />
            <LanguageToggle language={language} onChange={onLanguageChange} />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-16 lg:py-20 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <motion.section
            key={`auth-copy-${language}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center py-2"
          >
            <p className="text-sm font-medium text-[#1D4ED8] mb-4">{t.tagline}</p>

            <h1 className="text-[clamp(2rem,3.6vw,3.15rem)] font-bold leading-[1.18] tracking-tight text-slate-900 [text-wrap:balance]">
              {t.heroTitle}
            </h1>

            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              {t.heroSubtitle}
            </p>

            <div className="mt-9 flex flex-col items-start gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
                <motion.button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={signingIn}
                  whileTap={{ scale: 0.985 }}
                  className="min-h-[48px] inline-flex items-center justify-center gap-3 px-6 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-sm sm:text-base font-semibold transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  {signingIn ? (
                    <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" aria-hidden="true" />
                  ) : (
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                  )}
                  <span>{signingIn ? t.signingIn : t.signInGoogle}</span>
                </motion.button>

                <motion.button
                  type="button"
                  onClick={onGuestEnter}
                  disabled={signingIn}
                  whileTap={{ scale: 0.985 }}
                  className="min-h-[48px] inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-65 whitespace-nowrap shrink-0"
                >
                  {t.continueAsGuest}
                </motion.button>
              </div>

              {authError && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                  className="w-full max-w-md flex items-start gap-2.5 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{authError}</span>
                </motion.div>
              )}

              {statusNotice && !authError && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="status"
                  className="w-full max-w-md flex items-start gap-2.5 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm"
                >
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>{statusNotice}</span>
                </motion.div>
              )}

              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-md">
                {t.guestHint}
              </p>
            </div>
          </motion.section>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.52, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200/80 bg-white min-h-[280px] sm:min-h-[380px] lg:min-h-[440px]"
          >
            {imageFailed ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#EFF6FF] via-white to-[#F1F5F9]">
                <BookOpen className="w-12 h-12 text-[#1D4ED8]/70 mb-4" aria-hidden="true" />
                <p className="text-lg font-semibold text-slate-800">{t.brand}</p>
                <p className="text-sm text-slate-500 mt-1">{t.tagline}</p>
              </div>
            ) : (
              <img
                src={HERO_IMAGE_SRC}
                alt={t.heroImageAlt}
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
              />
            )}
          </motion.div>
        </div>

        <motion.section
          key={`auth-pillars-${language}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="mt-14 pt-10 border-t border-slate-200/80 grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t.pillarOneTitle}</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.pillarOneBody}</p>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t.pillarTwoTitle}</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.pillarTwoBody}</p>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t.pillarThreeTitle}</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.pillarThreeBody}</p>
          </div>
        </motion.section>
      </main>

      <footer className="w-full border-t border-slate-200/80 py-6">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>{t.footerCopyright}</span>
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#1D4ED8] font-medium transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.privacyLink}</span>
          </button>
        </div>
      </footer>

      <PrivacyPolicyModal open={privacyOpen} t={t} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}
