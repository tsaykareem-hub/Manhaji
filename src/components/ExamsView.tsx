import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Bell, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  formatCountdownLabel,
  formatDisplayDate,
  getDaysUntil,
  getTodayIso,
  type Language,
  type TranslationCopy,
} from '../lib/i18n';
import {
  EXAM_CONSTRAINTS,
  validateExamInput,
  type ExamFormInput,
} from '../lib/validation';
import type { ExamReminder } from '../services/taskService';

interface ExamsViewProps {
  exams: ExamReminder[];
  subjectSuggestions: string[];
  language: Language;
  t: TranslationCopy;
  onSaveExam: (input: ExamFormInput, existing: ExamReminder | null) => Promise<void>;
  onDeleteExam: (examId: string) => Promise<void>;
}

export function ExamsView({
  exams,
  subjectSuggestions,
  language,
  t,
  onSaveExam,
  onDeleteExam,
}: ExamsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamReminder | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ExamReminder | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [examDate, setExamDate] = useState(getTodayIso());
  const [examTime, setExamTime] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { upcoming, past, soonCount } = useMemo(() => {
    const up: Array<{ exam: ExamReminder; days: number }> = [];
    const old: Array<{ exam: ExamReminder; days: number }> = [];
    let soon = 0;

    for (const exam of exams) {
      const days = getDaysUntil(exam.examDate) ?? 0;
      if (days >= 0) {
        up.push({ exam, days });
        if (days <= 7) soon += 1;
      } else {
        old.push({ exam, days });
      }
    }

    up.sort((a, b) => a.exam.examDate.localeCompare(b.exam.examDate));
    old.sort((a, b) => b.exam.examDate.localeCompare(a.exam.examDate));
    return { upcoming: up, past: old, soonCount: soon };
  }, [exams]);

  const openCreate = () => {
    setEditingExam(null);
    setTitle('');
    setSubject('');
    setExamDate(getTodayIso());
    setExamTime('');
    setLocation('');
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (exam: ExamReminder) => {
    setEditingExam(exam);
    setTitle(exam.title);
    setSubject(exam.subject);
    setExamDate(exam.examDate);
    setExamTime(exam.examTime);
    setLocation(exam.location);
    setNotes(exam.notes);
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
    const result = validateExamInput(
      { title, subject, examDate, examTime, location, notes },
      t
    );
    if (!result.valid || !result.sanitized) {
      setFormError(result.error ?? t.errorSaveFailed);
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onSaveExam(result.sanitized, editingExam);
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
      await onDeleteExam(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const renderExamRow = (exam: ExamReminder, days: number, muted: boolean) => {
    const countdownTone =
      muted
        ? 'text-slate-400'
        : days <= 2
          ? 'text-rose-700 font-semibold'
          : days <= 7
            ? 'text-amber-700 font-semibold'
            : 'text-[#1D4ED8] font-medium';

    const metaParts: string[] = [];
    if (exam.subject) metaParts.push(exam.subject);
    metaParts.push(formatDisplayDate(exam.examDate, language));
    if (exam.examTime) metaParts.push(exam.examTime);
    if (exam.location) metaParts.push(exam.location);

    return (
      <motion.article
        key={exam.id}
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2 }}
        className={`flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200/80 last:border-b-0 ${
          muted ? 'bg-[#F8FAFC]' : 'bg-white hover:bg-[#FAFBFD]'
        } transition-colors`}
      >
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mb-1">
            <span className={`${countdownTone} tabular-nums`}>
              {formatCountdownLabel(days, language)}
            </span>
            {metaParts.map((part, idx) => (
              <span key={`${exam.id}-${idx}`} className="inline-flex items-center gap-2 text-slate-500">
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="tabular-nums">{part}</span>
              </span>
            ))}
          </div>
          <h4 className={`text-[15px] sm:text-base font-semibold break-words ${muted ? 'text-slate-500' : 'text-slate-900'}`}>
            {exam.title}
          </h4>
          {exam.notes && (
            <p className={`mt-1 text-sm whitespace-pre-wrap break-words ${muted ? 'text-slate-400' : 'text-slate-600'}`}>
              {exam.notes}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => openEdit(exam)}
            aria-label={t.editExam}
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(exam)}
            aria-label={t.deleteExam}
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </motion.article>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {t.examsHeading}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t.examsSubheading}</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          <span>{t.addExam}</span>
        </button>
      </div>

      {soonCount > 0 && (
        <div className="mt-5 flex items-center gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-sm">
          <Bell className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
          <span>
            {t.upcomingExamsAlert}
            <span aria-hidden="true" className="mx-2 text-amber-400">
              ·
            </span>
            <strong className="font-data">{soonCount}</strong>
          </span>
        </div>
      )}

      {exams.length === 0 ? (
        <section className="mt-6 bg-white border border-slate-200/90 rounded-2xl px-6 py-16 text-center">
          <h3 className="text-lg font-bold text-slate-900">{t.examsEmptyTitle}</h3>
          <p className="mt-2 text-sm text-slate-500 max-w-sm mx-auto leading-relaxed">
            {t.examsEmptyBody}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-6 min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>{t.addExam}</span>
          </button>
        </section>
      ) : (
        <div className="mt-6 space-y-6">
          {upcoming.length > 0 && (
            <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">{t.upcomingSectionLabel}</h3>
                <span className="text-xs text-slate-500 font-data">{upcoming.length}</span>
              </div>
              <AnimatePresence initial={false}>
                {upcoming.map(({ exam, days }) => renderExamRow(exam, days, false))}
              </AnimatePresence>
            </section>
          )}

          {past.length > 0 && (
            <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-500">{t.pastSectionLabel}</h3>
                <span className="text-xs text-slate-400 font-data">{past.length}</span>
              </div>
              <AnimatePresence initial={false}>
                {past.map(({ exam, days }) => renderExamRow(exam, days, true))}
              </AnimatePresence>
            </section>
          )}
        </div>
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
                  {editingExam ? t.examModalEdit : t.examModalCreate}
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
                  <label htmlFor="exam-title" className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.fieldExamTitle}
                  </label>
                  <input
                    id="exam-title"
                    type="text"
                    value={title}
                    maxLength={EXAM_CONSTRAINTS.titleMaxLength}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t.fieldExamTitlePlaceholder}
                    autoFocus
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="exam-subject" className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.fieldSubject}
                  </label>
                  <input
                    id="exam-subject"
                    type="text"
                    value={subject}
                    maxLength={EXAM_CONSTRAINTS.subjectMaxLength}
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="exam-date" className="block text-sm font-medium text-slate-800 mb-1.5">
                      {t.fieldExamDate}
                    </label>
                    <input
                      id="exam-date"
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-data focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="exam-time" className="block text-sm font-medium text-slate-800 mb-1.5">
                      {t.fieldExamTime}
                    </label>
                    <input
                      id="exam-time"
                      type="time"
                      value={examTime}
                      onChange={(e) => setExamTime(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-data focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="exam-location" className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.fieldLocation}
                  </label>
                  <input
                    id="exam-location"
                    type="text"
                    value={location}
                    maxLength={EXAM_CONSTRAINTS.locationMaxLength}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={t.fieldLocationPlaceholder}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="exam-notes" className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.fieldNotes}
                  </label>
                  <textarea
                    id="exam-notes"
                    rows={2}
                    value={notes}
                    maxLength={EXAM_CONSTRAINTS.notesMaxLength}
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
                    <span>{saving ? t.savingTask : editingExam ? t.saveTask : t.addExam}</span>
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
              <h3 className="text-lg font-bold text-slate-900">{t.deleteExamConfirmTitle}</h3>
              <p className="mt-2 text-sm text-slate-600">{t.deleteExamConfirmBody}</p>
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
                  <span>{deleting ? t.deleting : t.deleteExam}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
