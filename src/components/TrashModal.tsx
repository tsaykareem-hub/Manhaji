import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, RotateCcw, Trash2, X } from 'lucide-react';
import type { TranslationCopy } from '../lib/i18n';
import type { ExamReminder, ScheduleBlock, StudyTask } from '../services/taskService';

export type TrashItemKind = 'task' | 'schedule' | 'exam';

interface TrashModalProps {
  open: boolean;
  deletedTasks: StudyTask[];
  deletedBlocks: ScheduleBlock[];
  deletedExams: ExamReminder[];
  t: TranslationCopy;
  onClose: () => void;
  onRestore: (kind: TrashItemKind, id: string) => Promise<void>;
  onPermanentDelete: (kind: TrashItemKind, id: string) => Promise<void>;
}

interface UnifiedTrashItem {
  kind: TrashItemKind;
  id: string;
  title: string;
  subtitle: string;
  typeLabel: string;
}

export function TrashModal({
  open,
  deletedTasks,
  deletedBlocks,
  deletedExams,
  t,
  onClose,
  onRestore,
  onPermanentDelete,
}: TrashModalProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmKey(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyKey) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busyKey, onClose]);

  const items: UnifiedTrashItem[] = [
    ...deletedTasks.map((item) => ({
      kind: 'task' as const,
      id: item.id,
      title: item.title,
      subtitle: item.subject || item.dueDate || '',
      typeLabel: t.trashTypeTask,
    })),
    ...deletedBlocks.map((item) => ({
      kind: 'schedule' as const,
      id: item.id,
      title: item.title,
      subtitle: `${t.dayNames[item.dayOfWeek] ?? ''} · ${item.startTime}–${item.endTime}`,
      typeLabel: t.trashTypeSession,
    })),
    ...deletedExams.map((item) => ({
      kind: 'exam' as const,
      id: item.id,
      title: item.title,
      subtitle: [item.subject, item.examDate].filter(Boolean).join(' · '),
      typeLabel: t.trashTypeExam,
    })),
  ];

  const handleRestore = async (item: UnifiedTrashItem) => {
    const key = `${item.kind}:${item.id}`;
    if (busyKey) return;
    setBusyKey(key);
    try {
      await onRestore(item.kind, item.id);
      if (confirmKey === key) setConfirmKey(null);
    } finally {
      setBusyKey(null);
    }
  };

  const handlePermanent = async (item: UnifiedTrashItem) => {
    const key = `${item.kind}:${item.id}`;
    if (busyKey) return;
    setBusyKey(key);
    try {
      await onPermanentDelete(item.kind, item.id);
      setConfirmKey(null);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="trash-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!busyKey) onClose();
            }}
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
              <div>
                <h2 id="trash-modal-title" className="text-lg font-bold text-slate-900">
                  {t.trashModalTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{t.trashModalSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={Boolean(busyKey)}
                aria-label={t.close}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              {items.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <p className="text-base font-semibold text-slate-800">{t.trashEmptyTitle}</p>
                  <p className="mt-1.5 text-sm text-slate-500 max-w-xs mx-auto">
                    {t.trashEmptyBody}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-200/80">
                  {items.map((item) => {
                    const key = `${item.kind}:${item.id}`;
                    const isBusy = busyKey === key;
                    const confirming = confirmKey === key;
                    return (
                      <li key={key} className="px-6 py-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-500">
                              <span className="font-medium text-slate-700">{item.typeLabel}</span>
                              {item.subtitle && (
                                <>
                                  <span aria-hidden="true" className="mx-1.5 text-slate-300">
                                    ·
                                  </span>
                                  <span className="tabular-nums">{item.subtitle}</span>
                                </>
                              )}
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-slate-900 break-words">
                              {item.title}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleRestore(item)}
                              disabled={Boolean(busyKey)}
                              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>{t.restoreItem}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmKey(confirming ? null : key)}
                              disabled={Boolean(busyKey)}
                              aria-label={t.deletePermanently}
                              title={t.deletePermanently}
                              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {confirming && (
                          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200/80">
                            <p className="text-xs text-rose-800">{t.confirmPermanentDelete}</p>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setConfirmKey(null)}
                                className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                {t.cancel}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handlePermanent(item)}
                                disabled={Boolean(busyKey)}
                                className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                              >
                                {t.deletePermanently}
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
