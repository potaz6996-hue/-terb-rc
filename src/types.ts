export type TabId = 'today' | 'focus' | 'habits' | 'settings';

export type TaskCategory = 'Munka' | 'Személyes' | 'Egészség' | 'Intéznivaló';

export type ThemePreference = 'light' | 'dark' | 'system';

export type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

export interface TaskItem {
  id: string;
  title: string;
  category: TaskCategory;
  durationMin: number;
  scheduledTime: string;
  dateKey: string; // YYYY-MM-DD
  completed: boolean;
  notes?: string;
}

export interface HabitItem {
  id: string;
  title: string;
  cue: string;
  completedDates: string[]; // array of YYYY-MM-DD
}

export interface FocusSession {
  id: string;
  mode: TimerMode;
  durationMin: number;
  taskTitle?: string;
  completedAt: string; // ISO string
  dateKey: string;
}

export interface CadenceSettings {
  theme: ThemePreference;
  dailyFocusGoalMin: number;
  soundEnabled: boolean;
}
