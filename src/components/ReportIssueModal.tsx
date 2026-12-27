import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Copy, Loader2, MessageSquareWarning, X } from 'lucide-react';
import { getRecentErrorCodeSummary } from '../lib/errorLogger';
import type { Language, TranslationCopy } from '../lib/i18n';
import {
  REPORT_CONSTRAINTS,
  validateIssueReportInput,
  type IssueCategory,
  type IssuePage,
  type IssueReportInput,
} from '../lib/validation';

interface ReportIssueModalProps {
  open: boolean;
  isGuest: boolean;
  defaultPage: IssuePage;
  language: Language;
  t: TranslationCopy;
  onClose: () => void;
  onSubmitCloud: (input: IssueReportInput, errorCode: string) => Promise<void>;
  onNotify: (message: string, tone?: 'neutral' | 'error') => void;
}

export function ReportIssueModal({
  open,
  isGuest,
  defaultPage,
  language,
  t,
  onClose,
  onSubmitCloud,
  onNotify,
}: ReportIssueModalProps) {
  const [category, setCategory] = useState<IssueCategory>('bug');
  const [page, setPage] = useState<IssuePage>(defaultPage);
  const [description, setDescription] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setCategory('bug');
      setPage(defaultPage);
      setDescription('');
      setIncludeDiagnostics(true);
      setError(null);
      setSubmitted(false);
    }
  }, [open, defaultPage]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  const errorCode = getRecentErrorCodeSummary();

  const handleCopyReport = async (sanitized: IssueReportInput) => {
    const lines = [
      `[${t.brand}] ${t.reportCategories[sanitized.category]}`,
      `${t.reportPageLabel}: ${t.reportPages[sanitized.page]}`,
      `Language: ${language}`,
      sanitized.includeDiagnostics && errorCode ? `Code: ${errorCode}` : '',
      '',
      sanitized.description,
    ].filter((line, idx) => line !== '' || idx === 4);

    try {
      await navigator.clipboard.writeText(lines.join('\n').trim());
      onNotify(t.toastReportCopied, 'neutral');
    } catch {
      setError(t.errorReportFailed);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const check = validateIssueReportInput(
      { category, page, description, includeDiagnostics },
      t
    );
    if (!check.valid || !check.sanitized) {
      setError(check.error ?? t.errorReportTooShort);
      return;
    }

    if (isGuest) {
      await handleCopyReport(check.sanitized);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitCloud(check.sanitized, errorCode);
      setSubmitted(true);
    } catch (err) {
      const msg = err instanceof Error && err.message === 'rate-limited'
        ? t.errorRateLimit
        : t.errorReportFailed;
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-issue-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!submitting) onClose();
            }}
            className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full sm:max-w-lg bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200/80 shrink-0">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0 mt-0.5">
                  <MessageSquareWarning className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="report-issue-title" className="text-lg font-bold text-slate-900">
                    {t.reportTitle}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{t.reportSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label={t.close}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {submitted ? (
              <div className="px-6 py-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{t.reportSuccessTitle}</h3>
                <p className="text-sm text-slate-600 max-w-xs mx-auto">{t.reportSuccessBody}</p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-3 min-h-[40px] px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {t.close}
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col flex-1 min-h-0">
                <div className="overflow-y-auto px-6 py-5 space-y-4">
                  {isGuest && (
                    <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200/80 rounded-xl px-3.5 py-2.5 leading-relaxed">
                      {t.reportGuestNotice}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="report-category"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        {t.reportCategoryLabel}
                      </label>
                      <select
                        id="report-category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value as IssueCategory)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none"
                      >
                        {REPORT_CONSTRAINTS.allowedCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {t.reportCategories[cat]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="report-page"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        {t.reportPageLabel}
                      </label>
                      <select
                        id="report-page"
                        value={page}
                        onChange={(e) => setPage(e.target.value as IssuePage)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none"
                      >
                        {REPORT_CONSTRAINTS.allowedPages.map((pg) => (
                          <option key={pg} value={pg}>
                            {t.reportPages[pg]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="report-description"
                        className="text-xs font-semibold text-slate-700"
                      >
                        {t.reportDescriptionLabel}
                      </label>
                      <span className="text-[11px] font-data text-slate-400">
                        {description.length}/{REPORT_CONSTRAINTS.descriptionMaxLength}
                      </span>
                    </div>
                    <textarea
                      id="report-description"
                      rows={4}
                      maxLength={REPORT_CONSTRAINTS.descriptionMaxLength}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t.reportDescriptionPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none resize-none"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeDiagnostics}
                      onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]/30"
                    />
                    <span className="text-xs text-slate-600 leading-relaxed">
                      <span className="font-medium text-slate-800 block">
                        {t.reportIncludeDiagnostics}
                      </span>
                      <span>{t.reportDiagnosticsHint}</span>
                    </span>
                  </label>

                  {error && (
                    <p
                      role="alert"
                      className="text-xs sm:text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
                    >
                      {error}
                    </p>
                  )}
                </div>

                <div className="px-6 py-4 border-t border-slate-200/80 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={submitting}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : isGuest ? (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    ) : null}
                    <span>
                      {submitting
                        ? t.reportSubmitting
                        : isGuest
                        ? t.reportCopyBtn
                        : t.reportSubmitBtn}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
