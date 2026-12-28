import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { TranslationCopy } from '../lib/i18n';

interface PWAInstallButtonProps {
  t: TranslationCopy;
}

export function PWAInstallButton({ t }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showIOSGuide]);

  // Never show the install button once running inside an installed standalone app
  if (isInstalled) {
    return null;
  }

  // Only show when native install prompt is available or on iOS Safari
  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={t.installAppBtn}
        title={t.installAppBtn}
        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-[#BFDBFE] text-slate-700 hover:text-[#1D4ED8] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">{t.installAppBtn}</span>
      </button>

      <AnimatePresence>
        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowIOSGuide(false)}
              className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full sm:max-w-md bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl overflow-hidden"
            >
              <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200/80">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0 mt-0.5">
                    <Smartphone className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 id="ios-install-title" className="text-base sm:text-lg font-bold text-slate-900">
                      {t.iosInstallTitle}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">{t.iosInstallSubtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t.close}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <ol className="px-6 py-5 space-y-4 text-sm text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold font-data flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div className="flex items-center gap-2 leading-relaxed">
                    <span>{t.iosInstallStep1}</span>
                    <Share className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold font-data flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="flex items-center gap-2 leading-relaxed">
                    <span>{t.iosInstallStep2}</span>
                    <PlusSquare className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold font-data flex items-center justify-center shrink-0">
                    3
                  </span>
                  <p className="leading-relaxed">{t.iosInstallStep3}</p>
                </li>
              </ol>

              <div className="px-6 py-4 border-t border-slate-200/80 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {t.close}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
