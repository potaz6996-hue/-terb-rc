import React, { useMemo, useState } from 'react';
import { Check, Play, Plus, Search, Trash2 } from 'lucide-react';
import { getDateKey, getRelativeDateKey } from '../hooks/useCadenceStore';
import type { FocusSession, TaskItem } from '../types';
import { ProgressRing } from './ProgressRing';

interface TodayViewProps {
  tasks: TaskItem[];
  sessions: FocusSession[];
  dailyFocusGoalMin: number;
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onStartFocusTask: (task: TaskItem) => void;
  onOpenAddSheet: () => void;
}

type TaskFilter = 'all' | 'active' | 'done';

const FILTER_LABELS: { id: TaskFilter; label: string }[] = [
  { id: 'all', label: 'Összes' },
  { id: 'active', label: 'Aktív' },
  { id: 'done', label: 'Kész' },
];

export const TodayView: React.FC<TodayViewProps> = ({
  tasks,
  sessions,
  dailyFocusGoalMin,
  selectedDateKey,
  onSelectDateKey,
  onToggleTask,
  onDeleteTask,
  onStartFocusTask,
  onOpenAddSheet,
}) => {
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [search, setSearch] = useState('');

  const weekDays = useMemo(() => {
    const letters = ['V', 'H', 'K', 'Sz', 'Cs', 'P', 'Sz'];
    return [-2, -1, 0, 1, 2, 3, 4].map((offset) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return {
        dateKey: getDateKey(d),
        dayLetter: letters[d.getDay()],
        dayNumber: d.getDate(),
        isToday: offset === 0,
      };
    });
  }, []);

  const dayTasks = useMemo(
    () => tasks.filter((t) => t.dateKey === selectedDateKey),
    [tasks, selectedDateKey]
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dayTasks.filter((t) => {
      if (filter === 'active' && t.completed) return false;
      if (filter === 'done' && !t.completed) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [dayTasks, filter, search]);

  const completedCount = dayTasks.filter((t) => t.completed).length;
  const taskProgress = dayTasks.length > 0 ? completedCount / dayTasks.length : 0;

  const focusMinutesForDay = useMemo(() => {
    return sessions
      .filter((s) => s.dateKey === selectedDateKey && s.mode === 'focus')
      .reduce((acc, s) => acc + s.durationMin, 0);
  }, [sessions, selectedDateKey]);

  const focusProgress =
    dailyFocusGoalMin > 0 ? Math.min(1, focusMinutesForDay / dailyFocusGoalMin) : 0;

  const dateLabel = useMemo(() => {
    if (selectedDateKey === getDateKey()) return 'Ma';
    if (selectedDateKey === getRelativeDateKey(1)) return 'Holnap';
    if (selectedDateKey === getRelativeDateKey(-1)) return 'Tegnap';
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('hu-HU', {
      month: 'short',
      day: 'numeric',
      weekday: 'long',
    });
  }, [selectedDateKey]);

  return (
    <div className="space-y-5">
      {/* Large Collapsing Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
            {new Date().toLocaleDateString('hu-HU', {
              month: 'long',
              day: 'numeric',
              weekday: 'long',
            })}
          </p>
          <h1 className="mt-0.5 text-3xl font-bold tracking-tight text-[#1C1C1E] dark:text-[#F5F5F7] capitalize">
            {dateLabel}
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenAddSheet}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#007AFF] dark:bg-[#0A84FF] px-4 py-2 text-sm font-semibold text-white transition-transform active:scale-[0.97] hover:bg-[#006AE0] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Új feladat</span>
        </button>
      </div>

      {/* Horizontal 7-Day Date Scroller */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {weekDays.map((day) => {
          const isSelected = day.dateKey === selectedDateKey;
          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => onSelectDateKey(day.dateKey)}
              className={`flex min-h-[52px] min-w-[48px] flex-1 flex-col items-center justify-center rounded-2xl px-3 py-2 transition-colors shrink-0 ${
                isSelected
                  ? 'bg-[#1C1C1E] text-white dark:bg-[#F5F5F7] dark:text-[#1C1C1E]'
                  : 'bg-white text-[#1C1C1E] border border-black/[0.06] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:border-white/[0.08]'
              }`}
            >
              <span
                className={`text-[11px] font-medium ${
                  isSelected ? 'opacity-75' : 'text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                {day.dayLetter}
              </span>
              <span className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                {day.dayNumber}
              </span>
            </button>
          );
        })}
      </div>

      {/* 2-Column Stat Rings */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
              Elvégzett feladatok
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1C1C1E] dark:text-[#F5F5F7]">
              {completedCount}/{dayTasks.length}
            </p>
            <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98989D] truncate">
              {Math.round(taskProgress * 100)}% kész
            </p>
          </div>
          <ProgressRing
            progress={taskProgress}
            size={54}
            strokeWidth={5}
            colorClass="text-[#34C759]"
          >
            <span className="font-mono text-[11px] font-semibold tabular-nums text-[#1C1C1E] dark:text-[#F5F5F7]">
              {Math.round(taskProgress * 100)}%
            </span>
          </ProgressRing>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
              Fókuszidő
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1C1C1E] dark:text-[#F5F5F7]">
              {focusMinutesForDay}p
            </p>
            <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98989D] truncate">
              Cél {dailyFocusGoalMin}p
            </p>
          </div>
          <ProgressRing progress={focusProgress} size={54} strokeWidth={5}>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-[#1C1C1E] dark:text-[#F5F5F7]">
              {Math.round(focusProgress * 100)}%
            </span>
          </ProgressRing>
        </div>
      </div>

      {/* Filter & Search Row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] p-1 sm:w-64 shrink-0">
          {FILTER_LABELS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-[#1C1C1E] shadow-sm dark:bg-[#2C2C2E] dark:text-[#F5F5F7]'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-[#F5F5F7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8E93]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Keresés feladat vagy kategória alapján..."
            aria-label="Feladatok keresése"
            className="w-full min-h-[44px] rounded-xl bg-white dark:bg-[#1C1C1E] pl-10 pr-4 text-sm text-[#1C1C1E] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] border border-black/[0.06] dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
          />
        </div>
      </div>

      {/* iOS Grouped Inset Task List */}
      <div className="overflow-hidden rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08]">
        {filteredTasks.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
              {dayTasks.length === 0
                ? 'Erre a napra még nincs ütemezett feladat'
                : 'Nincs a keresésnek megfelelő feladat'}
            </p>
            <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#98989D]">
              Koppints az Új feladat gombra egy teendő felvételéhez.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {filteredTasks.map((task) => (
              <li
                key={task.id}
                className="flex min-h-[64px] items-center gap-2 px-3 py-2.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  aria-label={
                    task.completed
                      ? `${task.title} visszaállítása aktívra`
                      : `${task.title} megjelölése készként`
                  }
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                      task.completed
                        ? 'border-[#34C759] bg-[#34C759] text-white'
                        : 'border-[#C7C7CC] dark:border-[#48484A] bg-transparent'
                    }`}
                  >
                    {task.completed && <Check className="h-3.5 w-3.5 stroke-[2.75]" />}
                  </span>
                </button>

                <div
                  onClick={() => onToggleTask(task.id)}
                  className="min-w-0 flex-1 cursor-pointer py-1"
                >
                  <p
                    className={`text-[15px] font-medium leading-snug ${
                      task.completed
                        ? 'line-through text-[#8E8E93]'
                        : 'text-[#1C1C1E] dark:text-[#F5F5F7]'
                    }`}
                  >
                    {task.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#6E6E73] dark:text-[#98989D]">
                    <span>{task.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{task.durationMin}p</span>
                    <span aria-hidden="true">·</span>
                    <span>{task.scheduledTime}</span>
                  </div>
                  {task.notes && (
                    <p className="mt-1 text-xs text-[#8E8E93] truncate">{task.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!task.completed && (
                    <button
                      type="button"
                      onClick={() => onStartFocusTask(task)}
                      aria-label={`Fókusz indítása ehhez: ${task.title}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/10"
                    >
                      <Play className="h-4 w-4 fill-current" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`${task.title} törlése`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-[#8E8E93] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
