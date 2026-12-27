import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import type { TranslationCopy } from '../lib/i18n';

interface DeleteAccountModalProps {
  open: boolean;
  isGuest: boolean;
  busy: boolean;
  error: string | null;
  t: TranslationCopy;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteAccountModal({
  open,
  isGuest,
  busy,
  error,
  t,
  onClose,
  onConfirm,
}: DeleteAccountModalProps) {
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    if (!open) {
      setConfirmText('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  const expectedWord = t.deleteAccountConfirmWord;
  const isConfirmed = isGuest || confirmText.trim().toUpperCase() === expectedWord.toUpperCase();

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!busy) onClose();
            }}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full sm:max-w-md bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200/80">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 id="delete-account-title" className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                  {isGuest ? t.deleteAccountGuestTitle : t.deleteAccountTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                aria-label={t.close}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0 disabled:opacity-50"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto px-6 py-5 space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                {isGuest ? t.deleteAccountGuestWarning : t.deleteAccountWarning}
              </p>

              {!isGuest && (
                <ul className="space-y-1.5 text-sm text-slate-700 bg-rose-50/60 border border-rose-200/70 rounded-xl px-4 py-3 list-disc list-inside">
                  {t.deleteAccountItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}

              {!isGuest && (
                <div>
                  <label
                    htmlFor="delete-account-confirm-input"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {t.deleteAccountConfirmLabel}
                  </label>
                  <input
                    id="delete-account-confirm-input"
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    disabled={busy}
                    autoComplete="off"
                    placeholder={expectedWord}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-rose-600 focus:ring-2 focus:ring-rose-600/15 focus:outline-none disabled:opacity-60"
                  />
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="text-xs sm:text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
                >
                  {error}
                </p>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200/80 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => void onConfirm()}
                disabled={busy || !isConfirmed}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{busy ? t.deletingAccount : isGuest ? t.deleteAccountGuestBtn : t.deleteAccountAction}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
