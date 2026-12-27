import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, X } from 'lucide-react';
import type { TranslationCopy } from '../lib/i18n';

interface PrivacyPolicyModalProps {
  open: boolean;
  t: TranslationCopy;
  onClose: () => void;
}

export function PrivacyPolicyModal({ open, t, onClose }: PrivacyPolicyModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full sm:max-w-xl bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200/80 shrink-0">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="privacy-modal-title" className="text-lg font-bold text-slate-900">
                    {t.privacyTitle}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{t.privacyUpdated}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.close}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5 text-sm leading-relaxed text-slate-700">
              <p className="text-slate-600">{t.privacyIntro}</p>

              <div className="divide-y divide-slate-200/70">
                {t.privacySections.map((section) => (
                  <section key={section.title} className="py-4 first:pt-1 last:pb-1">
                    <h3 className="text-sm font-bold text-slate-900 mb-1.5">{section.title}</h3>
                    <p className="text-sm text-slate-600 whitespace-pre-line">{section.body}</p>
                  </section>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200/80 flex justify-end shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {t.close}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
