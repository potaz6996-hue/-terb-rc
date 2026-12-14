import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { TaskCategory } from '../types';
import { getDateKey } from '../hooks/useCadenceStore';

interface QuickAddSheetProps {
  isOpen: boolean;
  initialMode?: 'task' | 'habit';
  selectedDateKey: string;
  onClose: () => void;
  onAddTask: (input: {
    title: string;
    category: TaskCategory;
    durationMin: number;
    scheduledTime: string;
    dateKey: string;
    notes?: string;
  }) => void;
  onAddHabit: (title: string, cue: string) => void;
}

const CATEGORIES: TaskCategory[] = ['Munka', 'Személyes', 'Egészség', 'Intéznivaló'];
const DURATIONS = [15, 25, 45, 60];

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  isOpen,
  initialMode = 'task',
  selectedDateKey,
  onClose,
  onAddTask,
  onAddHabit,
}) => {
  const [mode, setMode] = useState<'task' | 'habit'>(initialMode);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Munka');
  const [durationMin, setDurationMin] = useState(25);
  const [scheduledTime, setScheduledTime] = useState('14:00');
  const [dateKey, setDateKey] = useState(selectedDateKey || getDateKey());
  const [notes, setNotes] = useState('');
  const [habitCue, setHabitCue] = useState('Reggel · 15 perc');

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setDateKey(selectedDateKey || getDateKey());
      setTitle('');
      setNotes('');
    }
  }, [isOpen, initialMode, selectedDateKey]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (mode === 'task') {
      onAddTask({
        title,
        category,
        durationMin,
        scheduledTime,
        dateKey,
        notes,
      });
    } else {
      onAddHabit(title, habitCue);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/50 backdrop-blur-sm p-0 lg:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-heading"
    >
      <div
        className="w-full lg:max-w-lg rounded-t-3xl lg:rounded-3xl bg-[#F2F2F7] dark:bg-[#1C1C1E] p-5 pb-8 lg:p-6 shadow-2xl border-t lg:border border-black/5 dark:border-white/10 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700 lg:hidden" />

        <div className="flex items-center justify-between gap-4">
          <h2
            id="quick-add-heading"
            className="text-lg font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]"
          >
            {mode === 'task' ? 'Új feladat' : 'Új szokás'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Ablak bezárása"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-[#F5F5F7] shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented Type Switcher */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] p-1">
          <button
            type="button"
            onClick={() => setMode('task')}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              mode === 'task'
                ? 'bg-white text-[#1C1C1E] shadow-sm dark:bg-[#2C2C2E] dark:text-[#F5F5F7]'
                : 'text-[#6E6E73] dark:text-[#98989D]'
            }`}
          >
            Feladat
          </button>
          <button
            type="button"
            onClick={() => setMode('habit')}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              mode === 'habit'
                ? 'bg-white text-[#1C1C1E] shadow-sm dark:bg-[#2C2C2E] dark:text-[#F5F5F7]'
                : 'text-[#6E6E73] dark:text-[#98989D]'
            }`}
          >
            Napi szokás
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] p-4 space-y-3 border border-black/[0.05] dark:border-white/[0.06]">
            <label className="block">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                Megnevezés
              </span>
              <input
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  mode === 'task'
                    ? 'pl. iOS 2.1 kiadási jegyzet megírása'
                    : 'pl. 15 perc reggeli nyújtás'
                }
                className="mt-1.5 w-full rounded-xl bg-[#F2F2F7] dark:bg-[#1C1C1E] px-3.5 py-3 text-base text-[#1C1C1E] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
              />
            </label>

            {mode === 'task' ? (
              <label className="block">
                <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                  Megjegyzés (opcionális)
                </span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Részletek vagy teendők"
                  className="mt-1.5 w-full rounded-xl bg-[#F2F2F7] dark:bg-[#1C1C1E] px-3.5 py-2.5 text-sm text-[#1C1C1E] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                />
              </label>
            ) : (
              <label className="block">
                <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                  Napi emlékeztető
                </span>
                <input
                  type="text"
                  value={habitCue}
                  onChange={(e) => setHabitCue(e.target.value)}
                  placeholder="pl. Reggeli kávé után · 10 perc"
                  className="mt-1.5 w-full rounded-xl bg-[#F2F2F7] dark:bg-[#1C1C1E] px-3.5 py-2.5 text-sm text-[#1C1C1E] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                />
              </label>
            )}
          </div>

          {mode === 'task' && (
            <>
              <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] p-4 space-y-3 border border-black/[0.05] dark:border-white/[0.06]">
                <span className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                  Kategória
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`min-h-[44px] rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                        category === cat
                          ? 'bg-[#007AFF] text-white dark:bg-[#0A84FF]'
                          : 'bg-[#F2F2F7] text-[#1C1C1E] dark:bg-[#1C1C1E] dark:text-[#F5F5F7]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] p-4 space-y-3 border border-black/[0.05] dark:border-white/[0.06]">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                      Dátum
                    </span>
                    <input
                      type="date"
                      value={dateKey}
                      onChange={(e) => setDateKey(e.target.value)}
                      className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#F2F2F7] dark:bg-[#1C1C1E] px-3 text-sm text-[#1C1C1E] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                      Időpont
                    </span>
                    <input
                      type="text"
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      placeholder="14:00"
                      className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#F2F2F7] dark:bg-[#1C1C1E] px-3 text-sm text-[#1C1C1E] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                    />
                  </label>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                    Fókusz időtartam
                  </span>
                  <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                    {DURATIONS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setDurationMin(mins)}
                        className={`min-h-[44px] rounded-xl font-mono text-xs font-medium tabular-nums transition-colors ${
                          durationMin === mins
                            ? 'bg-[#1C1C1E] text-white dark:bg-[#F5F5F7] dark:text-[#1C1C1E]'
                            : 'bg-[#F2F2F7] text-[#1C1C1E] dark:bg-[#1C1C1E] dark:text-[#F5F5F7]'
                        }`}
                      >
                        {mins}p
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={!title.trim()}
            className="w-full min-h-[48px] rounded-xl bg-[#007AFF] dark:bg-[#0A84FF] text-sm font-semibold text-white shadow-sm transition-transform active:scale-[0.98] disabled:opacity-40"
          >
            {mode === 'task' ? 'Feladat hozzáadása' : 'Szokás létrehozása'}
          </button>
        </form>
      </div>
    </div>
  );
};
