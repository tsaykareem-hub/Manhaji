import { getTodayIso } from '../lib/i18n';
import {
  EXAM_CONSTRAINTS,
  isValidEducationStage,
  SCHEDULE_CONSTRAINTS,
  sanitizeInlineText,
  sanitizeMultilineText,
  TASK_CONSTRAINTS,
  type EducationStage,
} from '../lib/validation';
import type { ExamReminder, ScheduleBlock, StudyTask } from './taskService';

const GUEST_STORAGE_KEY = 'manhaji_guest_workspace_v2';
const TIMER_STATS_KEY = 'manhaji_timer_stats_v1';
export const GUEST_TTL_MS = 24 * 60 * 60 * 1000;

export interface GuestWorkspaceData {
  createdAt: number;
  expiresAt: number;
  educationStage: EducationStage | '';
  tasks: StudyTask[];
  scheduleBlocks: ScheduleBlock[];
  exams: ExamReminder[];
}

export interface TimerDailyStats {
  date: string;
  sessions: number;
  focusMinutes: number;
}

function sanitizeStoredTask(raw: unknown): StudyTask | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && TASK_CONSTRAINTS.idPattern.test(obj.id)
    ? obj.id.slice(0, TASK_CONSTRAINTS.idMaxLength)
    : '';
  const title = typeof obj.title === 'string'
    ? sanitizeInlineText(obj.title, TASK_CONSTRAINTS.titleMaxLength)
    : '';
  if (!id || !title) return null;

  const priority =
    obj.priority === 'low' || obj.priority === 'high' || obj.priority === 'medium'
      ? obj.priority
      : 'medium';
  const status = obj.status === 'done' ? 'done' : 'todo';
  const dueDate =
    typeof obj.dueDate === 'string' && TASK_CONSTRAINTS.dueDatePattern.test(obj.dueDate)
      ? obj.dueDate
      : '';

  return {
    id,
    ownerId: 'guest',
    title,
    subject:
      typeof obj.subject === 'string'
        ? sanitizeInlineText(obj.subject, TASK_CONSTRAINTS.subjectMaxLength)
        : '',
    notes:
      typeof obj.notes === 'string'
        ? sanitizeMultilineText(obj.notes, TASK_CONSTRAINTS.notesMaxLength)
        : '',
    dueDate,
    priority,
    status,
    isDeleted: Boolean(obj.isDeleted),
    createdAt: null,
    updatedAt: null,
  };
}

function sanitizeStoredBlock(raw: unknown): ScheduleBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && TASK_CONSTRAINTS.idPattern.test(obj.id)
    ? obj.id.slice(0, TASK_CONSTRAINTS.idMaxLength)
    : '';
  const title = typeof obj.title === 'string'
    ? sanitizeInlineText(obj.title, SCHEDULE_CONSTRAINTS.titleMaxLength)
    : '';
  const startTime = typeof obj.startTime === 'string' ? obj.startTime : '';
  const endTime = typeof obj.endTime === 'string' ? obj.endTime : '';
  const dayOfWeek = typeof obj.dayOfWeek === 'number' ? obj.dayOfWeek : -1;

  if (
    !id ||
    !title ||
    !Number.isInteger(dayOfWeek) ||
    dayOfWeek < 0 ||
    dayOfWeek > 6 ||
    !SCHEDULE_CONSTRAINTS.timePattern.test(startTime) ||
    !SCHEDULE_CONSTRAINTS.timePattern.test(endTime) ||
    endTime <= startTime
  ) {
    return null;
  }

  return {
    id,
    ownerId: 'guest',
    dayOfWeek,
    startTime,
    endTime,
    title,
    subject:
      typeof obj.subject === 'string'
        ? sanitizeInlineText(obj.subject, SCHEDULE_CONSTRAINTS.subjectMaxLength)
        : '',
    notes:
      typeof obj.notes === 'string'
        ? sanitizeMultilineText(obj.notes, SCHEDULE_CONSTRAINTS.notesMaxLength)
        : '',
    isDeleted: Boolean(obj.isDeleted),
    createdAt: null,
    updatedAt: null,
  };
}

function sanitizeStoredExam(raw: unknown): ExamReminder | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && TASK_CONSTRAINTS.idPattern.test(obj.id)
    ? obj.id.slice(0, TASK_CONSTRAINTS.idMaxLength)
    : '';
  const title = typeof obj.title === 'string'
    ? sanitizeInlineText(obj.title, EXAM_CONSTRAINTS.titleMaxLength)
    : '';
  const examDate = typeof obj.examDate === 'string' ? obj.examDate : '';
  const examTime = typeof obj.examTime === 'string' ? obj.examTime : '';

  if (
    !id ||
    !title ||
    !EXAM_CONSTRAINTS.requiredDatePattern.test(examDate) ||
    (examTime && !EXAM_CONSTRAINTS.optionalTimePattern.test(examTime))
  ) {
    return null;
  }

  return {
    id,
    ownerId: 'guest',
    title,
    subject:
      typeof obj.subject === 'string'
        ? sanitizeInlineText(obj.subject, EXAM_CONSTRAINTS.subjectMaxLength)
        : '',
    examDate,
    examTime,
    location:
      typeof obj.location === 'string'
        ? sanitizeInlineText(obj.location, EXAM_CONSTRAINTS.locationMaxLength)
        : '',
    notes:
      typeof obj.notes === 'string'
        ? sanitizeMultilineText(obj.notes, EXAM_CONSTRAINTS.notesMaxLength)
        : '',
    isDeleted: Boolean(obj.isDeleted),
    createdAt: null,
    updatedAt: null,
  };
}

export function createFreshGuestWorkspace(): GuestWorkspaceData {
  const now = Date.now();
  return {
    createdAt: now,
    expiresAt: now + GUEST_TTL_MS,
    educationStage: '',
    tasks: [],
    scheduleBlocks: [],
    exams: [],
  };
}

export function loadGuestWorkspace(): { data: GuestWorkspaceData | null; expired: boolean } {
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return { data: null, expired: false };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const createdAt = typeof parsed.createdAt === 'number' ? parsed.createdAt : 0;
    const expiresAt = typeof parsed.expiresAt === 'number' ? parsed.expiresAt : 0;

    const now = Date.now();
    if (
      !Number.isFinite(createdAt) ||
      !Number.isFinite(expiresAt) ||
      createdAt <= 0 ||
      createdAt > now + 60_000 ||
      expiresAt <= createdAt
    ) {
      window.localStorage.removeItem(GUEST_STORAGE_KEY);
      return { data: null, expired: true };
    }

    const boundedExpiresAt = Math.min(expiresAt, createdAt + GUEST_TTL_MS);
    if (now >= boundedExpiresAt) {
      window.localStorage.removeItem(GUEST_STORAGE_KEY);
      return { data: null, expired: true };
    }

    const educationStage: EducationStage | '' = isValidEducationStage(parsed.educationStage)
      ? parsed.educationStage
      : '';
    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks.map(sanitizeStoredTask).filter((x): x is StudyTask => x !== null).slice(0, 100)
      : [];
    const scheduleBlocks = Array.isArray(parsed.scheduleBlocks)
      ? parsed.scheduleBlocks
          .map(sanitizeStoredBlock)
          .filter((x): x is ScheduleBlock => x !== null)
          .slice(0, 100)
      : [];
    const exams = Array.isArray(parsed.exams)
      ? parsed.exams.map(sanitizeStoredExam).filter((x): x is ExamReminder => x !== null).slice(0, 50)
      : [];

    return {
      data: {
        createdAt,
        expiresAt,
        educationStage,
        tasks,
        scheduleBlocks,
        exams,
      },
      expired: false,
    };
  } catch {
    return { data: null, expired: false };
  }
}

export function saveGuestWorkspace(data: GuestWorkspaceData): void {
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function clearGuestWorkspace(): void {
  try {
    window.localStorage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function clearAllLocalUserData(): void {
  clearGuestWorkspace();
  try {
    window.localStorage.removeItem(TIMER_STATS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadTimerStats(): TimerDailyStats {
  const today = getTodayIso();
  try {
    const raw = window.localStorage.getItem(TIMER_STATS_KEY);
    if (!raw) return { date: today, sessions: 0, focusMinutes: 0 };
    const parsed = JSON.parse(raw) as Partial<TimerDailyStats>;
    if (parsed.date !== today) {
      return { date: today, sessions: 0, focusMinutes: 0 };
    }
    return {
      date: today,
      sessions: typeof parsed.sessions === 'number' && parsed.sessions >= 0 ? Math.floor(parsed.sessions) : 0,
      focusMinutes:
        typeof parsed.focusMinutes === 'number' && parsed.focusMinutes >= 0
          ? Math.floor(parsed.focusMinutes)
          : 0,
    };
  } catch {
    return { date: today, sessions: 0, focusMinutes: 0 };
  }
}

export function recordFocusSession(minutes: number): TimerDailyStats {
  const current = loadTimerStats();
  const next: TimerDailyStats = {
    date: getTodayIso(),
    sessions: current.sessions + 1,
    focusMinutes: current.focusMinutes + Math.max(1, Math.round(minutes)),
  };
  try {
    window.localStorage.setItem(TIMER_STATS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
