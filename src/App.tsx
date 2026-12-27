import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { MotionConfig } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { AuthView } from './components/AuthView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StagePicker } from './components/StagePickerModal';
import { WorkspaceView, type ToastState } from './components/WorkspaceView';
import {
  auth,
  db,
  getFriendlyAuthError,
  getFriendlyDataError,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  applyDocumentLanguage,
  COPY,
  getInitialLanguage,
  persistLanguage,
  type Language,
} from './lib/i18n';
import { allowClientAction, RATE_LIMITS } from './lib/rateLimit';
import {
  generateValidId,
  type EducationStage,
  type ExamFormInput,
  type ScheduleFormInput,
  type TaskFormInput,
} from './lib/validation';
import {
  clearGuestWorkspace,
  createFreshGuestWorkspace,
  loadGuestWorkspace,
  saveGuestWorkspace,
  type GuestWorkspaceData,
} from './services/guestStore';
import {
  createExamReminder,
  createScheduleBlock,
  createTask,
  deleteExamReminder,
  deleteScheduleBlock,
  migrateGuestDataToFirestore,
  restoreTask,
  softDeleteTask,
  syncUserProfile,
  toggleTaskStatus,
  updateExamReminder,
  updateScheduleBlock,
  updateTaskDetails,
  updateUserLanguage,
  updateUserStage,
  type ExamReminder,
  type ScheduleBlock,
  type StudyTask,
} from './services/taskService';

function ManhajiApp() {
  const [language, setLanguage] = useState<Language>(() => getInitialLanguage());
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [educationStage, setEducationStage] = useState<EducationStage | ''>('');

  const [guestMode, setGuestMode] = useState(false);
  const [guestData, setGuestData] = useState<GuestWorkspaceData | null>(null);

  const [signingIn, setSigningIn] = useState(false);
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [cloudTasks, setCloudTasks] = useState<StudyTask[]>([]);
  const [cloudSchedule, setCloudSchedule] = useState<ScheduleBlock[]>([]);
  const [cloudExams, setCloudExams] = useState<ExamReminder[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const languageRef = useRef<Language>(language);
  const migratingRef = useRef(false);
  const guestDataRef = useRef<GuestWorkspaceData | null>(guestData);

  guestDataRef.current = guestData;

  const t = COPY[language];

  useEffect(() => {
    languageRef.current = language;
    applyDocumentLanguage(language);
    persistLanguage(language);
  }, [language]);

  const showToast = useCallback(
    (message: string, tone: 'neutral' | 'error' = 'neutral', undoTaskId?: string) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), message, tone, undoTaskId });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, undoTaskId ? 6000 : 3400);
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);

  const updateGuestState = useCallback(
    (updater: (prev: GuestWorkspaceData) => GuestWorkspaceData) => {
      setGuestData((prev) => {
        const base = prev ?? createFreshGuestWorkspace();
        const next = updater(base);
        saveGuestWorkspace(next);
        return next;
      });
    },
    []
  );

  // Restore active 24h guest session if no Google user signs in
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);

      if (nextUser) {
        if (migratingRef.current) {
          // Migration routine handles profile sync & clearing guest data safely
          return;
        }
        setGuestMode(false);
        setProfileReady(false);
        void syncUserProfile(nextUser, languageRef.current)
          .then((profile) => {
            setLanguage(profile.preferredLanguage);
            setEducationStage(profile.educationStage);
            setProfileReady(true);
          })
          .catch(() => {
            setProfileReady(true);
          });
      } else {
        setCloudTasks([]);
        setCloudSchedule([]);
        setCloudExams([]);
        setLoadingTasks(false);
        setLoadError(null);
        setProfileReady(true);

        const restored = loadGuestWorkspace();
        if (restored.data) {
          setGuestData(restored.data);
          setEducationStage(restored.data.educationStage);
          setGuestMode(true);
        } else if (restored.expired) {
          setGuestData(null);
          setGuestMode(false);
          setEducationStage('');
          showToast(COPY[languageRef.current].toastGuestExpired, 'neutral');
        }
      }
    });

    return () => {
      unsubscribe();
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [showToast]);

  const uid = user?.uid ?? null;

  // Live owner-scoped Firestore listeners for Google users
  useEffect(() => {
    if (!authReady || !uid || guestMode) return;

    setLoadingTasks(true);
    setLoadError(null);

    const tasksQuery = query(
      collection(db, 'tasks'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const scheduleQuery = query(
      collection(db, 'scheduleBlocks'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const examsQuery = query(
      collection(db, 'exams'),
      where('ownerId', '==', uid),
      limit(50)
    );

    const unsubTasks = onSnapshot(
      tasksQuery,
      (snapshot) => {
        const items: StudyTask[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: String(data.id ?? docSnap.id),
            ownerId: String(data.ownerId ?? uid),
            title: String(data.title ?? ''),
            subject: String(data.subject ?? ''),
            notes: String(data.notes ?? ''),
            dueDate: String(data.dueDate ?? ''),
            priority:
              data.priority === 'high' || data.priority === 'low' ? data.priority : 'medium',
            status: data.status === 'done' ? 'done' : 'todo',
            isDeleted: Boolean(data.isDeleted),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        items.sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
          const bTime = b.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
          return bTime - aTime;
        });
        setCloudTasks(items);
        setLoadingTasks(false);
      },
      (error) => {
        setLoadingTasks(false);
        setLoadError(COPY[languageRef.current].errorLoadFailed);
        try {
          handleFirestoreError(error, OperationType.LIST, 'tasks');
        } catch {
          // Keep friendly UI banner visible
        }
      }
    );

    const unsubSchedule = onSnapshot(
      scheduleQuery,
      (snapshot) => {
        const items: ScheduleBlock[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: String(data.id ?? docSnap.id),
            ownerId: String(data.ownerId ?? uid),
            dayOfWeek: typeof data.dayOfWeek === 'number' ? data.dayOfWeek : 0,
            startTime: String(data.startTime ?? '16:00'),
            endTime: String(data.endTime ?? '17:00'),
            title: String(data.title ?? ''),
            subject: String(data.subject ?? ''),
            notes: String(data.notes ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setCloudSchedule(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'scheduleBlocks');
        } catch {
          // Logged cleanly
        }
      }
    );

    const unsubExams = onSnapshot(
      examsQuery,
      (snapshot) => {
        const items: ExamReminder[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: String(data.id ?? docSnap.id),
            ownerId: String(data.ownerId ?? uid),
            title: String(data.title ?? ''),
            subject: String(data.subject ?? ''),
            examDate: String(data.examDate ?? ''),
            examTime: String(data.examTime ?? ''),
            location: String(data.location ?? ''),
            notes: String(data.notes ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setCloudExams(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'exams');
        } catch {
          // Logged cleanly
        }
      }
    );

    return () => {
      unsubTasks();
      unsubSchedule();
      unsubExams();
    };
  }, [authReady, uid, guestMode]);

  const handleLanguageChange = useCallback(
    (nextLang: Language) => {
      if (nextLang === language) return;
      setLanguage(nextLang);
      if (uid && !guestMode) {
        void updateUserLanguage(uid, nextLang).catch(() => {});
      }
    },
    [language, uid, guestMode]
  );

  const handleGoogleSignIn = useCallback(async () => {
    if (signingIn) return;
    if (!allowClientAction('auth-google', RATE_LIMITS.authPopup.maxCalls, RATE_LIMITS.authPopup.windowMs)) {
      setAuthError(COPY[languageRef.current].errorRateLimit);
      return;
    }
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      setAuthError(getFriendlyAuthError(error, COPY[languageRef.current]));
    } finally {
      setSigningIn(false);
    }
  }, [signingIn]);

  const handleGuestEnter = useCallback(() => {
    setAuthError(null);
    const existing = loadGuestWorkspace();
    const workspace = existing.data ?? createFreshGuestWorkspace();
    saveGuestWorkspace(workspace);
    setGuestData(workspace);
    setEducationStage(workspace.educationStage);
    setGuestMode(true);
    setProfileReady(true);
    setLoadingTasks(false);
  }, []);

  const handleLinkGoogle = useCallback(async () => {
    if (linkingGoogle) return;
    if (!allowClientAction('auth-link-google', RATE_LIMITS.migration.maxCalls, RATE_LIMITS.migration.windowMs)) {
      showToast(COPY[languageRef.current].errorRateLimit, 'error');
      return;
    }
    const currentGuest = guestDataRef.current;
    if (!currentGuest) return;

    setLinkingGoogle(true);
    migratingRef.current = true;
    try {
      const cred = await signInWithGoogle();
      await migrateGuestDataToFirestore(cred.user, currentGuest, languageRef.current);
      clearGuestWorkspace();
      setGuestData(null);
      setGuestMode(false);
      if (currentGuest.educationStage) {
        setEducationStage(currentGuest.educationStage);
      }
      setProfileReady(true);
      showToast(COPY[languageRef.current].toastGuestLinked);
    } catch (error) {
      const friendly = getFriendlyAuthError(error, COPY[languageRef.current]);
      showToast(friendly, 'error');
    } finally {
      migratingRef.current = false;
      setLinkingGoogle(false);
    }
  }, [linkingGoogle, showToast]);

  const handleSignOut = useCallback(async () => {
    dismissToast();
    if (guestMode) {
      clearGuestWorkspace();
      setGuestData(null);
      setGuestMode(false);
      setEducationStage('');
      return;
    }
    try {
      await signOutUser();
    } catch {
      showToast(COPY[languageRef.current].errorSaveFailed, 'error');
    }
  }, [dismissToast, guestMode, showToast]);

  const handleStageChange = useCallback(
    async (stage: EducationStage) => {
      if (guestMode) {
        updateGuestState((prev) => ({ ...prev, educationStage: stage }));
        setEducationStage(stage);
        showToast(COPY[languageRef.current].toastStageUpdated);
        return;
      }
      if (!uid) return;
      try {
        await updateUserStage(uid, stage);
        setEducationStage(stage);
        showToast(COPY[languageRef.current].toastStageUpdated);
      } catch (error) {
        showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
        throw error;
      }
    },
    [guestMode, uid, updateGuestState, showToast]
  );

  // ---------- Task Handlers ----------

  const handleSaveTask = useCallback(
    async (input: TaskFormInput, existingTask: StudyTask | null) => {
      if (guestMode) {
        if (existingTask) {
          updateGuestState((prev) => ({
            ...prev,
            tasks: prev.tasks.map((item) =>
              item.id === existingTask.id ? { ...item, ...input } : item
            ),
          }));
          showToast(COPY[languageRef.current].toastUpdated);
        } else {
          const newTask: StudyTask = {
            id: generateValidId(),
            ownerId: 'guest',
            ...input,
            status: 'todo',
            isDeleted: false,
            createdAt: null,
            updatedAt: null,
          };
          updateGuestState((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
          showToast(COPY[languageRef.current].toastCreated);
        }
        return;
      }

      if (!uid) return;
      if (!allowClientAction('firestore-write', RATE_LIMITS.dataWrite.maxCalls, RATE_LIMITS.dataWrite.windowMs)) {
        showToast(COPY[languageRef.current].errorRateLimit, 'error');
        throw new Error('rate-limited');
      }
      try {
        if (existingTask) {
          const changed = await updateTaskDetails(existingTask, input);
          if (changed) showToast(COPY[languageRef.current].toastUpdated);
        } else {
          await createTask(uid, input);
          showToast(COPY[languageRef.current].toastCreated);
        }
      } catch (error) {
        showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
        throw error;
      }
    },
    [guestMode, uid, updateGuestState, showToast]
  );

  const handleToggleTask = useCallback(
    async (task: StudyTask) => {
      if (guestMode) {
        const nextStatus = task.status === 'done' ? 'todo' : 'done';
        updateGuestState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((item) =>
            item.id === task.id ? { ...item, status: nextStatus } : item
          ),
        }));
        showToast(
          nextStatus === 'done'
            ? COPY[languageRef.current].toastCompleted
            : COPY[languageRef.current].toastReopened
        );
        return;
      }

      try {
        const nextStatus = await toggleTaskStatus(task);
        showToast(
          nextStatus === 'done'
            ? COPY[languageRef.current].toastCompleted
            : COPY[languageRef.current].toastReopened
        );
      } catch (error) {
        showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
      }
    },
    [guestMode, updateGuestState, showToast]
  );

  const handleSoftDeleteTask = useCallback(
    async (task: StudyTask) => {
      if (guestMode) {
        updateGuestState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((item) =>
            item.id === task.id ? { ...item, isDeleted: true } : item
          ),
        }));
        showToast(COPY[languageRef.current].toastDeleted, 'neutral', task.id);
        return;
      }

      try {
        await softDeleteTask(task.id);
        showToast(COPY[languageRef.current].toastDeleted, 'neutral', task.id);
      } catch (error) {
        showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
      }
    },
    [guestMode, updateGuestState, showToast]
  );

  const handleRestoreTask = useCallback(
    async (taskId: string) => {
      if (guestMode) {
        updateGuestState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((item) =>
            item.id === taskId ? { ...item, isDeleted: false } : item
          ),
        }));
        showToast(COPY[languageRef.current].toastRestored);
        return;
      }

      try {
        await restoreTask(taskId);
        showToast(COPY[languageRef.current].toastRestored);
      } catch (error) {
        showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
      }
    },
    [guestMode, updateGuestState, showToast]
  );

  // ---------- Weekly Schedule Handlers ----------

  const handleSaveScheduleBlock = useCallback(
    async (input: ScheduleFormInput, existing: ScheduleBlock | null) => {
      if (guestMode) {
        if (existing) {
          updateGuestState((prev) => ({
            ...prev,
            scheduleBlocks: prev.scheduleBlocks.map((b) =>
              b.id === existing.id ? { ...b, ...input } : b
            ),
          }));
          showToast(COPY[languageRef.current].toastSessionUpdated);
        } else {
          const newBlock: ScheduleBlock = {
            id: generateValidId(),
            ownerId: 'guest',
            ...input,
            createdAt: null,
            updatedAt: null,
          };
          updateGuestState((prev) => ({
            ...prev,
            scheduleBlocks: [...prev.scheduleBlocks, newBlock],
          }));
          showToast(COPY[languageRef.current].toastSessionCreated);
        }
        return;
      }

      if (!uid) return;
      if (!allowClientAction('firestore-write', RATE_LIMITS.dataWrite.maxCalls, RATE_LIMITS.dataWrite.windowMs)) {
        showToast(COPY[languageRef.current].errorRateLimit, 'error');
        throw new Error('rate-limited');
      }
      try {
        if (existing) {
          const changed = await updateScheduleBlock(existing, input);
          if (changed) showToast(COPY[languageRef.current].toastSessionUpdated);
        } else {
          await createScheduleBlock(uid, input);
          showToast(COPY[languageRef.current].toastSessionCreated);
        }
      } catch (error) {
        showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
        throw error;
      }
    },
    [guestMode, uid, updateGuestState, showToast]
  );

  const handleDeleteScheduleBlock = useCallback(
    async (blockId: string) => {
      if (guestMode) {
        updateGuestState((prev) => ({
          ...prev,
          scheduleBlocks: prev.scheduleBlocks.filter((b) => b.id !== blockId),
        }));
        showToast(COPY[languageRef.current].toastSessionDeleted);
        return;
      }
      try {
        await deleteScheduleBlock(blockId);
        showToast(COPY[languageRef.current].toastSessionDeleted);
      } catch (error) {
        showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
      }
    },
    [guestMode, updateGuestState, showToast]
  );

  // ---------- Exam Handlers ----------

  const handleSaveExam = useCallback(
    async (input: ExamFormInput, existing: ExamReminder | null) => {
      if (guestMode) {
        if (existing) {
          updateGuestState((prev) => ({
            ...prev,
            exams: prev.exams.map((ex) => (ex.id === existing.id ? { ...ex, ...input } : ex)),
          }));
          showToast(COPY[languageRef.current].toastExamUpdated);
        } else {
          const newExam: ExamReminder = {
            id: generateValidId(),
            ownerId: 'guest',
            ...input,
            createdAt: null,
            updatedAt: null,
          };
          updateGuestState((prev) => ({ ...prev, exams: [...prev.exams, newExam] }));
          showToast(COPY[languageRef.current].toastExamCreated);
        }
        return;
      }

      if (!uid) return;
      if (!allowClientAction('firestore-write', RATE_LIMITS.dataWrite.maxCalls, RATE_LIMITS.dataWrite.windowMs)) {
        showToast(COPY[languageRef.current].errorRateLimit, 'error');
        throw new Error('rate-limited');
      }
      try {
        if (existing) {
          const changed = await updateExamReminder(existing, input);
          if (changed) showToast(COPY[languageRef.current].toastExamUpdated);
        } else {
          await createExamReminder(uid, input);
          showToast(COPY[languageRef.current].toastExamCreated);
        }
      } catch (error) {
        showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
        throw error;
      }
    },
    [guestMode, uid, updateGuestState, showToast]
  );

  const handleDeleteExam = useCallback(
    async (examId: string) => {
      if (guestMode) {
        updateGuestState((prev) => ({
          ...prev,
          exams: prev.exams.filter((ex) => ex.id !== examId),
        }));
        showToast(COPY[languageRef.current].toastExamDeleted);
        return;
      }
      try {
        await deleteExamReminder(examId);
        showToast(COPY[languageRef.current].toastExamDeleted);
      } catch (error) {
        showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
      }
    },
    [guestMode, updateGuestState, showToast]
  );

  // ---------- Render Gates ----------

  if (!authReady || (user && !profileReady)) {
    return (
      <main className="min-h-screen bg-[#F6F8FB] flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-600">{t.loadingSession}</p>
      </main>
    );
  }

  if (!user && !guestMode) {
    return (
      <AuthView
        language={language}
        t={t}
        onLanguageChange={handleLanguageChange}
        onGoogleSignIn={handleGoogleSignIn}
        onGuestEnter={handleGuestEnter}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  if (!educationStage) {
    return (
      <StagePicker
        mode="onboarding"
        initialStage=""
        language={language}
        t={t}
        onLanguageChange={handleLanguageChange}
        onSelect={handleStageChange}
      />
    );
  }

  return (
    <WorkspaceView
      user={user}
      isGuest={guestMode}
      guestExpiresAt={guestData?.expiresAt ?? null}
      linkingGoogle={linkingGoogle}
      educationStage={educationStage}
      language={language}
      t={t}
      tasks={guestMode ? guestData?.tasks ?? [] : cloudTasks}
      scheduleBlocks={guestMode ? guestData?.scheduleBlocks ?? [] : cloudSchedule}
      exams={guestMode ? guestData?.exams ?? [] : cloudExams}
      loadingTasks={guestMode ? false : loadingTasks}
      loadError={guestMode ? null : loadError}
      toast={toast}
      onDismissToast={dismissToast}
      onNotify={(msg, tone = 'neutral') => showToast(msg, tone)}
      onLanguageChange={handleLanguageChange}
      onStageChange={handleStageChange}
      onLinkGoogle={handleLinkGoogle}
      onSignOut={handleSignOut}
      onSaveTask={handleSaveTask}
      onToggleTask={handleToggleTask}
      onSoftDeleteTask={handleSoftDeleteTask}
      onRestoreTask={handleRestoreTask}
      onSaveScheduleBlock={handleSaveScheduleBlock}
      onDeleteScheduleBlock={handleDeleteScheduleBlock}
      onSaveExam={handleSaveExam}
      onDeleteExam={handleDeleteExam}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ManhajiApp />
      </MotionConfig>
    </ErrorBoundary>
  );
}
