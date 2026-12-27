// Synchronous in-flight mutex and content fingerprinting helpers
// to prevent duplicate records from double-clicks, retries, or multi-tab/device races.

const activeLocks = new Set<string>();

export async function runWithLock<T>(
  lockKey: string,
  action: () => Promise<T>
): Promise<{ executed: boolean; value?: T }> {
  if (activeLocks.has(lockKey)) {
    return { executed: false };
  }
  activeLocks.add(lockKey);
  try {
    const value = await action();
    return { executed: true, value };
  } finally {
    activeLocks.delete(lockKey);
  }
}

function normalizePart(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function taskFingerprint(title: string, subject: string, dueDate: string): string {
  return `${normalizePart(title)}|${normalizePart(subject)}|${dueDate.trim()}`;
}

export function scheduleFingerprint(
  dayOfWeek: number,
  startTime: string,
  endTime: string,
  title: string
): string {
  return `${dayOfWeek}|${startTime.trim()}|${endTime.trim()}|${normalizePart(title)}`;
}

export function examFingerprint(title: string, subject: string, examDate: string): string {
  return `${normalizePart(title)}|${normalizePart(subject)}|${examDate.trim()}`;
}
