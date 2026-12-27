// Lightweight sliding-window client-side rate limiter to prevent accidental
// double-submissions, rapid click loops, and unnecessary Firestore write bursts.

const buckets = new Map<string, number[]>();

export function allowClientAction(
  actionKey: string,
  maxCalls: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (buckets.get(actionKey) ?? []).filter((ts) => ts > cutoff);

  if (timestamps.length >= maxCalls) {
    buckets.set(actionKey, timestamps);
    return false;
  }

  timestamps.push(now);
  buckets.set(actionKey, timestamps);
  return true;
}

export const RATE_LIMITS = {
  authPopup: { maxCalls: 5, windowMs: 60_000 },
  dataWrite: { maxCalls: 25, windowMs: 60_000 },
  migration: { maxCalls: 2, windowMs: 300_000 },
  issueReport: { maxCalls: 3, windowMs: 600_000 },
  accountDelete: { maxCalls: 3, windowMs: 300_000 },
} as const;
