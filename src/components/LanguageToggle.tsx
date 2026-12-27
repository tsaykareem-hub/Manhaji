import { motion } from 'framer-motion';
import type { Language } from '../lib/i18n';

interface LanguageToggleProps {
  language: Language;
  onChange: (lang: Language) => void;
}

export function LanguageToggle({ language, onChange }: LanguageToggleProps) {
  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex items-center p-1 rounded-lg bg-[#EFF3F8] border border-slate-200/80 shrink-0"
    >
      <button
        type="button"
        onClick={() => onChange('ar')}
        aria-pressed={language === 'ar'}
        className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[32px] ${
          language === 'ar' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
        }`}
      >
        {language === 'ar' && (
          <motion.span
            layoutId="lang-toggle-indicator"
            transition={{ type: 'spring', stiffness: 460, damping: 36 }}
            className="absolute inset-0 bg-white rounded-md shadow-xs"
          />
        )}
        <span className="relative z-10">العربية</span>
      </button>

      <button
        type="button"
        onClick={() => onChange('en')}
        aria-pressed={language === 'en'}
        className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[32px] ${
          language === 'en' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
        }`}
      >
        {language === 'en' && (
          <motion.span
            layoutId="lang-toggle-indicator"
            transition={{ type: 'spring', stiffness: 460, damping: 36 }}
            className="absolute inset-0 bg-white rounded-md shadow-xs"
          />
        )}
        <span className="relative z-10">EN</span>
      </button>
    </div>
  );
}
