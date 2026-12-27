import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { MotionConfig } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { AuthView } from './components/AuthView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StagePicker } from './components/StagePickerModal';
import type { TrashItemKind } from './components/TrashModal';
import { WorkspaceView, type ToastState } from './components/WorkspaceView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  clearAppErrorLog,
  installGlobalErrorLogging,
  logAppError,
} from './lib/errorLogger';
import {
  auth,
  db,
  deleteCurrentAuthUser,
  getFriendlyAuthError,
  getFriendlyDataError,
  handleFirestoreError,
  OperationType,
  reauthenticateWithGoogle,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  examFingerprint,
  runWithLock,
  scheduleFingerprint,
  taskFingerprint,
} from './lib/idempotency';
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
  type IssueReportInput,
  type ScheduleFormInput,
  type TaskFormInput,
} from './lib/validation';
import {
  clearAllLocalUserData,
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
  deleteAllUserCloudData,
  hardDeleteExamReminder,
  hardDeleteScheduleBlock,
  hardDeleteTask,
  migrateGuestDataToFirestore,
  restoreExamReminder,
  restoreScheduleBlock,
  restoreTask,
  softDeleteExamReminder,
  softDeleteScheduleBlock,
  softDeleteTask,
  submitIssueReport,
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

installGlobalErrorLogging();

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
  const [authStatusNotice, setAuthStatusNotice] = useState<string | null>(null);

  const [cloudTasks, setCloudTasks] = useState<StudyTask[]>([]);
  const [cloudSchedule, setCloudSchedule] = useState<ScheduleBlock[]>([]);
  const [cloudExams, setCloudExams] = useState<ExamReminder[]>([]);
  const [tasksPending, setTasksPending] = useState(false);
  const [schedulePending, setSchedulePending] = useState(false);
  const [examsPending, setExamsPending] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const languageRef = useRef<Language>(language);
  const migratingRef = useRef(false);
  const guestDataRef = useRef<GuestWorkspaceData | null>(guestData);
  const cloudTasksRef = useRef<StudyTask[]>(cloudTasks);
  const cloudScheduleRef = useRef<ScheduleBlock[]>(cloudSchedule);
  const cloudExamsRef = useRef<ExamReminder[]>(cloudExams);
  const wasOfflineRef = useRef(false);

  guestDataRef.current = guestData;
  cloudTasksRef.current = cloudTasks;
  cloudScheduleRef.current = cloudSchedule;
  cloudExamsRef.current = cloudExams;

  const isOnline = useOnlineStatus();
  const hasPendingWrites = tasksPending || schedulePending || examsPending;
  const t = COPY[language];

  useEffect(() => {
    languageRef.current = language;
    applyDocumentLanguage(language);
    persistLanguage(language);
  }, [language]);

  const showToast = useCallback(
    (
      message: string,
      tone: 'neutral' | 'error' = 'neutral',
      undoItem?: { kind: TrashItemKind; id: string }
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), message, tone, undoItem });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, undoItem ? 6000 : 3400);
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);

  // Announce reconnection cleanly so users know queued offline edits are syncing
  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
    } else if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      showToast(COPY[languageRef.current].toastBackOnline);
    }
  }, [isOnline, showToast]);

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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);

      if (nextUser) {
        if (migratingRef.current) {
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
        setTasksPending(false);
        setSchedulePending(false);
        setExamsPending(false);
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

  // Live owner-scoped Firestore listeners with metadata tracking for offline/pending writes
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
      { includeMetadataChanges: true },
      (snapshot) => {
        setTasksPending(snapshot.metadata.hasPendingWrites);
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
          // Friendly banner remains visible
        }
      }
    );

    const unsubSchedule = onSnapshot(
      scheduleQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        setSchedulePending(snapshot.metadata.hasPendingWrites);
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
            isDeleted: Boolean(data.isDeleted),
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
          // Logged safely
        }
      }
    );

    const unsubExams = onSnapshot(
      examsQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        setExamsPending(snapshot.metadata.hasPendingWrites);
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
            isDeleted: Boolean(data.isDeleted),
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
          // Logged safely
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
    if (!allowClientAction('auth-google', RATE_LIMITS.authPopup.maxCalls, RATE_LIMITS.authPopup.windowMs)) {
      setAuthError(COPY[languageRef.current].errorRateLimit);
      return;
    }
    await runWithLock('auth-google-signin', async () => {
      setSigningIn(true);
      setAuthError(null);
      setAuthStatusNotice(null);
      try {
        await signInWithGoogle();
      } catch (error) {
        setAuthError(getFriendlyAuthError(error, COPY[languageRef.current]));
      } finally {
        setSigningIn(false);
      }
    });
  }, []);

  const handleGuestEnter = useCallback(() => {
    setAuthError(null);
    setAuthStatusNotice(null);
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
    if (!allowClientAction('auth-link-google', RATE_LIMITS.migration.maxCalls, RATE_LIMITS.migration.windowMs)) {
      showToast(COPY[languageRef.current].errorRateLimit, 'error');
      return;
    }
    const currentGuest = guestDataRef.current;
    if (!currentGuest) return;

    await runWithLock('auth-link-google-lock', async () => {
      setLinkingGoogle(true);
      migratingRef.current = true;
      try {
        const cred = await signInWithGoogle();
        const profile = await migrateGuestDataToFirestore(
          cred.user,
          currentGuest,
          languageRef.current
        );
        clearGuestWorkspace();
        setGuestData(null);
        setGuestMode(false);
        setEducationStage(profile.educationStage || currentGuest.educationStage);
        setProfileReady(true);
        showToast(COPY[languageRef.current].toastGuestLinked);
      } catch (error) {
        const friendly = getFriendlyAuthError(error, COPY[languageRef.current]);
        showToast(friendly, 'error');
      } finally {
        migratingRef.current = false;
        setLinkingGoogle(false);
      }
    });
  }, [showToast]);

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
    } catch (error) {
      logAppError('auth', error, 'sign-out');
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

  // ---------- Task Handlers (Deduplicated + Locked + Offline Queued) ----------

  const handleSaveTask = useCallback(
    async (input: TaskFormInput, existingTask: StudyTask | null) => {
      const fp = taskFingerprint(input.title, input.subject, input.dueDate);
      const lockKey = existingTask ? `task-edit:${existingTask.id}` : `task-create:${fp}`;

      const result = await runWithLock(lockKey, async () => {
        const activeList = guestMode
          ? (guestDataRef.current?.tasks ?? []).filter((x) => !x.isDeleted)
          : cloudTasksRef.current.filter((x) => !x.isDeleted);

        if (!existingTask) {
          const duplicate = activeList.some(
            (x) => taskFingerprint(x.title, x.subject, x.dueDate) === fp
          );
          if (duplicate) {
            showToast(COPY[languageRef.current].toastDuplicateSkipped);
            return;
          }
        }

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
      });

      if (!result.executed) return;
    },
    [guestMode, uid, updateGuestState, showToast]
  );

  const handleToggleTask = useCallback(
    async (task: StudyTask) => {
      await runWithLock(`task-toggle:${task.id}`, async () => {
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
      });
    },
    [guestMode, updateGuestState, showToast]
  );

  const handleSoftDeleteTask = useCallback(
    async (task: StudyTask) => {
      await runWithLock(`task-del:${task.id}`, async () => {
        if (guestMode) {
          updateGuestState((prev) => ({
            ...prev,
            tasks: prev.tasks.map((item) =>
              item.id === task.id ? { ...item, isDeleted: true } : item
            ),
          }));
          showToast(COPY[languageRef.current].toastDeleted, 'neutral', {
            kind: 'task',
            id: task.id,
          });
          return;
        }

        try {
          await softDeleteTask(task.id);
          showToast(COPY[languageRef.current].toastDeleted, 'neutral', {
            kind: 'task',
            id: task.id,
          });
        } catch (error) {
          showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
        }
      });
    },
    [guestMode, updateGuestState, showToast]
  );

  // ---------- Weekly Schedule Handlers ----------

  const handleSaveScheduleBlock = useCallback(
    async (input: ScheduleFormInput, existing: ScheduleBlock | null) => {
      const fp = scheduleFingerprint(input.dayOfWeek, input.startTime, input.endTime, input.title);
      const lockKey = existing ? `sched-edit:${existing.id}` : `sched-create:${fp}`;

      await runWithLock(lockKey, async () => {
        const activeList = guestMode
          ? (guestDataRef.current?.scheduleBlocks ?? []).filter((x) => !x.isDeleted)
          : cloudScheduleRef.current.filter((x) => !x.isDeleted);

        if (!existing) {
          const duplicate = activeList.some(
            (x) => scheduleFingerprint(x.dayOfWeek, x.startTime, x.endTime, x.title) === fp
          );
          if (duplicate) {
            showToast(COPY[languageRef.current].toastDuplicateSkipped);
            return;
          }
        }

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
              isDeleted: false,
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
      });
    },
    [guestMode, uid, updateGuestState, showToast]
  );

  const handleSoftDeleteScheduleBlock = useCallback(
    async (blockId: string) => {
      await runWithLock(`sched-del:${blockId}`, async () => {
        if (guestMode) {
          updateGuestState((prev) => ({
            ...prev,
            scheduleBlocks: prev.scheduleBlocks.map((b) =>
              b.id === blockId ? { ...b, isDeleted: true } : b
            ),
          }));
          showToast(COPY[languageRef.current].toastSessionDeleted, 'neutral', {
            kind: 'schedule',
            id: blockId,
          });
          return;
        }
        try {
          await softDeleteScheduleBlock(blockId);
          showToast(COPY[languageRef.current].toastSessionDeleted, 'neutral', {
            kind: 'schedule',
            id: blockId,
          });
        } catch (error) {
          showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
        }
      });
    },
    [guestMode, updateGuestState, showToast]
  );

  // ---------- Exam Handlers ----------

  const handleSaveExam = useCallback(
    async (input: ExamFormInput, existing: ExamReminder | null) => {
      const fp = examFingerprint(input.title, input.subject, input.examDate);
      const lockKey = existing ? `exam-edit:${existing.id}` : `exam-create:${fp}`;

      await runWithLock(lockKey, async () => {
        const activeList = guestMode
          ? (guestDataRef.current?.exams ?? []).filter((x) => !x.isDeleted)
          : cloudExamsRef.current.filter((x) => !x.isDeleted);

        if (!existing) {
          const duplicate = activeList.some(
            (x) => examFingerprint(x.title, x.subject, x.examDate) === fp
          );
          if (duplicate) {
            showToast(COPY[languageRef.current].toastDuplicateSkipped);
            return;
          }
        }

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
              isDeleted: false,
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
      });
    },
    [guestMode, uid, updateGuestState, showToast]
  );

  const handleSoftDeleteExam = useCallback(
    async (examId: string) => {
      await runWithLock(`exam-del:${examId}`, async () => {
        if (guestMode) {
          updateGuestState((prev) => ({
            ...prev,
            exams: prev.exams.map((ex) => (ex.id === examId ? { ...ex, isDeleted: true } : ex)),
          }));
          showToast(COPY[languageRef.current].toastExamDeleted, 'neutral', {
            kind: 'exam',
            id: examId,
          });
          return;
        }
        try {
          await softDeleteExamReminder(examId);
          showToast(COPY[languageRef.current].toastExamDeleted, 'neutral', {
            kind: 'exam',
            id: examId,
          });
        } catch (error) {
          showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
        }
      });
    },
    [guestMode, updateGuestState, showToast]
  );

  // ---------- Unified Recoverable Restore & Permanent Delete ----------

  const handleRestoreItem = useCallback(
    async (kind: TrashItemKind, id: string) => {
      await runWithLock(`restore:${kind}:${id}`, async () => {
        if (guestMode) {
          updateGuestState((prev) => ({
            ...prev,
            tasks:
              kind === 'task'
                ? prev.tasks.map((x) => (x.id === id ? { ...x, isDeleted: false } : x))
                : prev.tasks,
            scheduleBlocks:
              kind === 'schedule'
                ? prev.scheduleBlocks.map((x) => (x.id === id ? { ...x, isDeleted: false } : x))
                : prev.scheduleBlocks,
            exams:
              kind === 'exam'
                ? prev.exams.map((x) => (x.id === id ? { ...x, isDeleted: false } : x))
                : prev.exams,
          }));
          showToast(COPY[languageRef.current].toastRestored);
          return;
        }

        try {
          if (kind === 'task') await restoreTask(id);
          else if (kind === 'schedule') await restoreScheduleBlock(id);
          else await restoreExamReminder(id);
          showToast(COPY[languageRef.current].toastRestored);
        } catch (error) {
          showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
        }
      });
    },
    [guestMode, updateGuestState, showToast]
  );

  const handlePermanentDeleteItem = useCallback(
    async (kind: TrashItemKind, id: string) => {
      await runWithLock(`hard-del:${kind}:${id}`, async () => {
        if (guestMode) {
          updateGuestState((prev) => ({
            ...prev,
            tasks: kind === 'task' ? prev.tasks.filter((x) => x.id !== id) : prev.tasks,
            scheduleBlocks:
              kind === 'schedule'
                ? prev.scheduleBlocks.filter((x) => x.id !== id)
                : prev.scheduleBlocks,
            exams: kind === 'exam' ? prev.exams.filter((x) => x.id !== id) : prev.exams,
          }));
          showToast(COPY[languageRef.current].toastItemPermanentDeleted);
          return;
        }

        try {
          if (kind === 'task') await hardDeleteTask(id);
          else if (kind === 'schedule') await hardDeleteScheduleBlock(id);
          else await hardDeleteExamReminder(id);
          showToast(COPY[languageRef.current].toastItemPermanentDeleted);
        } catch (error) {
          showToast(getFriendlyDataError(error, COPY[languageRef.current]), 'error');
        }
      });
    },
    [guestMode, updateGuestState, showToast]
  );

  // ---------- Issue Reporting & Permanent Account Deletion ----------

  const handleSubmitIssueReport = useCallback(
    async (input: IssueReportInput, errorCode: string) => {
      if (!uid || guestMode) return;
      if (
        !allowClientAction(
          'issue-report',
          RATE_LIMITS.issueReport.maxCalls,
          RATE_LIMITS.issueReport.windowMs
        )
      ) {
        throw new Error('rate-limited');
      }
      await runWithLock('submit-issue-report', async () => {
        await submitIssueReport(uid, input, languageRef.current, errorCode);
        showToast(COPY[languageRef.current].toastReportSubmitted);
      });
    },
    [uid, guestMode, showToast]
  );

  const handleDeleteAccount = useCallback(async (): Promise<string | null> => {
    const tNow = COPY[languageRef.current];
    if (
      !allowClientAction(
        'account-delete',
        RATE_LIMITS.accountDelete.maxCalls,
        RATE_LIMITS.accountDelete.windowMs
      )
    ) {
      return tNow.errorRateLimit;
    }

    if (guestMode) {
      clearAllLocalUserData();
      clearAppErrorLog();
      dismissToast();
      setGuestData(null);
      setGuestMode(false);
      setEducationStage('');
      setAuthStatusNotice(tNow.toastGuestDataCleared);
      return null;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) return tNow.errorDeleteAccountFailed;

    const locked = await runWithLock('delete-account-forever', async () => {
      // Re-authenticate first so cancelling never leaves a half-deleted account
      try {
        await reauthenticateWithGoogle(currentUser);
      } catch (error) {
        logAppError('auth', error, 'reauth-before-delete');
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code)
            : '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          return tNow.errorDeleteAccountCancelled;
        }
        if (code === 'auth/popup-blocked') {
          return tNow.errorAuthPopupBlocked;
        }
        return tNow.errorDeleteAccountFailed;
      }

      try {
        await deleteAllUserCloudData(currentUser.uid);
        await deleteCurrentAuthUser(currentUser);
        clearAllLocalUserData();
        clearAppErrorLog();
        dismissToast();
        setCloudTasks([]);
        setCloudSchedule([]);
        setCloudExams([]);
        setEducationStage('');
        setAuthStatusNotice(tNow.toastAccountDeleted);
        return null;
      } catch (error) {
        logAppError('auth', error, 'delete-account-exec');
        return tNow.errorDeleteAccountFailed;
      }
    });

    return locked.executed ? (locked.value ?? null) : null;
  }, [guestMode, dismissToast]);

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
        statusNotice={authStatusNotice}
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
      isOnline={isOnline}
      hasPendingWrites={hasPendingWrites}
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
      onSaveScheduleBlock={handleSaveScheduleBlock}
      onSoftDeleteScheduleBlock={handleSoftDeleteScheduleBlock}
      onSaveExam={handleSaveExam}
      onSoftDeleteExam={handleSoftDeleteExam}
      onRestoreItem={handleRestoreItem}
      onPermanentDeleteItem={handlePermanentDeleteItem}
      onSubmitIssueReport={handleSubmitIssueReport}
      onDeleteAccount={handleDeleteAccount}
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
