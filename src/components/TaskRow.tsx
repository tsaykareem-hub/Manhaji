import { motion } from 'framer-motion';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { formatDisplayDate, getTodayIso, type Language, type TranslationCopy } from '../lib/i18n';
import type { StudyTask } from '../services/taskService';

interface TaskRowProps {
  task: StudyTask;
  language: Language;
  t: TranslationCopy;
  onToggleStatus: (task: StudyTask) => void;
  onEdit: (task: StudyTask) => void;
  onRequestDelete: (task: StudyTask) => void;
  busy: boolean;
}

export function TaskRow({
  task,
  language,
  t,
  onToggleStatus,
  onEdit,
  onRequestDelete,
  busy,
}: TaskRowProps) {
  const isDone = task.status === 'done';
  const todayIso = getTodayIso();
  const isOverdue = !isDone && Boolean(task.dueDate) && task.dueDate < todayIso;
  const isToday = Boolean(task.dueDate) && task.dueDate === todayIso;

  const priorityMeta = {
    high: { label: t.priorityHigh, className: 'text-rose-700 font-medium' },
    medium: { label: t.priorityMedium, className: 'text-amber-700 font-medium' },
    low: { label: t.priorityLow, className: 'text-slate-500' },
  }[task.priority];

  const metaParts: { key: string; content: string; className?: string }[] = [];
  if (task.subject) {
    metaParts.push({ key: 'subject', content: task.subject, className: 'text-slate-600' });
  }
  if (task.dueDate) {
    const label = isToday
      ? t.todayLabel
      : isOverdue
        ? `${t.overdueLabel} · ${formatDisplayDate(task.dueDate, language)}`
        : `${t.dueLabel} ${formatDisplayDate(task.dueDate, language)}`;
    metaParts.push({
      key: 'due',
      content: label,
      className: isOverdue ? 'text-rose-700 font-medium tabular-nums' : 'text-slate-500 tabular-nums',
    });
  }
  metaParts.push({ key: 'priority', content: priorityMeta.label, className: priorityMeta.className });

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6, transition: { duration: 0.16 } }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className={`group flex items-start gap-3.5 sm:gap-4 px-4 sm:px-5 py-4 border-b border-slate-200/80 last:border-b-0 transition-colors ${
        isDone ? 'bg-[#F8FAFC]' : 'bg-white hover:bg-[#FAFBFD]'
      }`}
    >
      <button
        type="button"
        onClick={() => onToggleStatus(task)}
        disabled={busy}
        aria-label={isDone ? t.markPending : t.markComplete}
        aria-pressed={isDone}
        className={`mt-0.5 w-6 h-6 rounded-full border-[1.5px] shrink-0 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
          isDone
            ? 'bg-emerald-600 border-emerald-600 text-white'
            : 'border-slate-300 hover:border-[#1D4ED8] bg-white text-transparent'
        }`}
      >
        <motion.span
          initial={false}
          animate={{ scale: isDone ? 1 : 0.4, opacity: isDone ? 1 : 0 }}
          transition={{ duration: 0.18 }}
          className="inline-flex items-center justify-center"
        >
          <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
        </motion.span>
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mb-1">
          {metaParts.map((part, idx) => (
            <span key={part.key} className="inline-flex items-center gap-2">
              {idx > 0 && (
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
              )}
              <span className={part.className}>{part.content}</span>
            </span>
          ))}
        </div>

        <h3
          className={`text-[15px] sm:text-base font-semibold leading-snug break-words transition-colors ${
            isDone ? 'text-slate-400 line-through' : 'text-slate-900'
          }`}
        >
          {task.title}
        </h3>

        {task.notes && (
          <p
            className={`mt-1 text-sm leading-relaxed whitespace-pre-wrap break-words ${
              isDone ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            {task.notes}
          </p>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0 pt-0.5">
        <button
          type="button"
          onClick={() => onEdit(task)}
          disabled={busy}
          aria-label={t.editTask}
          title={t.editTask}
          className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer disabled:opacity-50"
        >
          <Pencil className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onRequestDelete(task)}
          disabled={busy}
          aria-label={t.deleteTask}
          title={t.deleteTask}
          className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </motion.article>
  );
}
