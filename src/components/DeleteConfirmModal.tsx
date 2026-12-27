import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import type { TranslationCopy } from '../lib/i18n';
import type { StudyTask } from '../services/taskService';

interface DeleteConfirmModalProps {
  task: StudyTask | null;
  deleting: boolean;
  t: TranslationCopy;
  onCancel: () => void;
  onConfirm: (task: StudyTask) => Promise<void>;
}

export function DeleteConfirmModal({
  task,
  deleting,
  t,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  useEffect(() => {
    if (!task) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, deleting, onCancel]);

  return (
    <AnimatePresence>
      {task && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!deleting) onCancel();
            }}
            className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6"
          >
            <h2 id="delete-modal-title" className="text-lg font-bold text-slate-900">
              {t.deleteConfirmTitle}
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.deleteConfirmBody}</p>
            <p className="mt-3 text-sm font-semibold text-slate-900 break-words bg-[#F6F8FB] rounded-xl px-3.5 py-2.5">
              {task.title}
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onCancel}
                disabled={deleting}
                className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => void onConfirm(task)}
                disabled={deleting}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-65 whitespace-nowrap"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{deleting ? t.deleting : t.confirmDelete}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
