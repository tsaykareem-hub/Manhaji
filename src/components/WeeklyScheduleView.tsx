import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Clock, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { TranslationCopy } from '../lib/i18n';
import {
  SCHEDULE_CONSTRAINTS,
  validateScheduleInput,
  type ScheduleFormInput,
} from '../lib/validation';
import type { ScheduleBlock } from '../services/taskService';

interface WeeklyScheduleViewProps {
  blocks: ScheduleBlock[];
  subjectSuggestions: string[];
  t: TranslationCopy;
  onSaveBlock: (input: ScheduleFormInput, existing: ScheduleBlock | null) => Promise<void>;
  onDeleteBlock: (blockId: string) => Promise<void>;
}

export function WeeklyScheduleView({
  blocks,
  subjectSuggestions,
  t,
  onSaveBlock,
  onDeleteBlock,
}: WeeklyScheduleViewProps) {
  const todayIndex = new Date().getDay();
  const [selectedDay, setSelectedDay] = useState<number>(todayIndex);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<ScheduleBlock | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ScheduleBlock | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form state
  const [dayOfWeek, setDayOfWeek] = useState<number>(todayIndex);
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('17:00');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const groupedByDay = useMemo(() => {
    const map: Record<number, ScheduleBlock[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    for (const block of blocks) {
      if (map[block.dayOfWeek]) {
        map[block.dayOfWeek].push(block);
      }
    }
    for (let d = 0; d < 7; d += 1) {
      map[d].sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [blocks]);

  const openCreate = (day = selectedDay) => {
    setEditingBlock(null);
    setDayOfWeek(day);
    setStartTime('16:00');
    setEndTime('17:00');
    setTitle('');
    setSubject('');
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (block: ScheduleBlock) => {
    setEditingBlock(block);
    setDayOfWeek(block.dayOfWeek);
    setStartTime(block.startTime);
    setEndTime(block.endTime);
    setTitle(block.title);
    setSubject(block.subject);
    setNotes(block.notes);
    setFormError(null);
    setModalOpen(true);
  };

  useEffect(() => {
    if (!modalOpen && !confirmDelete) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !deleting) {
        setModalOpen(false);
        setConfirmDelete(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen, confirmDelete, saving, deleting]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const result = validateScheduleInput(
      { dayOfWeek, startTime, endTime, title, subject, notes },
      t
    );
    if (!result.valid || !result.sanitized) {
      setFormError(result.error ?? t.errorSaveFailed);
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onSaveBlock(result.sanitized, editingBlock);
      setSelectedDay(result.sanitized.dayOfWeek);
      setModalOpen(false);
    } catch {
      setFormError(t.errorSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || deleting) return;
    setDeleting(true);
    try {
      await onDeleteBlock(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const selectedDayBlocks = groupedByDay[selectedDay] ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {t.scheduleHeading}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t.scheduleSubheading}</p>
        </div>
        <button
          type="button"
          onClick={() => openCreate(selectedDay)}
          className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          <span>{t.addSession}</span>
        </button>
      </div>

      {/* Day strip selector (Sunday -> Saturday) */}
      <div
        role="tablist"
        aria-label={t.scheduleHeading}
        className="mt-6 flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {t.dayNames.map((name, idx) => {
          const active = selectedDay === idx;
          const isToday = todayIndex === idx;
          const count = groupedByDay[idx]?.length ?? 0;
          return (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedDay(idx)}
              className={`relative min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                active
                  ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>{name}</span>
              {isToday && !active && (
                <span className="text-[11px] font-medium text-[#1D4ED8]">·</span>
              )}
              {count > 0 && (
                <span
                  className={`text-[11px] font-data ${
                    active ? 'text-white/85' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Focused day sessions list */}
      <section className="mt-5 bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/80">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">{t.dayNames[selectedDay]}</h3>
            {selectedDay === todayIndex && (
              <span className="text-xs text-[#1D4ED8] font-medium">· {t.todayLabel}</span>
            )}
          </div>
          <span className="text-xs text-slate-500 font-data">
            {selectedDayBlocks.length} {t.sessionsCountSuffix}
          </span>
        </div>

        {selectedDayBlocks.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-semibold text-slate-800">
              {blocks.length === 0 ? t.scheduleEmptyAll : t.scheduleEmptyDay}
            </p>
            <p className="mt-1.5 text-sm text-slate-500 max-w-sm mx-auto">
              {t.scheduleEmptyAllBody}
            </p>
            <button
              type="button"
              onClick={() => openCreate(selectedDay)}
              className="mt-5 min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{t.addSession}</span>
            </button>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {selectedDayBlocks.map((block) => (
              <motion.article
                key={block.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200/80 last:border-b-0 hover:bg-[#FAFBFD] transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-2.5 sm:gap-5 flex-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-data font-medium text-[#1D4ED8] sm:w-28 shrink-0 pt-0.5">
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {block.startTime} – {block.endTime}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    {block.subject && (
                      <p className="text-xs text-slate-500 mb-0.5">{block.subject}</p>
                    )}
                    <h4 className="text-[15px] font-semibold text-slate-900 break-words">
                      {block.title}
                    </h4>
                    {block.notes && (
                      <p className="mt-1 text-sm text-slate-600 whitespace-pre-wrap break-words">
                        {block.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(block)}
                    aria-label={t.editSession}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(block)}
                    aria-label={t.deleteSession}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        )}
      </section>

      {/* Week overview strip on desktop */}
      {blocks.length > 0 && (
        <section className="mt-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {t.dayNamesShort.map((shortName, idx) => {
            const count = groupedByDay[idx]?.length ?? 0;
            const active = selectedDay === idx;
            return (
              <button
                key={shortName}
                type="button"
                onClick={() => setSelectedDay(idx)}
                className={`text-start p-3 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]/60'
                    : 'border-slate-200/80 bg-white hover:border-slate-300'
                }`}
              >
                <p className="text-xs font-medium text-slate-500">{shortName}</p>
                <p className="mt-1 text-lg font-bold text-slate-900 font-data">{count}</p>
              </button>
            );
          })}
        </section>
      )}

      {/* Create / Edit modal */}
      <AnimatePresence>
        {modalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (!saving) setModalOpen(false);
              }}
              className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full sm:max-w-lg bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200/80">
                <h3 className="text-lg font-bold text-slate-900">
                  {editingBlock ? t.sessionModalEdit : t.sessionModalCreate}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  aria-label={t.close}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
                <div>
                  <label htmlFor="sched-title" className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.fieldTitle}
                  </label>
                  <input
                    id="sched-title"
                    type="text"
                    value={title}
                    maxLength={SCHEDULE_CONSTRAINTS.titleMaxLength}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t.fieldSessionTitlePlaceholder}
                    autoFocus
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="sched-day" className="block text-sm font-medium text-slate-800 mb-1.5">
                      {t.fieldDay}
                    </label>
                    <select
                      id="sched-day"
                      value={dayOfWeek}
                      onChange={(e) => setDayOfWeek(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:border-[#1D4ED8] focus:outline-none"
                    >
                      {t.dayNames.map((name, idx) => (
                        <option key={name} value={idx}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sched-start" className="block text-sm font-medium text-slate-800 mb-1.5">
                      {t.fieldStartTime}
                    </label>
                    <input
                      id="sched-start"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-data focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="sched-end" className="block text-sm font-medium text-slate-800 mb-1.5">
                      {t.fieldEndTime}
                    </label>
                    <input
                      id="sched-end"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-data focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="sched-subject" className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.fieldSubject}
                  </label>
                  <input
                    id="sched-subject"
                    type="text"
                    value={subject}
                    maxLength={SCHEDULE_CONSTRAINTS.subjectMaxLength}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={t.fieldSubjectPlaceholder}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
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
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="sched-notes" className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.fieldNotes}
                  </label>
                  <textarea
                    id="sched-notes"
                    rows={2}
                    value={notes}
                    maxLength={SCHEDULE_CONSTRAINTS.notesMaxLength}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t.fieldNotesPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none resize-none"
                  />
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
                  >
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    disabled={saving}
                    className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold cursor-pointer disabled:opacity-65"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    <span>{saving ? t.savingTask : editingBlock ? t.saveTask : t.addSession}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete confirm modal */}
      <AnimatePresence>
        {confirmDelete && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (!deleting) setConfirmDelete(null);
              }}
              className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6"
            >
              <h3 className="text-lg font-bold text-slate-900">{t.deleteSessionConfirmTitle}</h3>
              <p className="mt-2 text-sm text-slate-600">{t.deleteSessionConfirmBody}</p>
              <p className="mt-3 text-sm font-semibold text-slate-900 bg-[#F6F8FB] rounded-xl px-3.5 py-2.5">
                {confirmDelete.title}
              </p>
              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  disabled={deleting}
                  className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDelete()}
                  disabled={deleting}
                  className="min-h-[40px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-65"
                >
                  {deleting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{deleting ? t.deleting : t.deleteSession}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
