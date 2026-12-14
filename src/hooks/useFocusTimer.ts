import { useCallback, useEffect, useRef, useState } from 'react';
import type { TimerMode } from '../types';

export const MODE_DURATIONS_MIN: Record<TimerMode, number> = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
};

export function useFocusTimer(
  onComplete: (mode: TimerMode, durationMin: number, taskTitle?: string) => void
) {
  const [mode, setMode] = useState<TimerMode>('focus');
  const [durationMin, setDurationMin] = useState<number>(MODE_DURATIONS_MIN.focus);
  const [secondsLeft, setSecondsLeft] = useState<number>(MODE_DURATIONS_MIN.focus * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [linkedTaskTitle, setLinkedTaskTitle] = useState<string>('');

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          onCompleteRef.current(mode, durationMin, linkedTaskTitle || undefined);
          return durationMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, mode, durationMin, linkedTaskTitle]);

  const switchMode = useCallback((nextMode: TimerMode, customMinutes?: number) => {
    const mins = customMinutes ?? MODE_DURATIONS_MIN[nextMode];
    setIsRunning(false);
    setMode(nextMode);
    setDurationMin(mins);
    setSecondsLeft(mins * 60);
  }, []);

  const startWithTask = useCallback((title: string, mins: number) => {
    setIsRunning(true);
    setMode('focus');
    setDurationMin(mins);
    setSecondsLeft(mins * 60);
    setLinkedTaskTitle(title);
  }, []);

  const toggleRun = useCallback(() => {
    setIsRunning((r) => !r);
  }, []);

  const reset = useCallback(() => {
    setIsRunning(false);
    setSecondsLeft(durationMin * 60);
  }, [durationMin]);

  const completeNow = useCallback(() => {
    setIsRunning(false);
    onCompleteRef.current(mode, durationMin, linkedTaskTitle || undefined);
    setSecondsLeft(durationMin * 60);
  }, [mode, durationMin, linkedTaskTitle]);

  const totalSeconds = durationMin * 60;
  const progress = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;

  return {
    mode,
    durationMin,
    secondsLeft,
    isRunning,
    linkedTaskTitle,
    progress,
    setLinkedTaskTitle,
    switchMode,
    startWithTask,
    toggleRun,
    reset,
    completeNow,
  };
}

export function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
