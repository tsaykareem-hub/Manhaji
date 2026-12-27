import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Loader2, X } from 'lucide-react';
import type { TaskPriority, TranslationCopy } from '../lib/i18n';
import { TASK_CONSTRAINTS, validateTaskInput, type TaskFormInput } from '../lib/validation';
import type { StudyTask } from '../services/taskService';

interface TaskModalProps {
  open: boolean;
  editingTask: StudyTask | null;
  subjectSuggestions: string[];
  t: TranslationCopy;
  onClose: () => void;
  onSubmit: (input: TaskFormInput, existingTask: StudyTask | null) => Promise<void>;
}

const PRIORITY_OPTIONS: TaskPriority[] = ['low', 'medium', 'high'];

export function TaskModal({
  open,
  editingTask,
  subjectSuggestions,
  t,
  onClose,
  onSubmit,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(editingTask?.title ?? '');
    setSubject(editingTask?.subject ?? '');
    setDueDate(editingTask?.dueDate ?? '');
    setPriority(editingTask?.priority ?? 'medium');
    setNotes(editingTask?.notes ?? '');
    setError(null);
    setSubmitting(false);
  }, [open, editingTask]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, submitting]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const result = validateTaskInput({ title, subject, notes, dueDate, priority }, t);
    if (!result.valid || !result.sanitized) {
      setError(result.error ?? t.errorSaveFailed);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(result.sanitized, editingTask);
      onClose();
    } catch {
      setError(t.errorSaveFailed);
    } finally {
      setSubmitting(false);
    }
  };

  const priorityLabel = (level: TaskPriority) => {
    if (level === 'high') return t.priorityHigh;
    if (level === 'low') return t.priorityLow;
    return t.priorityMedium;
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-heading"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              if (!submitting) onClose();
            }}
            className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full sm:max-w-lg bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-slate-200/80">
              <h2 id="task-modal-heading" className="text-lg font-bold text-slate-900">
                {editingTask ? t.modalEditTitle : t.modalCreateTitle}
              </h2>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label={t.close}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="task-title" className="text-sm font-medium text-slate-800">
                    {t.fieldTitle}
                  </label>
                  <span className="text-xs text-slate-400 font-data">
                    {title.length}/{TASK_CONSTRAINTS.titleMaxLength}
                  </span>
                </div>
                <input
                  id="task-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={TASK_CONSTRAINTS.titleMaxLength}
                  placeholder={t.fieldTitlePlaceholder}
                  autoFocus
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="task-subject" className="text-sm font-medium text-slate-800">
                    {t.fieldSubject}
                  </label>
                  <span className="text-xs text-slate-400 font-data">
                    {subject.length}/{TASK_CONSTRAINTS.subjectMaxLength}
                  </span>
                </div>
                <input
                  id="task-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={TASK_CONSTRAINTS.subjectMaxLength}
                  placeholder={t.fieldSubjectPlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {subjectSuggestions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setSubject(item)}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        subject === item
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] font-medium'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="task-due-date" className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.fieldDueDate}
                  </label>
                  <input
                    id="task-due-date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-data focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <span className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.fieldPriority}
                  </span>
                  <div className="grid grid-cols-3 p-1 rounded-xl bg-[#EFF3F8] border border-slate-200/80 min-h-[44px]">
                    {PRIORITY_OPTIONS.map((level) => {
                      const active = priority === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setPriority(level)}
                          aria-pressed={active}
                          className={`text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          {priorityLabel(level)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="task-notes" className="text-sm font-medium text-slate-800">
                    {t.fieldNotes}
                  </label>
                  <span className="text-xs text-slate-400 font-data">
                    {notes.length}/{TASK_CONSTRAINTS.notesMaxLength}
                  </span>
                </div>
                <textarea
                  id="task-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={TASK_CONSTRAINTS.notesMaxLength}
                  placeholder={t.fieldNotesPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 text-sm leading-relaxed focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors resize-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-65 whitespace-nowrap"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {submitting ? t.savingTask : editingTask ? t.saveTask : t.createTaskBtn}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
