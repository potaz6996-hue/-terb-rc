import React from 'react';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { formatSeconds, MODE_DURATIONS_MIN } from '../hooks/useFocusTimer';
import { getDateKey } from '../hooks/useCadenceStore';
import type { FocusSession, TaskItem, TimerMode } from '../types';
import { ProgressRing } from './ProgressRing';

interface FocusViewProps {
  mode: TimerMode;
  durationMin: number;
  secondsLeft: number;
  isRunning: boolean;
  linkedTaskTitle: string;
  progress: number;
  tasks: TaskItem[];
  sessions: FocusSession[];
  onSwitchMode: (mode: TimerMode, customMinutes?: number) => void;
  onChangeLinkedTask: (title: string) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onCompleteNow: () => void;
}

const MODE_LABELS: { id: TimerMode; label: string }[] = [
  { id: 'focus', label: 'Fókusz' },
  { id: 'shortBreak', label: 'Rövid szünet' },
  { id: 'longBreak', label: 'Hosszú szünet' },
];

export const FocusView: React.FC<FocusViewProps> = ({
  mode,
  durationMin,
  secondsLeft,
  isRunning,
  linkedTaskTitle,
  progress,
  tasks,
  sessions,
  onSwitchMode,
  onChangeLinkedTask,
  onToggleRun,
  onReset,
  onCompleteNow,
}) => {
  const activeTasks = tasks.filter((t) => !t.completed);
  const todayKey = getDateKey();
  const todaySessions = sessions.filter((s) => s.dateKey === todayKey);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
          Mélymunka időzítő
        </p>
        <h1 className="mt-0.5 text-3xl font-bold tracking-tight text-[#1C1C1E] dark:text-[#F5F5F7]">
          Fókusz
        </h1>
      </div>

      {/* Mode Segmented Control */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] p-1">
        {MODE_LABELS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSwitchMode(item.id)}
            className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === item.id
                ? 'bg-white text-[#1C1C1E] shadow-sm dark:bg-[#2C2C2E] dark:text-[#F5F5F7]'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-[#F5F5F7]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Timer Card */}
      <div className="flex flex-col items-center rounded-3xl bg-white dark:bg-[#1C1C1E] p-6 sm:p-8 border border-black/[0.06] dark:border-white/[0.08]">
        <ProgressRing
          progress={progress}
          size={228}
          strokeWidth={10}
          colorClass={
            mode === 'focus'
              ? 'text-[#007AFF] dark:text-[#0A84FF]'
              : 'text-[#34C759]'
          }
        >
          <div className="text-center">
            <span className="block font-mono text-5xl font-semibold tracking-tight tabular-nums text-[#1C1C1E] dark:text-[#F5F5F7]">
              {formatSeconds(secondsLeft)}
            </span>
            <span className="mt-1.5 block text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
              {mode === 'focus' ? `${durationMin} perces blokk` : 'Pihenőidő'}
            </span>
          </div>
        </ProgressRing>

        {/* Linked Task Selector */}
        {mode === 'focus' && (
          <div className="mt-6 w-full max-w-sm">
            <label className="block">
              <span className="sr-only">Társított feladat</span>
              <select
                value={linkedTaskTitle}
                onChange={(e) => onChangeLinkedTask(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3.5 text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
              >
                <option value="">Szabad fókuszblokk (nincs társított feladat)</option>
                {activeTasks.map((t) => (
                  <option key={t.id} value={t.title}>
                    {t.title} ({t.durationMin}p)
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {/* Quick Duration Presets for Focus */}
        {mode === 'focus' && (
          <div className="mt-4 flex items-center gap-2">
            {[15, 25, 45, 60].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onSwitchMode('focus', mins)}
                className={`min-h-[40px] rounded-xl px-3.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                  durationMin === mins
                    ? 'bg-[#1C1C1E] text-white dark:bg-[#F5F5F7] dark:text-[#1C1C1E]'
                    : 'bg-[#F2F2F7] text-[#6E6E73] dark:bg-[#2C2C2E] dark:text-[#98989D]'
                }`}
              >
                {mins}p
              </button>
            ))}
          </div>
        )}

        {/* Primary Controls */}
        <div className="mt-6 flex w-full max-w-sm items-center gap-2.5">
          <button
            type="button"
            onClick={onReset}
            aria-label="Időzítő alaphelyzetbe állítása"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-[#F5F5F7] transition-transform active:scale-[0.97]"
          >
            <RotateCcw className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onToggleRun}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#007AFF] dark:bg-[#0A84FF] text-sm font-semibold text-white transition-transform active:scale-[0.98] hover:bg-[#006AE0]"
          >
            {isRunning ? (
              <>
                <Pause className="h-4 w-4 fill-current" />
                <span>Szünet</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>
                  {secondsLeft < MODE_DURATIONS_MIN[mode] * 60 && secondsLeft !== durationMin * 60
                    ? 'Folytatás'
                    : 'Indítás'}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCompleteNow}
            aria-label="Blokk naplózása készként"
            title="Befejezés és naplózás"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158] transition-transform active:scale-[0.97]"
          >
            <CheckCircle2 className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Today's Completed Sessions */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
            Ma naplózva
          </h2>
          <span className="font-mono text-xs tabular-nums text-[#6E6E73] dark:text-[#98989D]">
            {todaySessions.length} alkalom
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08]">
          {todaySessions.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-[#6E6E73] dark:text-[#98989D]">
              Fejezz be egy fókuszblokkot, hogy megjelenjen a napi naplóban.
            </p>
          ) : (
            <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {todaySessions.map((session) => (
                <li
                  key={session.id}
                  className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7] truncate">
                      {session.taskTitle ||
                        (session.mode === 'focus'
                          ? 'Mély fókuszblokk'
                          : session.mode === 'shortBreak'
                          ? 'Rövid szünet'
                          : 'Hosszú szünet')}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98989D]">
                      {session.mode === 'focus' ? 'Fókusz' : 'Szünet'}
                      <span aria-hidden="true"> · </span>
                      {new Date(session.completedAt).toLocaleTimeString('hu-HU', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#007AFF] dark:text-[#0A84FF] shrink-0">
                    +{session.durationMin}p
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
