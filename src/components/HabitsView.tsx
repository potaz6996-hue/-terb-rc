import React, { useMemo } from 'react';
import { Check, Flame, Plus, Trash2 } from 'lucide-react';
import { getDateKey, getRelativeDateKey } from '../hooks/useCadenceStore';
import type { HabitItem } from '../types';

interface HabitsViewProps {
  habits: HabitItem[];
  onToggleHabitDate: (habitId: string, dateKey: string) => void;
  onDeleteHabit: (habitId: string) => void;
  onOpenAddHabit: () => void;
}

function computeStreak(completedDates: string[]): number {
  const set = new Set(completedDates);
  let streak = 0;
  let offset = 0;
  if (!set.has(getDateKey())) {
    offset = -1;
  }
  while (set.has(getRelativeDateKey(offset))) {
    streak += 1;
    offset -= 1;
  }
  return streak;
}

export const HabitsView: React.FC<HabitsViewProps> = ({
  habits,
  onToggleHabitDate,
  onDeleteHabit,
  onOpenAddHabit,
}) => {
  const todayKey = getDateKey();

  const last7Days = useMemo(() => {
    const letters = ['V', 'H', 'K', 'Sz', 'Cs', 'P', 'Sz'];
    return [-6, -5, -4, -3, -2, -1, 0].map((offset) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return {
        dateKey: getDateKey(d),
        label: letters[d.getDay()],
        isToday: offset === 0,
      };
    });
  }, []);

  const doneTodayCount = habits.filter((h) => h.completedDates.includes(todayKey)).length;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
            {doneTodayCount} / {habits.length} teljesítve ma
          </p>
          <h1 className="mt-0.5 text-3xl font-bold tracking-tight text-[#1C1C1E] dark:text-[#F5F5F7]">
            Szokások
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenAddHabit}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#007AFF] dark:bg-[#0A84FF] px-4 py-2 text-sm font-semibold text-white transition-transform active:scale-[0.97] hover:bg-[#006AE0] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Új szokás</span>
        </button>
      </div>

      {habits.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] px-6 py-12 text-center border border-black/[0.06] dark:border-white/[0.08]">
          <p className="text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
            Még nincsenek napi szokások
          </p>
          <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#98989D]">
            Adj hozzá egy ismétlődő rutint a heti sorozatok követéséhez.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {habits.map((habit) => {
            const doneToday = habit.completedDates.includes(todayKey);
            const streak = computeStreak(habit.completedDates);

            return (
              <div
                key={habit.id}
                className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 border border-black/[0.06] dark:border-white/[0.08]"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleHabitDate(habit.id, todayKey)}
                    aria-label={
                      doneToday
                        ? `${habit.title} mai teljesítésének visszavonása`
                        : `${habit.title} teljesítése mára`
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                  >
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                        doneToday
                          ? 'border-[#34C759] bg-[#34C759] text-white'
                          : 'border-[#C7C7CC] dark:border-[#48484A]'
                      }`}
                    >
                      {doneToday && <Check className="h-4 w-4 stroke-[2.75]" />}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7] truncate">
                      {habit.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98989D] truncate">
                      {habit.cue}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-[#FF9500]">
                      <Flame className="h-3.5 w-3.5 fill-current" />
                      {streak} nap
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteHabit(habit.id)}
                      aria-label={`${habit.title} szokás törlése`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-[#8E8E93] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 7-Day Interactive Strip */}
                <div className="mt-3.5 grid grid-cols-7 gap-1.5 pt-3 border-t border-black/[0.05] dark:border-white/[0.06]">
                  {last7Days.map((day) => {
                    const completed = habit.completedDates.includes(day.dateKey);
                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() => onToggleHabitDate(habit.id, day.dateKey)}
                        aria-label={`${habit.title} (${day.dateKey}): ${
                          completed ? 'teljesítve' : 'nincs teljesítve'
                        }`}
                        className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-[11px] font-medium transition-colors ${
                          completed
                            ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                            : 'bg-[#F2F2F7] text-[#8E8E93] dark:bg-[#2C2C2E] dark:text-[#98989D]'
                        } ${day.isToday ? 'ring-1 ring-[#007AFF]/50 dark:ring-[#0A84FF]/50' : ''}`}
                      >
                        <span>{day.label}</span>
                        <span className="mt-1 h-1.5 w-1.5 rounded-full bg-current" />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
