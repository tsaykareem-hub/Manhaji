import type { TaskPriority, TranslationCopy } from './i18n';

// Constants mirrored verbatim from firebase-blueprint.json
export const USER_CONSTRAINTS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  uidMaxLength: 128,
  displayNameMaxLength: 100,
  emailMaxLength: 254,
  allowedStages: ['', 'primary', 'middle', 'secondary', 'university'] as const,
} as const;

export const TASK_CONSTRAINTS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  titleMinLength: 1,
  titleMaxLength: 160,
  subjectMaxLength: 80,
  notesMaxLength: 600,
  dueDatePattern: /^$|^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  dueDateMaxLength: 10,
  allowedPriorities: ['low', 'medium', 'high'] as const,
} as const;

export const SCHEDULE_CONSTRAINTS = {
  titleMinLength: 1,
  titleMaxLength: 120,
  subjectMaxLength: 80,
  notesMaxLength: 300,
  timePattern: /^([01]\d|2[0-3]):[0-5]\d$/,
} as const;

export const EXAM_CONSTRAINTS = {
  titleMinLength: 1,
  titleMaxLength: 140,
  subjectMaxLength: 80,
  locationMaxLength: 100,
  notesMaxLength: 400,
  requiredDatePattern: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  optionalTimePattern: /^$|^([01]\d|2[0-3]):[0-5]\d$/,
} as const;

export const REPORT_CONSTRAINTS = {
  descriptionMinLength: 5,
  descriptionMaxLength: 1000,
  errorCodeMaxLength: 64,
  allowedCategories: ['bug', 'suggestion', 'account', 'other'] as const,
  allowedPages: ['tasks', 'schedule', 'exams', 'timer', 'account', 'other'] as const,
} as const;

export type IssueCategory = (typeof REPORT_CONSTRAINTS.allowedCategories)[number];
export type IssuePage = (typeof REPORT_CONSTRAINTS.allowedPages)[number];

export type EducationStage = 'primary' | 'middle' | 'secondary' | 'university';

const CONTROL_CHARS_INLINE = /[\u0000-\u001F\u007F]/g;
const CONTROL_CHARS_MULTILINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function sanitizeInlineText(value: string, maxLength: number): string {
  return value
    .replace(CONTROL_CHARS_INLINE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeMultilineText(value: string, maxLength: number): string {
  return value
    .replace(/\r\n/g, '\n')
    .replace(CONTROL_CHARS_MULTILINE, '')
    .trim()
    .slice(0, maxLength);
}

export function isValidEducationStage(val: unknown): val is EducationStage {
  return val === 'primary' || val === 'middle' || val === 'secondary' || val === 'university';
}

export function generateValidId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const rand = Math.random().toString(36).slice(2, 12);
  return `item-${Date.now()}-${rand}`;
}

export interface TaskFormInput {
  title: string;
  subject: string;
  notes: string;
  dueDate: string;
  priority: TaskPriority;
}

export interface ScheduleFormInput {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  title: string;
  subject: string;
  notes: string;
}

export interface ExamFormInput {
  title: string;
  subject: string;
  examDate: string;
  examTime: string;
  location: string;
  notes: string;
}

export interface IssueReportInput {
  category: IssueCategory;
  page: IssuePage;
  description: string;
  includeDiagnostics: boolean;
}

export interface ValidationResult<T> {
  valid: boolean;
  error?: string;
  sanitized?: T;
}

export function validateTaskInput(
  raw: TaskFormInput,
  t: TranslationCopy
): ValidationResult<TaskFormInput> {
  const cleanTitleRaw = raw.title.replace(CONTROL_CHARS_INLINE, ' ').trim();
  const cleanSubjectRaw = raw.subject.replace(CONTROL_CHARS_INLINE, ' ').trim();
  const cleanNotesRaw = raw.notes.replace(/\r\n/g, '\n').replace(CONTROL_CHARS_MULTILINE, '').trim();
  const cleanDueDate = raw.dueDate.trim();

  if (cleanTitleRaw.length < TASK_CONSTRAINTS.titleMinLength) {
    return { valid: false, error: t.errorTitleRequired };
  }
  if (cleanTitleRaw.length > TASK_CONSTRAINTS.titleMaxLength) {
    return { valid: false, error: t.errorTitleTooLong };
  }
  if (cleanSubjectRaw.length > TASK_CONSTRAINTS.subjectMaxLength) {
    return { valid: false, error: t.errorSubjectTooLong };
  }
  if (cleanNotesRaw.length > TASK_CONSTRAINTS.notesMaxLength) {
    return { valid: false, error: t.errorNotesTooLong };
  }
  if (cleanDueDate && !TASK_CONSTRAINTS.dueDatePattern.test(cleanDueDate)) {
    return { valid: false, error: t.errorInvalidDate };
  }

  const safePriority: TaskPriority = TASK_CONSTRAINTS.allowedPriorities.includes(raw.priority)
    ? raw.priority
    : 'medium';

  return {
    valid: true,
    sanitized: {
      title: sanitizeInlineText(cleanTitleRaw, TASK_CONSTRAINTS.titleMaxLength),
      subject: sanitizeInlineText(cleanSubjectRaw, TASK_CONSTRAINTS.subjectMaxLength),
      notes: sanitizeMultilineText(cleanNotesRaw, TASK_CONSTRAINTS.notesMaxLength),
      dueDate: cleanDueDate.slice(0, TASK_CONSTRAINTS.dueDateMaxLength),
      priority: safePriority,
    },
  };
}

export function validateScheduleInput(
  raw: ScheduleFormInput,
  t: TranslationCopy
): ValidationResult<ScheduleFormInput> {
  const cleanTitle = raw.title.replace(CONTROL_CHARS_INLINE, ' ').trim();
  const cleanSubject = raw.subject.replace(CONTROL_CHARS_INLINE, ' ').trim();
  const cleanNotes = raw.notes.replace(/\r\n/g, '\n').replace(CONTROL_CHARS_MULTILINE, '').trim();
  const cleanStart = raw.startTime.trim();
  const cleanEnd = raw.endTime.trim();

  if (cleanTitle.length < SCHEDULE_CONSTRAINTS.titleMinLength) {
    return { valid: false, error: t.errorSessionTitleRequired };
  }
  if (cleanTitle.length > SCHEDULE_CONSTRAINTS.titleMaxLength) {
    return { valid: false, error: t.errorTitleTooLong };
  }
  if (cleanSubject.length > SCHEDULE_CONSTRAINTS.subjectMaxLength) {
    return { valid: false, error: t.errorSubjectTooLong };
  }
  if (cleanNotes.length > SCHEDULE_CONSTRAINTS.notesMaxLength) {
    return { valid: false, error: t.errorNotesTooLong };
  }
  if (!Number.isInteger(raw.dayOfWeek) || raw.dayOfWeek < 0 || raw.dayOfWeek > 6) {
    return { valid: false, error: t.errorInvalidDay };
  }
  if (
    !SCHEDULE_CONSTRAINTS.timePattern.test(cleanStart) ||
    !SCHEDULE_CONSTRAINTS.timePattern.test(cleanEnd)
  ) {
    return { valid: false, error: t.errorInvalidTimeRange };
  }
  if (cleanEnd <= cleanStart) {
    return { valid: false, error: t.errorEndBeforeStart };
  }

  return {
    valid: true,
    sanitized: {
      dayOfWeek: raw.dayOfWeek,
      startTime: cleanStart,
      endTime: cleanEnd,
      title: sanitizeInlineText(cleanTitle, SCHEDULE_CONSTRAINTS.titleMaxLength),
      subject: sanitizeInlineText(cleanSubject, SCHEDULE_CONSTRAINTS.subjectMaxLength),
      notes: sanitizeMultilineText(cleanNotes, SCHEDULE_CONSTRAINTS.notesMaxLength),
    },
  };
}

export function validateExamInput(
  raw: ExamFormInput,
  t: TranslationCopy
): ValidationResult<ExamFormInput> {
  const cleanTitle = raw.title.replace(CONTROL_CHARS_INLINE, ' ').trim();
  const cleanSubject = raw.subject.replace(CONTROL_CHARS_INLINE, ' ').trim();
  const cleanDate = raw.examDate.trim();
  const cleanTime = raw.examTime.trim();
  const cleanLocation = raw.location.replace(CONTROL_CHARS_INLINE, ' ').trim();
  const cleanNotes = raw.notes.replace(/\r\n/g, '\n').replace(CONTROL_CHARS_MULTILINE, '').trim();

  if (cleanTitle.length < EXAM_CONSTRAINTS.titleMinLength) {
    return { valid: false, error: t.errorExamTitleRequired };
  }
  if (cleanTitle.length > EXAM_CONSTRAINTS.titleMaxLength) {
    return { valid: false, error: t.errorTitleTooLong };
  }
  if (cleanSubject.length > EXAM_CONSTRAINTS.subjectMaxLength) {
    return { valid: false, error: t.errorSubjectTooLong };
  }
  if (!EXAM_CONSTRAINTS.requiredDatePattern.test(cleanDate)) {
    return { valid: false, error: t.errorExamDateRequired };
  }
  if (cleanTime && !EXAM_CONSTRAINTS.optionalTimePattern.test(cleanTime)) {
    return { valid: false, error: t.errorInvalidTimeRange };
  }
  if (cleanLocation.length > EXAM_CONSTRAINTS.locationMaxLength) {
    return { valid: false, error: t.errorLocationTooLong };
  }
  if (cleanNotes.length > EXAM_CONSTRAINTS.notesMaxLength) {
    return { valid: false, error: t.errorNotesTooLong };
  }

  return {
    valid: true,
    sanitized: {
      title: sanitizeInlineText(cleanTitle, EXAM_CONSTRAINTS.titleMaxLength),
      subject: sanitizeInlineText(cleanSubject, EXAM_CONSTRAINTS.subjectMaxLength),
      examDate: cleanDate,
      examTime: cleanTime,
      location: sanitizeInlineText(cleanLocation, EXAM_CONSTRAINTS.locationMaxLength),
      notes: sanitizeMultilineText(cleanNotes, EXAM_CONSTRAINTS.notesMaxLength),
    },
  };
}

export function validateIssueReportInput(
  raw: IssueReportInput,
  t: TranslationCopy
): ValidationResult<IssueReportInput> {
  const cleanDescription = sanitizeMultilineText(
    raw.description,
    REPORT_CONSTRAINTS.descriptionMaxLength + 50
  );

  if (cleanDescription.length < REPORT_CONSTRAINTS.descriptionMinLength) {
    return { valid: false, error: t.errorReportTooShort };
  }
  if (cleanDescription.length > REPORT_CONSTRAINTS.descriptionMaxLength) {
    return { valid: false, error: t.errorReportTooLong };
  }

  const safeCategory: IssueCategory = REPORT_CONSTRAINTS.allowedCategories.includes(raw.category)
    ? raw.category
    : 'bug';
  const safePage: IssuePage = REPORT_CONSTRAINTS.allowedPages.includes(raw.page)
    ? raw.page
    : 'other';

  return {
    valid: true,
    sanitized: {
      category: safeCategory,
      page: safePage,
      description: cleanDescription.slice(0, REPORT_CONSTRAINTS.descriptionMaxLength),
      includeDiagnostics: Boolean(raw.includeDiagnostics),
    },
  };
}
