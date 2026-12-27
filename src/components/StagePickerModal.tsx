import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Check, GraduationCap, Library, Loader2, School, X } from 'lucide-react';
import type { Language, TranslationCopy } from '../lib/i18n';
import type { EducationStage } from '../lib/validation';
import { LanguageToggle } from './LanguageToggle';

interface StagePickerProps {
  mode: 'onboarding' | 'modal';
  open?: boolean;
  initialStage: EducationStage | '';
  language: Language;
  t: TranslationCopy;
  onLanguageChange?: (lang: Language) => void;
  onSelect: (stage: EducationStage) => Promise<void>;
  onClose?: () => void;
}

const STAGES: { id: EducationStage; icon: typeof BookOpen }[] = [
  { id: 'primary', icon: BookOpen },
  { id: 'middle', icon: School },
  { id: 'secondary', icon: Library },
  { id: 'university', icon: GraduationCap },
];

export function StagePicker({
  mode,
  open = true,
  initialStage,
  language,
  t,
  onLanguageChange,
  onSelect,
  onClose,
}: StagePickerProps) {
  const [selected, setSelected] = useState<EducationStage>(initialStage || 'secondary');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSelected(initialStage || 'secondary');
      setSaving(false);
    }
  }, [open, initialStage]);

  useEffect(() => {
    if (mode !== 'modal' || !open || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, open, onClose, saving]);

  const handleConfirm = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSelect(selected);
      if (mode === 'modal' && onClose) onClose();
    } finally {
      setSaving(false);
    }
  };

  const gridContent = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      {STAGES.map(({ id, icon: Icon }) => {
        const active = selected === id;
        return (
          <motion.button
            key={id}
            type="button"
            onClick={() => setSelected(id)}
            whileTap={{ scale: 0.99 }}
            aria-pressed={active}
            className={`relative text-start p-5 rounded-2xl border transition-colors cursor-pointer flex flex-col gap-2.5 ${
              active
                ? 'border-[#1D4ED8] bg-[#EFF6FF]/65'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span
                className={`w-10 h-10 rounded-xl inline-flex items-center justify-center transition-colors ${
                  active ? 'bg-[#1D4ED8] text-white' : 'bg-[#EFF3F8] text-slate-600'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
              <span
                className={`w-5 h-5 rounded-full border-[1.5px] inline-flex items-center justify-center transition-colors ${
                  active
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                    : 'border-slate-300 bg-white text-transparent'
                }`}
              >
                <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
              </span>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.stageNames[id]}</h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                {t.stageDescriptions[id]}
              </p>
            </div>
          </motion.button>
        );
      })}
    </div>
  );

  if (mode === 'onboarding') {
    return (
      <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-slate-900">
        <header className="w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
          <div className="max-w-4xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
            <span className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              {t.brand}
            </span>
            {onLanguageChange && (
              <LanguageToggle language={language} onChange={onLanguageChange} />
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 flex flex-col justify-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          >
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              {t.stagePickerTitle}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              {t.stagePickerSubtitle}
            </p>

            <div className="mt-8">{gridContent}</div>

            <div className="mt-8 flex items-center justify-end">
              <button
                type="button"
                onClick={() => void handleConfirm()}
                disabled={saving}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm sm:text-base font-semibold transition-colors cursor-pointer disabled:opacity-65 whitespace-nowrap"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{saving ? t.stageSaving : t.stageSaveBtn}</span>
              </button>
            </div>
          </motion.div>
        </main>
      </div>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stage-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!saving && onClose) onClose();
            }}
            className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full sm:max-w-xl bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-slate-200/80">
              <div>
                <h2 id="stage-modal-title" className="text-lg font-bold text-slate-900">
                  {t.stagePickerTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{t.stagePickerSubtitle}</p>
              </div>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  aria-label={t.close}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="p-6">
              {gridContent}

              <div className="mt-6 flex items-center justify-end gap-3">
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.cancel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleConfirm()}
                  disabled={saving}
                  className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-65 whitespace-nowrap"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{saving ? t.stageSaving : t.stageSaveBtn}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
