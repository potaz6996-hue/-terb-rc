import { useCallback, useEffect, useState } from 'react';
import type {
  CadenceSettings,
  FocusSession,
  HabitItem,
  TaskCategory,
  TaskItem,
  TimerMode,
} from '../types';

export function getDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getRelativeDateKey(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return getDateKey(d);
}

const STORAGE_KEY = 'cadence_ios_state_hu_v1';

interface StoredState {
  tasks: TaskItem[];
  habits: HabitItem[];
  sessions: FocusSession[];
  settings: CadenceSettings;
}

function createInitialData(): StoredState {
  const today = getDateKey();
  const yesterday = getRelativeDateKey(-1);
  const twoDaysAgo = getRelativeDateKey(-2);
  const threeDaysAgo = getRelativeDateKey(-3);
  const tomorrow = getRelativeDateKey(1);

  return {
    tasks: [
      {
        id: 't-1',
        title: 'Q4 termék-architektúra összefoglaló véglegesítése',
        category: 'Munka',
        durationMin: 45,
        scheduledTime: '09:30',
        dateKey: today,
        completed: true,
        notes: 'PDF összefoglaló megosztása a délutáni egyeztetés előtt.',
      },
      {
        id: 't-2',
        title: 'SwiftUI tipográfia és térközök áttekintése',
        category: 'Munka',
        durationMin: 25,
        scheduledTime: '11:00',
        dateKey: today,
        completed: false,
        notes: '44pt minimális érintési felületek ellenőrzése a füleken.',
      },
      {
        id: 't-3',
        title: 'Délutáni 5 km-es tempófutás',
        category: 'Egészség',
        durationMin: 35,
        scheduledTime: '17:30',
        dateKey: today,
        completed: false,
      },
      {
        id: 't-4',
        title: 'Szemes kávé és zabtej beszerzése',
        category: 'Intéznivaló',
        durationMin: 15,
        scheduledTime: '18:30',
        dateKey: today,
        completed: false,
      },
      {
        id: 't-5',
        title: 'Két fejezet olvasása a tervezési kézikönyvből',
        category: 'Személyes',
        durationMin: 30,
        scheduledTime: '20:30',
        dateKey: today,
        completed: false,
      },
      {
        id: 't-6',
        title: 'Heti sprint tervezés és teendők priorizálása',
        category: 'Munka',
        durationMin: 45,
        scheduledTime: '10:00',
        dateKey: tomorrow,
        completed: false,
      },
    ],
    habits: [
      {
        id: 'h-1',
        title: 'Reggeli napfény és séta',
        cue: '07:15 · 15 perc a szabadban',
        completedDates: [threeDaysAgo, twoDaysAgo, yesterday, today],
      },
      {
        id: 'h-2',
        title: 'Mély fókuszblokk (értesítések nélkül)',
        cue: '09:00 · minimum 25 perc',
        completedDates: [threeDaysAgo, yesterday, today],
      },
      {
        id: 'h-3',
        title: 'Hidratálás — 2,5 liter víz',
        cue: 'Egész nap elosztva',
        completedDates: [twoDaysAgo, yesterday],
      },
      {
        id: 'h-4',
        title: 'Esti lecsendesedés és képernyőmentes óra',
        cue: '22:00 · Elalvás előtt',
        completedDates: [threeDaysAgo, twoDaysAgo, yesterday],
      },
    ],
    sessions: [
      {
        id: 's-1',
        mode: 'focus',
        durationMin: 25,
        taskTitle: 'Q4 termék-architektúra összefoglaló véglegesítése',
        completedAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
        dateKey: today,
      },
    ],
    settings: {
      theme: 'system',
      dailyFocusGoalMin: 90,
      soundEnabled: true,
    },
  };
}

function loadState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialData();
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    const defaults = createInitialData();
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : defaults.tasks,
      habits: Array.isArray(parsed.habits) ? parsed.habits : defaults.habits,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : defaults.sessions,
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createInitialData();
  }
}

export function playCompletionChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.11 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.6);
    });
  } catch {
    // Audio playback blocked or unsupported
  }
}

export function useCadenceStore() {
  const [state, setState] = useState<StoredState>(() => loadState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota exceeded or restricted
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const isDark =
        state.settings.theme === 'dark' ||
        (state.settings.theme === 'system' && mediaQuery.matches);
      root.classList.toggle('dark', isDark);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', isDark ? '#000000' : '#F2F2F7');
      }
    };

    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [state.settings.theme]);

  const toggleTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, completed: !t.completed } : t
      ),
    }));
  }, []);

  const addTask = useCallback(
    (input: {
      title: string;
      category: TaskCategory;
      durationMin: number;
      scheduledTime: string;
      dateKey: string;
      notes?: string;
    }) => {
      const newTask: TaskItem = {
        id: `t-${Date.now()}`,
        title: input.title.trim(),
        category: input.category,
        durationMin: input.durationMin,
        scheduledTime: input.scheduledTime,
        dateKey: input.dateKey,
        completed: false,
        notes: input.notes?.trim() || undefined,
      };
      setState((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));
    },
    []
  );

  const deleteTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }, []);

  const clearCompletedTasks = useCallback(() => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => !t.completed),
    }));
  }, []);

  const toggleHabitDate = useCallback((habitId: string, dateKey: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(dateKey);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateKey)
            : [...h.completedDates, dateKey],
        };
      }),
    }));
  }, []);

  const addHabit = useCallback((title: string, cue: string) => {
    const newHabit: HabitItem = {
      id: `h-${Date.now()}`,
      title: title.trim(),
      cue: cue.trim() || 'Napi ellenőrzés',
      completedDates: [],
    };
    setState((prev) => ({
      ...prev,
      habits: [newHabit, ...prev.habits],
    }));
  }, []);

  const deleteHabit = useCallback((habitId: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== habitId),
    }));
  }, []);

  const logFocusSession = useCallback(
    (mode: TimerMode, durationMin: number, taskTitle?: string) => {
      const newSession: FocusSession = {
        id: `s-${Date.now()}`,
        mode,
        durationMin,
        taskTitle,
        completedAt: new Date().toISOString(),
        dateKey: getDateKey(),
      };
      setState((prev) => {
        if (prev.settings.soundEnabled) {
          playCompletionChime();
        }
        return {
          ...prev,
          sessions: [newSession, ...prev.sessions],
        };
      });
    },
    []
  );

  const updateSettings = useCallback((patch: Partial<CadenceSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const resetAllData = useCallback(() => {
    setState(createInitialData());
  }, []);

  return {
    tasks: state.tasks,
    habits: state.habits,
    sessions: state.sessions,
    settings: state.settings,
    toggleTask,
    addTask,
    deleteTask,
    clearCompletedTasks,
    toggleHabitDate,
    addHabit,
    deleteHabit,
    logFocusSession,
    updateSettings,
    resetAllData,
  };
}
