import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { TranslationCopy } from '../lib/i18n';
import { loadTimerStats, recordFocusSession, type TimerDailyStats } from '../services/guestStore';
import type { StudyTask } from '../services/taskService';

type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

const FOCUS_PRESETS = [15, 25, 45, 60] as const;

interface StudyTimerViewProps {
  tasks: StudyTask[];
  t: TranslationCopy;
  onCompleteTask: (task: StudyTask) => Promise<void>;
  onNotify: (message: string) => void;
}

function playGentleChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.95);
    window.setTimeout(() => void ctx.close().catch(() => {}), 1200);
  } catch {
    // Audio playback optional
  }
}

export function StudyTimerView({ tasks, t, onCompleteTask, onNotify }: StudyTimerViewProps) {
  const [mode, setMode] = useState<TimerMode>('focus');
  const [focusMinutes, setFocusMinutes] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [linkedTaskId, setLinkedTaskId] = useState('');
  const [stats, setStats] = useState<TimerDailyStats>(() => loadTimerStats());

  const endTimeRef = useRef<number | null>(null);
  const modeRef = useRef<TimerMode>(mode);
  const focusMinRef = useRef<number>(focusMinutes);
  const soundRef = useRef<boolean>(soundEnabled);

  modeRef.current = mode;
  focusMinRef.current = focusMinutes;
  soundRef.current = soundEnabled;

  const activeTasks = useMemo(
    () => tasks.filter((item) => !item.isDeleted && item.status === 'todo'),
    [tasks]
  );

  const linkedTask = useMemo(
    () => activeTasks.find((item) => item.id === linkedTaskId) ?? null,
    [activeTasks, linkedTaskId]
  );

  const totalSeconds =
    mode === 'focus' ? focusMinutes * 60 : mode === 'shortBreak' ? 5 * 60 : 15 * 60;

  useEffect(() => {
    if (!running) {
      endTimeRef.current = null;
      return;
    }

    endTimeRef.current = Date.now() + secondsLeft * 1000;

    const timer = window.setInterval(() => {
      if (!endTimeRef.current) return;
      const remaining = Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);

      if (remaining === 0) {
        window.clearInterval(timer);
        endTimeRef.current = null;
        setRunning(false);
        if (soundRef.current) playGentleChime();

        if (modeRef.current === 'focus') {
          const updated = recordFocusSession(focusMinRef.current);
          setStats(updated);
          onNotify(t.toastTimerFocusDone);
        } else {
          onNotify(t.toastTimerBreakDone);
        }
      }
    }, 250);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const switchMode = (nextMode: TimerMode) => {
    setRunning(false);
    endTimeRef.current = null;
    setMode(nextMode);
    if (nextMode === 'focus') setSecondsLeft(focusMinutes * 60);
    else if (nextMode === 'shortBreak') setSecondsLeft(5 * 60);
    else setSecondsLeft(15 * 60);
  };

  const handlePresetChange = (mins: number) => {
    setFocusMinutes(mins);
    if (mode === 'focus') {
      setRunning(false);
      endTimeRef.current = null;
      setSecondsLeft(mins * 60);
    }
  };

  const handleReset = () => {
    setRunning(false);
    endTimeRef.current = null;
    setSecondsLeft(totalSeconds);
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const progress = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;
  const strokeOffset = circumference * (1 - progress);

  const ringColor = mode === 'focus' ? '#1D4ED8' : '#059669';

  const modes: { id: TimerMode; label: string }[] = [
    { id: 'focus', label: t.timerModeFocus },
    { id: 'shortBreak', label: t.timerModeShortBreak },
    { id: 'longBreak', label: t.timerModeLongBreak },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {t.timerHeading}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t.timerSubheading}</p>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((v) => !v)}
          className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
          )}
          <span>{soundEnabled ? t.timerSoundOn : t.timerSoundOff}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center">
          <div
            role="group"
            aria-label="Timer mode"
            className="inline-flex items-center p-1 rounded-xl bg-[#EFF3F8] border border-slate-200/80"
          >
            {modes.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => switchMode(m.id)}
                  aria-pressed={active}
                  className={`relative px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[36px] ${
                    active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="timer-mode-indicator"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 bg-white rounded-lg shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{m.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative mt-8 w-[264px] h-[264px] flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 264 264" aria-hidden="true">
              <circle
                cx="132"
                cy="132"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="10"
              />
              <circle
                cx="132"
                cy="132"
                r={radius}
                fill="none"
                stroke={ringColor}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="transition-[stroke-dashoffset] duration-300 ease-linear"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl sm:text-6xl font-bold text-slate-900 font-data tracking-tight">
                {mm}:{ss}
              </span>
              <span className="mt-2 text-xs font-medium text-slate-500">
                {mode === 'focus'
                  ? t.timerModeFocus
                  : mode === 'shortBreak'
                    ? t.timerModeShortBreak
                    : t.timerModeLongBreak}
              </span>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => setRunning((r) => !r)}
              className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-xl text-white text-sm sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'focus'
                  ? 'bg-[#1D4ED8] hover:bg-[#1E40AF]'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {running ? (
                <Pause className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{running ? t.timerPause : t.timerStart}</span>
            </motion.button>

            <button
              type="button"
              onClick={handleReset}
              aria-label={t.timerReset}
              title={t.timerReset}
              className="min-h-[46px] w-[46px] inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        <section className="lg:col-span-5 flex flex-col gap-5">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-5">
            <div>
              <p className="text-sm font-semibold text-slate-900 mb-2.5">{t.timerDurationLabel}</p>
              <div className="grid grid-cols-4 gap-2">
                {FOCUS_PRESETS.map((mins) => {
                  const active = focusMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handlePresetChange(mins)}
                      className={`min-h-[40px] rounded-xl border text-xs sm:text-sm font-data font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {mins}
                      {t.timerMinutesUnit}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200/80">
              <label htmlFor="timer-linked-task" className="block text-sm font-semibold text-slate-900 mb-2">
                {t.timerLinkedTaskLabel}
              </label>
              <select
                id="timer-linked-task"
                value={linkedTaskId}
                onChange={(e) => setLinkedTaskId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="">{t.timerNoLinkedTask}</option>
                {activeTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </select>

              {linkedTask && (
                <button
                  type="button"
                  onClick={() => {
                    void onCompleteTask(linkedTask);
                    setLinkedTaskId('');
                  }}
                  className="mt-3 w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100/80 text-emerald-800 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>{t.timerMarkLinkedDone}</span>
                </button>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">{t.timerSessionsToday}</p>
              <p className="mt-1 text-3xl font-bold text-slate-900 font-data">{stats.sessions}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{t.timerFocusMinutesToday}</p>
              <p className="mt-1 text-3xl font-bold text-[#1D4ED8] font-data">
                {stats.focusMinutes}
              </p>
            </div>
          </div>
        </section>
      </div>
    </motion.div>
  );
}
