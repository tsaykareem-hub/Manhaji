// Privacy-safe bounded error logger.
// Stores non-PII diagnostic events locally (never emails, tokens, or user notes)
// so issues can be investigated without exposing technical details in the UI.

export type ErrorArea =
  | 'auth'
  | 'firestore'
  | 'offline'
  | 'ui'
  | 'runtime'
  | 'validation';

export interface AppErrorRecord {
  id: string;
  area: ErrorArea;
  code: string;
  message: string;
  timestamp: string;
}

const LOG_STORAGE_KEY = 'manhaji_error_log_v1';
const MAX_LOG_ENTRIES = 30;
const memoryLog: AppErrorRecord[] = [];

function redactSensitiveText(input: string): string {
  return input
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[redacted-key]')
    .replace(/eyJ[0-9A-Za-z\-_]+\.[0-9A-Za-z\-_]+\.[0-9A-Za-z\-_]*/g, '[redacted-token]')
    .slice(0, 180);
}

function extractSafeCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const raw = String((error as { code?: unknown }).code ?? '');
    if (/^[a-zA-Z0-9/_-]{1,64}$/.test(raw)) {
      return raw;
    }
  }
  return 'unknown';
}

function persistLog(entries: AppErrorRecord[]): void {
  try {
    window.localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(entries.slice(-MAX_LOG_ENTRIES)));
  } catch {
    // Ignore storage errors in private/restricted browsers
  }
}

export function logAppError(area: ErrorArea, error: unknown, context = ''): void {
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const safeMessage = redactSensitiveText(context ? `${context}: ${rawMessage}` : rawMessage);
  const record: AppErrorRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    area,
    code: extractSafeCode(error),
    message: safeMessage,
    timestamp: new Date().toISOString(),
  };

  memoryLog.push(record);
  if (memoryLog.length > MAX_LOG_ENTRIES) {
    memoryLog.splice(0, memoryLog.length - MAX_LOG_ENTRIES);
  }
  persistLog(memoryLog);

  if (import.meta.env.DEV) {
    console.warn(`[${record.area}] ${record.code}: ${record.message}`);
  }
}

let globalHandlersInstalled = false;

export function installGlobalErrorLogging(): void {
  if (globalHandlersInstalled || typeof window === 'undefined') return;
  globalHandlersInstalled = true;

  window.addEventListener('error', (event) => {
    logAppError('runtime', event.error ?? event.message, 'window-error');
  });

  window.addEventListener('unhandledrejection', (event) => {
    logAppError('runtime', event.reason, 'unhandled-rejection');
  });
}

export function getRecentErrorCodeSummary(): string {
  const latest = memoryLog[memoryLog.length - 1];
  if (!latest) return '';
  const summary = `${latest.area}:${latest.code}`;
  return summary.replace(/[^a-zA-Z0-9:_/-]/g, '').slice(0, 64);
}

export function clearAppErrorLog(): void {
  memoryLog.length = 0;
  try {
    window.localStorage.removeItem(LOG_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
