import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  examFingerprint,
  scheduleFingerprint,
  taskFingerprint,
} from '../lib/idempotency';
import type { Language, TaskPriority, TaskStatus } from '../lib/i18n';
import {
  generateValidId,
  isValidEducationStage,
  REPORT_CONSTRAINTS,
  sanitizeInlineText,
  USER_CONSTRAINTS,
  type EducationStage,
  type ExamFormInput,
  type IssueReportInput,
  type ScheduleFormInput,
  type TaskFormInput,
} from '../lib/validation';
import type { GuestWorkspaceData } from './guestStore';

export interface StudyTask {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  notes: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  isDeleted: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ScheduleBlock {
  id: string;
  ownerId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  title: string;
  subject: string;
  notes: string;
  isDeleted: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ExamReminder {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  examDate: string;
  examTime: string;
  location: string;
  notes: string;
  isDeleted: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SyncedUserProfile {
  preferredLanguage: Language;
  educationStage: EducationStage | '';
}

export async function syncUserProfile(
  user: User,
  preferredLanguage: Language,
  fallbackStage: EducationStage | '' = ''
): Promise<SyncedUserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  const cleanName = sanitizeInlineText(user.displayName ?? '', USER_CONSTRAINTS.displayNameMaxLength);
  const cleanEmail = (user.email ?? '').trim().slice(0, USER_CONSTRAINTS.emailMaxLength);

  if (!cleanEmail) {
    return { preferredLanguage, educationStage: fallbackStage };
  }

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: cleanName,
        email: cleanEmail,
        preferredLanguage,
        educationStage: fallbackStage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { preferredLanguage, educationStage: fallbackStage };
    }

    const data = snap.data();
    const existingLang: Language =
      data.preferredLanguage === 'en' || data.preferredLanguage === 'ar'
        ? data.preferredLanguage
        : preferredLanguage;
    const existingStage: EducationStage | '' = isValidEducationStage(data.educationStage)
      ? data.educationStage
      : '';

    const updates: Record<string, unknown> = {};
    if (data.displayName !== cleanName) {
      updates.displayName = cleanName;
    }
    if (!existingStage && fallbackStage) {
      updates.educationStage = fallbackStage;
    }
    if (Object.keys(updates).length > 0) {
      updates.updatedAt = serverTimestamp();
      await updateDoc(userRef, updates);
    }

    return {
      preferredLanguage: existingLang,
      educationStage: existingStage || fallbackStage,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserLanguage(uid: string, language: Language): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      preferredLanguage: language,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserStage(uid: string, stage: EducationStage): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      educationStage: stage,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Tasks CRUD & Recoverable Soft Delete ----------

export async function createTask(uid: string, input: TaskFormInput): Promise<string> {
  const taskId = generateValidId();
  const path = `tasks/${taskId}`;
  try {
    await setDoc(doc(db, 'tasks', taskId), {
      id: taskId,
      ownerId: uid,
      title: input.title,
      subject: input.subject,
      notes: input.notes,
      dueDate: input.dueDate,
      priority: input.priority,
      status: 'todo',
      isDeleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return taskId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskDetails(task: StudyTask, input: TaskFormInput): Promise<boolean> {
  const isUnchanged =
    task.title === input.title &&
    task.subject === input.subject &&
    task.notes === input.notes &&
    task.dueDate === input.dueDate &&
    task.priority === input.priority;

  if (isUnchanged) return false;

  const path = `tasks/${task.id}`;
  try {
    await updateDoc(doc(db, 'tasks', task.id), {
      title: input.title,
      subject: input.subject,
      notes: input.notes,
      dueDate: input.dueDate,
      priority: input.priority,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleTaskStatus(task: StudyTask): Promise<TaskStatus> {
  const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
  const path = `tasks/${task.id}`;
  try {
    await updateDoc(doc(db, 'tasks', task.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    return nextStatus;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function softDeleteTask(taskId: string): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      isDeleted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function restoreTask(taskId: string): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      isDeleted: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function hardDeleteTask(taskId: string): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Weekly Schedule CRUD & Recoverable Soft Delete ----------

export async function createScheduleBlock(uid: string, input: ScheduleFormInput): Promise<string> {
  const blockId = generateValidId();
  const path = `scheduleBlocks/${blockId}`;
  try {
    await setDoc(doc(db, 'scheduleBlocks', blockId), {
      id: blockId,
      ownerId: uid,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
      title: input.title,
      subject: input.subject,
      notes: input.notes,
      isDeleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return blockId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateScheduleBlock(
  block: ScheduleBlock,
  input: ScheduleFormInput
): Promise<boolean> {
  const isUnchanged =
    block.dayOfWeek === input.dayOfWeek &&
    block.startTime === input.startTime &&
    block.endTime === input.endTime &&
    block.title === input.title &&
    block.subject === input.subject &&
    block.notes === input.notes;

  if (isUnchanged) return false;

  const path = `scheduleBlocks/${block.id}`;
  try {
    await updateDoc(doc(db, 'scheduleBlocks', block.id), {
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
      title: input.title,
      subject: input.subject,
      notes: input.notes,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function softDeleteScheduleBlock(blockId: string): Promise<void> {
  const path = `scheduleBlocks/${blockId}`;
  try {
    await updateDoc(doc(db, 'scheduleBlocks', blockId), {
      isDeleted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function restoreScheduleBlock(blockId: string): Promise<void> {
  const path = `scheduleBlocks/${blockId}`;
  try {
    await updateDoc(doc(db, 'scheduleBlocks', blockId), {
      isDeleted: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function hardDeleteScheduleBlock(blockId: string): Promise<void> {
  const path = `scheduleBlocks/${blockId}`;
  try {
    await deleteDoc(doc(db, 'scheduleBlocks', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Exams CRUD & Recoverable Soft Delete ----------

export async function createExamReminder(uid: string, input: ExamFormInput): Promise<string> {
  const examId = generateValidId();
  const path = `exams/${examId}`;
  try {
    await setDoc(doc(db, 'exams', examId), {
      id: examId,
      ownerId: uid,
      title: input.title,
      subject: input.subject,
      examDate: input.examDate,
      examTime: input.examTime,
      location: input.location,
      notes: input.notes,
      isDeleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return examId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExamReminder(
  exam: ExamReminder,
  input: ExamFormInput
): Promise<boolean> {
  const isUnchanged =
    exam.title === input.title &&
    exam.subject === input.subject &&
    exam.examDate === input.examDate &&
    exam.examTime === input.examTime &&
    exam.location === input.location &&
    exam.notes === input.notes;

  if (isUnchanged) return false;

  const path = `exams/${exam.id}`;
  try {
    await updateDoc(doc(db, 'exams', exam.id), {
      title: input.title,
      subject: input.subject,
      examDate: input.examDate,
      examTime: input.examTime,
      location: input.location,
      notes: input.notes,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function softDeleteExamReminder(examId: string): Promise<void> {
  const path = `exams/${examId}`;
  try {
    await updateDoc(doc(db, 'exams', examId), {
      isDeleted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function restoreExamReminder(examId: string): Promise<void> {
  const path = `exams/${examId}`;
  try {
    await updateDoc(doc(db, 'exams', examId), {
      isDeleted: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function hardDeleteExamReminder(examId: string): Promise<void> {
  const path = `exams/${examId}`;
  try {
    await deleteDoc(doc(db, 'exams', examId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Idempotent Guest -> Google Migration (Zero Duplicates) ----------

export async function migrateGuestDataToFirestore(
  user: User,
  guestData: GuestWorkspaceData,
  language: Language
): Promise<SyncedUserProfile> {
  const uid = user.uid;
  const profile = await syncUserProfile(user, language, guestData.educationStage);

  try {
    // Load existing user records once to prevent duplicates across retries or second devices
    const [existingTasksSnap, existingScheduleSnap, existingExamsSnap] = await Promise.all([
      getDocs(query(collection(db, 'tasks'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'scheduleBlocks'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'exams'), where('ownerId', '==', uid), limit(50))),
    ]);

    const taskPrints = new Set<string>(
      existingTasksSnap.docs
        .map((d) => d.data())
        .filter((d) => !d.isDeleted)
        .map((d) =>
          taskFingerprint(String(d.title ?? ''), String(d.subject ?? ''), String(d.dueDate ?? ''))
        )
    );

    const schedulePrints = new Set<string>(
      existingScheduleSnap.docs
        .map((d) => d.data())
        .filter((d) => !d.isDeleted)
        .map((d) =>
          scheduleFingerprint(
            Number(d.dayOfWeek ?? 0),
            String(d.startTime ?? ''),
            String(d.endTime ?? ''),
            String(d.title ?? '')
          )
        )
    );

    const examPrints = new Set<string>(
      existingExamsSnap.docs
        .map((d) => d.data())
        .filter((d) => !d.isDeleted)
        .map((d) =>
          examFingerprint(String(d.title ?? ''), String(d.subject ?? ''), String(d.examDate ?? ''))
        )
    );

    const ops: Array<{ collection: string; id: string; payload: Record<string, unknown> }> = [];

    for (const task of guestData.tasks) {
      if (task.isDeleted) continue;
      const fp = taskFingerprint(task.title, task.subject, task.dueDate);
      if (taskPrints.has(fp)) continue;
      taskPrints.add(fp);
      const newId = generateValidId();
      ops.push({
        collection: 'tasks',
        id: newId,
        payload: {
          id: newId,
          ownerId: uid,
          title: task.title,
          subject: task.subject,
          notes: task.notes,
          dueDate: task.dueDate,
          priority: task.priority,
          status: task.status,
          isDeleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const block of guestData.scheduleBlocks) {
      if (block.isDeleted) continue;
      const fp = scheduleFingerprint(block.dayOfWeek, block.startTime, block.endTime, block.title);
      if (schedulePrints.has(fp)) continue;
      schedulePrints.add(fp);
      const newId = generateValidId();
      ops.push({
        collection: 'scheduleBlocks',
        id: newId,
        payload: {
          id: newId,
          ownerId: uid,
          dayOfWeek: block.dayOfWeek,
          startTime: block.startTime,
          endTime: block.endTime,
          title: block.title,
          subject: block.subject,
          notes: block.notes,
          isDeleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const exam of guestData.exams) {
      if (exam.isDeleted) continue;
      const fp = examFingerprint(exam.title, exam.subject, exam.examDate);
      if (examPrints.has(fp)) continue;
      examPrints.add(fp);
      const newId = generateValidId();
      ops.push({
        collection: 'exams',
        id: newId,
        payload: {
          id: newId,
          ownerId: uid,
          title: exam.title,
          subject: exam.subject,
          examDate: exam.examDate,
          examTime: exam.examTime,
          location: exam.location,
          notes: exam.notes,
          isDeleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    const CHUNK_SIZE = 200;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + CHUNK_SIZE)) {
        batch.set(doc(db, op.collection, op.id), op.payload);
      }
      await batch.commit();
    }

    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'migration');
  }
}

// ---------- Issue Reports (Owner-Only Immutable Submissions) ----------

export async function submitIssueReport(
  uid: string,
  input: IssueReportInput,
  language: Language,
  errorCode = ''
): Promise<string> {
  const reportId = generateValidId();
  const path = `issueReports/${reportId}`;
  const safeErrorCode = input.includeDiagnostics
    ? errorCode.replace(/[^a-zA-Z0-9:_/-]/g, '').slice(0, REPORT_CONSTRAINTS.errorCodeMaxLength)
    : '';

  try {
    await setDoc(doc(db, 'issueReports', reportId), {
      id: reportId,
      ownerId: uid,
      category: input.category,
      page: input.page,
      description: input.description,
      appLanguage: language,
      status: 'open',
      errorCode: safeErrorCode,
      createdAt: serverTimestamp(),
    });
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------- Permanent Account Data Wipe (Paginated Owner Deletion) ----------

async function deleteCollectionByOwner(collectionName: string, uid: string): Promise<void> {
  const PAGE_SIZE = 100;
  // Loop in bounded batches so accounts with >100 documents are completely wiped
  for (let round = 0; round < 50; round += 1) {
    const q = query(
      collection(db, collectionName),
      where('ownerId', '==', uid),
      limit(PAGE_SIZE)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;

    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();

    if (snap.size < PAGE_SIZE) return;
  }
}

export async function deleteAllUserCloudData(uid: string): Promise<void> {
  try {
    await deleteCollectionByOwner('tasks', uid);
    await deleteCollectionByOwner('scheduleBlocks', uid);
    await deleteCollectionByOwner('exams', uid);
    await deleteCollectionByOwner('issueReports', uid);
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `account/${uid}`);
  }
}
