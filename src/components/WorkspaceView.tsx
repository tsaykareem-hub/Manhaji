import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  CalendarDays,
  CheckSquare,
  CloudUpload,
  GraduationCap,
  Loader2,
  LogOut,
  MessageSquareWarning,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Timer,
  Trash2,
  UserX,
  WifiOff,
  X,
} from 'lucide-react';
import {
  formatRemainingTime,
  formatTodayHeader,
  getDaysUntil,
  getStageSubjects,
  getTodayIso,
  type Language,
  type PriorityFilter,
  type TaskFilter,
  type TranslationCopy,
  type WorkspaceTab,
} from '../lib/i18n';
import type {
  EducationStage,
  ExamFormInput,
  IssueReportInput,
  ScheduleFormInput,
  TaskFormInput,
} from '../lib/validation';
import type { ExamReminder, ScheduleBlock, StudyTask } from '../services/taskService';
import { DeleteAccountModal } from './DeleteAccountModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { ExamsView } from './ExamsView';
import { LanguageToggle } from './LanguageToggle';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import { PWAInstallButton } from './PWAInstallButton';
import { ReportIssueModal } from './ReportIssueModal';
import { StagePicker } from './StagePickerModal';
import { StudyTimerView } from './StudyTimerView';
import { TaskModal } from './TaskModal';
import { TaskRow } from './TaskRow';
import { TrashModal, type TrashItemKind } from './TrashModal';
import { WeeklyScheduleView } from './WeeklyScheduleView';

export interface ToastState {
  id: number;
  message: string;
  tone: 'neutral' | 'error';
  undoItem?: {
    kind: TrashItemKind;
    id: string;
  };
}

interface WorkspaceViewProps {
  user: User | null;
  isGuest: boolean;
  isOnline: boolean;
  hasPendingWrites: boolean;
  guestExpiresAt: number | null;
  linkingGoogle: boolean;
  educationStage: EducationStage | '';
  language: Language;
  t: TranslationCopy;
  tasks: StudyTask[];
  scheduleBlocks: ScheduleBlock[];
  exams: ExamReminder[];
  loadingTasks: boolean;
  loadError: string | null;
  toast: ToastState | null;
  onDismissToast: () => void;
  onNotify: (message: string, tone?: 'neutral' | 'error') => void;
  onLanguageChange: (lang: Language) => void;
  onStageChange: (stage: EducationStage) => Promise<void>;
  onLinkGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveTask: (input: TaskFormInput, existingTask: StudyTask | null) => Promise<void>;
  onToggleTask: (task: StudyTask) => Promise<void>;
  onSoftDeleteTask: (task: StudyTask) => Promise<void>;
  onSaveScheduleBlock: (input: ScheduleFormInput, existing: ScheduleBlock | null) => Promise<void>;
  onSoftDeleteScheduleBlock: (blockId: string) => Promise<void>;
  onSaveExam: (input: ExamFormInput, existing: ExamReminder | null) => Promise<void>;
  onSoftDeleteExam: (examId: string) => Promise<void>;
  onRestoreItem: (kind: TrashItemKind, id: string) => Promise<void>;
  onPermanentDeleteItem: (kind: TrashItemKind, id: string) => Promise<void>;
  onSubmitIssueReport: (input: IssueReportInput, errorCode: string) => Promise<void>;
  onDeleteAccount: () => Promise<string | null>;
}

export function WorkspaceView({
  user,
  isGuest,
  isOnline,
  hasPendingWrites,
  guestExpiresAt,
  linkingGoogle,
  educationStage,
  language,
  t,
  tasks,
  scheduleBlocks,
  exams,
  loadingTasks,
  loadError,
  toast,
  onDismissToast,
  onNotify,
  onLanguageChange,
  onStageChange,
  onLinkGoogle,
  onSignOut,
  onSaveTask,
  onToggleTask,
  onSoftDeleteTask,
  onSaveScheduleBlock,
  onSoftDeleteScheduleBlock,
  onSaveExam,
  onSoftDeleteExam,
  onRestoreItem,
  onPermanentDeleteItem,
  onSubmitIssueReport,
  onDeleteAccount,
}: WorkspaceViewProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('tasks');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);
  const [pendingDeleteTask, setPendingDeleteTask] = useState<StudyTask | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [trashModalOpen, setTrashModalOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null);

  const firstName = useMemo(() => {
    if (isGuest || !user) return t.guestBadge;
    const raw = (user.displayName ?? '').trim();
    if (raw) return raw.split(/\s+/)[0];
    const emailPrefix = (user.email ?? '').split('@')[0];
    return emailPrefix || t.brand;
  }, [isGuest, user, t.brand, t.guestBadge]);

  const subjectSuggestions = useMemo(
    () => getStageSubjects(educationStage, language),
    [educationStage, language]
  );

  const activeTasks = useMemo(() => tasks.filter((task) => !task.isDeleted), [tasks]);
  const deletedTasks = useMemo(() => tasks.filter((task) => task.isDeleted), [tasks]);

  const activeBlocks = useMemo(
    () => scheduleBlocks.filter((block) => !block.isDeleted),
    [scheduleBlocks]
  );
  const deletedBlocks = useMemo(
    () => scheduleBlocks.filter((block) => block.isDeleted),
    [scheduleBlocks]
  );

  const activeExams = useMemo(() => exams.filter((exam) => !exam.isDeleted), [exams]);
  const deletedExams = useMemo(() => exams.filter((exam) => exam.isDeleted), [exams]);

  const totalDeletedCount = deletedTasks.length + deletedBlocks.length + deletedExams.length;

  const stats = useMemo(() => {
    const todayIso = getTodayIso();
    let pending = 0;
    let completed = 0;
    let dueToday = 0;
    for (const task of activeTasks) {
      if (task.status === 'done') {
        completed += 1;
      } else {
        pending += 1;
        if (task.dueDate === todayIso) {
          dueToday += 1;
        }
      }
    }
    const total = activeTasks.length;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, pending, completed, dueToday, completionPct };
  }, [activeTasks]);

  const upcomingExamsSoonCount = useMemo(() => {
    let count = 0;
    for (const exam of activeExams) {
      const d = getDaysUntil(exam.examDate);
      if (d !== null && d >= 0 && d <= 7) count += 1;
    }
    return count;
  }, [activeExams]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeTasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        task.subject.toLowerCase().includes(q) ||
        task.notes.toLowerCase().includes(q)
      );
    });
  }, [activeTasks, searchQuery, statusFilter, priorityFilter]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== 'all' || priorityFilter !== 'all';

  const openCreateModal = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const openEditModal = (task: StudyTask) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleToggle = async (task: StudyTask) => {
    if (busyTaskId) return;
    setBusyTaskId(task.id);
    try {
      await onToggleTask(task);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleConfirmDelete = async (task: StudyTask) => {
    if (deleting) return;
    setDeleting(true);
    try {
      await onSoftDeleteTask(task);
      setPendingDeleteTask(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (deletingAccount) return;
    setDeletingAccount(true);
    setDeleteAccountError(null);
    try {
      const errMsg = await onDeleteAccount();
      if (errMsg) {
        setDeleteAccountError(errMsg);
      } else {
        setDeleteAccountOpen(false);
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const statusTabs: { value: TaskFilter; label: string }[] = [
    { value: 'all', label: t.filterAll },
    { value: 'todo', label: t.filterTodo },
    { value: 'done', label: t.filterDone },
  ];

  const workspaceTabs: { id: WorkspaceTab; label: string; icon: typeof CheckSquare; count?: number }[] = [
    { id: 'tasks', label: t.tabTasks, icon: CheckSquare },
    { id: 'schedule', label: t.tabSchedule, icon: CalendarDays },
    {
      id: 'exams',
      label: t.tabExams,
      icon: Bell,
      count: upcomingExamsSoonCount > 0 ? upcomingExamsSoonCount : undefined,
    },
    { id: 'timer', label: t.tabTimer, icon: Timer },
  ];

  const todayHeader = formatTodayHeader(language);
  const guestRemainingLabel =
    isGuest && guestExpiresAt ? formatRemainingTime(guestExpiresAt - Date.now(), language) : '';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-slate-900">
      <header className="sticky top-0 z-30 w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <span className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            {t.brand}
          </span>

          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            <PWAInstallButton t={t} />
            <LanguageToggle language={language} onChange={onLanguageChange} />

            {!isGuest && user && (
              <div className="hidden sm:flex items-center gap-2.5 ps-3 border-s border-slate-200">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <span className="w-8 h-8 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold flex items-center justify-center">
                    {firstName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="text-sm font-medium text-slate-700 max-w-[130px] truncate">
                  {firstName}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void onSignOut()}
              aria-label={isGuest ? t.exitGuest : t.signOut}
              title={isGuest ? t.exitGuest : t.signOut}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{isGuest ? t.exitGuest : t.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-9">
        {/* Offline / Pending Sync Alert (only visible when offline or syncing) */}
        <AnimatePresence>
          {(!isOnline || (hasPendingWrites && !isGuest)) && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              role="status"
              className={`mb-5 flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-xs sm:text-sm ${
                !isOnline
                  ? 'bg-amber-50 border-amber-200/90 text-amber-900'
                  : 'bg-[#EFF6FF] border-[#BFDBFE]/80 text-[#1E3A8A]'
              }`}
            >
              {!isOnline ? (
                <WifiOff className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
              ) : (
                <CloudUpload className="w-4 h-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
              )}
              <span>{!isOnline ? t.offlineBanner : t.syncingBanner}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quiet Guest retention bar with seamless Google link */}
        {isGuest && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE]/80"
          >
            <p className="text-xs sm:text-sm text-[#1E3A8A]">
              <strong className="font-semibold">{t.guestBadge}</strong>
              <span aria-hidden="true" className="mx-2 text-[#93C5FD]">
                ·
              </span>
              <span className="tabular-nums">
                {t.guestBannerPrefix} {guestRemainingLabel} {t.guestBannerRemaining}
              </span>
            </p>
            <button
              type="button"
              onClick={() => void onLinkGoogle()}
              disabled={linkingGoogle}
              className="min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-[#BFDBFE] text-[#1D4ED8] text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-65 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {linkingGoogle ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
              )}
              <span>{linkingGoogle ? t.linkingGoogle : t.linkGoogleBtn}</span>
            </button>
          </motion.div>
        )}

        {/* Quiet Greeting + Stage Switcher + Recoverable Deleted Items */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-500">
            {isGuest ? t.guestBadge : `${t.welcomePrefix} ${firstName}`}
            <span aria-hidden="true" className="mx-2 text-slate-300">
              ·
            </span>
            <span>{todayHeader}</span>
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTrashModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.trashButtonLabel}</span>
              {totalDeletedCount > 0 && (
                <span className="text-xs font-data text-slate-500">{totalDeletedCount}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setStageModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-600 hover:text-[#1D4ED8] hover:bg-[#EFF6FF]/70 transition-colors cursor-pointer whitespace-nowrap"
            >
              <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {educationStage ? t.stageNames[educationStage] : t.stageChangeLabel}
              </span>
            </button>
          </div>
        </div>

        {/* Workspace Navigation Switcher */}
        <nav
          aria-label="Workspace sections"
          className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200/80"
        >
          {workspaceTabs.map(({ id, label, icon: Icon, count }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active ? 'text-[#1D4ED8]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                {count !== undefined && (
                  <span className="text-xs font-data text-amber-700 font-semibold">{count}</span>
                )}
                {active && (
                  <motion.span
                    layoutId="workspace-tab-underline"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute bottom-0 inset-x-1 h-[2px] bg-[#1D4ED8] rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-7">
          {activeTab === 'tasks' && (
            <motion.div
              key="tab-tasks"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
              <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    {t.tasksHeading}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">{t.tasksSubheading}</p>
                </div>

                <motion.button
                  type="button"
                  onClick={openCreateModal}
                  whileTap={{ scale: 0.98 }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                  <span>{t.newTask}</span>
                </motion.button>
              </section>

              {/* Summary Strip + Live Completion Rate */}
              <section
                aria-label="Summary"
                className="mt-7 border-y border-slate-200/80 py-5 space-y-5"
              >
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-5 gap-x-6">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{t.statTotal}</p>
                    <p className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900 font-data">
                      {stats.total}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">{t.statPending}</p>
                    <p className="mt-1 text-2xl sm:text-3xl font-bold text-[#1D4ED8] font-data">
                      {stats.pending}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">{t.statCompleted}</p>
                    <p className="mt-1 text-2xl sm:text-3xl font-bold text-emerald-700 font-data">
                      {stats.completed}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">{t.statDueToday}</p>
                    <p className="mt-1 text-2xl sm:text-3xl font-bold text-amber-700 font-data">
                      {stats.dueToday}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-medium text-slate-600">{t.completionRateLabel}</span>
                    <span className="font-data font-semibold text-slate-900">
                      {stats.completionPct}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden">
                    <motion.div
                      initial={false}
                      animate={{ scaleX: stats.completionPct / 100 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full w-full rounded-full ${
                        language === 'ar' ? 'origin-right' : 'origin-left'
                      } ${stats.completionPct === 100 ? 'bg-emerald-600' : 'bg-[#1D4ED8]'}`}
                    />
                  </div>
                </div>
              </section>

              <section className="mt-7 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="w-4 h-4 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="w-full min-h-[42px] ps-10 pe-9 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={t.clearSearch}
                      className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 absolute top-1/2 -translate-y-1/2 end-1.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    role="group"
                    aria-label="Filter status"
                    className="inline-flex items-center p-1 rounded-xl bg-[#EFF3F8] border border-slate-200/80"
                  >
                    {statusTabs.map((tab) => {
                      const active = statusFilter === tab.value;
                      return (
                        <button
                          key={tab.value}
                          type="button"
                          onClick={() => setStatusFilter(tab.value)}
                          aria-pressed={active}
                          className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
                            active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="status-filter-indicator"
                              transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                              className="absolute inset-0 bg-white rounded-lg shadow-xs"
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
                    aria-label={t.fieldPriority}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none cursor-pointer"
                  >
                    <option value="all">{t.priorityAll}</option>
                    <option value="high">{t.priorityHigh}</option>
                    <option value="medium">{t.priorityMedium}</option>
                    <option value="low">{t.priorityLow}</option>
                  </select>
                </div>
              </section>

              {loadError && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{loadError}</span>
                </div>
              )}

              <section className="mt-5 bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
                {loadingTasks ? (
                  <div className="divide-y divide-slate-200/70" aria-busy="true">
                    {[0, 1, 2].map((idx) => (
                      <div key={idx} className="flex items-start gap-4 px-5 py-4 animate-pulse">
                        <div className="w-6 h-6 rounded-full bg-slate-200 shrink-0 mt-0.5" />
                        <div className="flex-1 space-y-2.5">
                          <div className="h-3 w-36 bg-slate-100 rounded" />
                          <div className="h-4 w-2/3 bg-slate-200 rounded" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : activeTasks.length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <h2 className="text-lg font-bold text-slate-900">{t.emptyTitle}</h2>
                    <p className="mt-2 text-sm text-slate-500 max-w-sm mx-auto leading-relaxed">
                      {t.emptyBody}
                    </p>
                    <button
                      type="button"
                      onClick={openCreateModal}
                      className="mt-6 min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                      <span>{t.emptyCta}</span>
                    </button>
                  </div>
                ) : filteredTasks.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <h2 className="text-base font-bold text-slate-900">{t.noResultsTitle}</h2>
                    <p className="mt-1.5 text-sm text-slate-500">{t.noResultsBody}</p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                          setPriorityFilter('all');
                        }}
                        className="mt-5 min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {t.clearFilters}
                      </button>
                    )}
                  </div>
                ) : (
                  <AnimatePresence initial={false} mode="popLayout">
                    {filteredTasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        language={language}
                        t={t}
                        onToggleStatus={(item) => void handleToggle(item)}
                        onEdit={openEditModal}
                        onRequestDelete={(item) => setPendingDeleteTask(item)}
                        busy={busyTaskId === task.id}
                      />
                    ))}
                  </AnimatePresence>
                )}
              </section>
            </motion.div>
          )}

          {activeTab === 'schedule' && (
            <WeeklyScheduleView
              blocks={activeBlocks}
              subjectSuggestions={subjectSuggestions}
              t={t}
              onSaveBlock={onSaveScheduleBlock}
              onDeleteBlock={onSoftDeleteScheduleBlock}
            />
          )}

          {activeTab === 'exams' && (
            <ExamsView
              exams={activeExams}
              subjectSuggestions={subjectSuggestions}
              language={language}
              t={t}
              onSaveExam={onSaveExam}
              onDeleteExam={onSoftDeleteExam}
            />
          )}

          {activeTab === 'timer' && (
            <StudyTimerView
              tasks={activeTasks}
              t={t}
              onCompleteTask={handleToggle}
              onNotify={(msg) => onNotify(msg, 'neutral')}
            />
          )}
        </div>
      </main>

      <footer className="w-full border-t border-slate-200/80 py-6 mt-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
          <span>{t.footerCopyright}</span>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#1D4ED8] font-medium transition-colors cursor-pointer"
            >
              <MessageSquareWarning className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.reportIssueBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#1D4ED8] font-medium transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.privacyLink}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDeleteAccountError(null);
                setDeleteAccountOpen(true);
              }}
              className="inline-flex items-center gap-1.5 text-slate-500 hover:text-rose-600 font-medium transition-colors cursor-pointer"
            >
              <UserX className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isGuest ? t.deleteAccountGuestBtn : t.deleteAccountBtn}</span>
            </button>
          </div>
        </div>
      </footer>

      <TaskModal
        open={modalOpen}
        editingTask={editingTask}
        subjectSuggestions={subjectSuggestions}
        t={t}
        onClose={() => setModalOpen(false)}
        onSubmit={onSaveTask}
      />

      <DeleteConfirmModal
        task={pendingDeleteTask}
        deleting={deleting}
        t={t}
        onCancel={() => {
          if (!deleting) setPendingDeleteTask(null);
        }}
        onConfirm={handleConfirmDelete}
      />

      <StagePicker
        mode="modal"
        open={stageModalOpen}
        initialStage={educationStage}
        language={language}
        t={t}
        onSelect={onStageChange}
        onClose={() => setStageModalOpen(false)}
      />

      <TrashModal
        open={trashModalOpen}
        deletedTasks={deletedTasks}
        deletedBlocks={deletedBlocks}
        deletedExams={deletedExams}
        t={t}
        onClose={() => setTrashModalOpen(false)}
        onRestore={onRestoreItem}
        onPermanentDelete={onPermanentDeleteItem}
      />

      <PrivacyPolicyModal open={privacyOpen} t={t} onClose={() => setPrivacyOpen(false)} />

      <ReportIssueModal
        open={reportOpen}
        isGuest={isGuest}
        defaultPage={activeTab}
        language={language}
        t={t}
        onClose={() => setReportOpen(false)}
        onSubmitCloud={onSubmitIssueReport}
        onNotify={onNotify}
      />

      <DeleteAccountModal
        open={deleteAccountOpen}
        isGuest={isGuest}
        busy={deletingAccount}
        error={deleteAccountError}
        t={t}
        onClose={() => {
          if (!deletingAccount) setDeleteAccountOpen(false);
        }}
        onConfirm={handleConfirmDeleteAccount}
      />

      <AnimatePresence>
        {toast && (
          <div className="fixed bottom-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              aria-live="polite"
              className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-medium shadow-md max-w-[92vw] ${
                toast.tone === 'error'
                  ? 'bg-rose-700 border-rose-800 text-white'
                  : 'bg-slate-900 border-slate-800 text-white'
              }`}
            >
              <span className="truncate">{toast.message}</span>
              {toast.undoItem && (
                <button
                  type="button"
                  onClick={() => void onRestoreItem(toast.undoItem!.kind, toast.undoItem!.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.undo}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onDismissToast}
                aria-label={t.close}
                className="text-white/70 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
