import React, { useState } from 'react';
import { Minus, Plus, RotateCcw, Trash2, Volume2, VolumeX } from 'lucide-react';
import type { CadenceSettings, ThemePreference } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: CadenceSettings;
  completedTasksCount: number;
  onUpdateSettings: (patch: Partial<CadenceSettings>) => void;
  onClearCompleted: () => void;
  onResetAll: () => void;
}

const THEME_OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'light', label: 'Világos' },
  { id: 'dark', label: 'Sötét' },
  { id: 'system', label: 'Rendszer' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  completedTasksCount,
  onUpdateSettings,
  onClearCompleted,
  onResetAll,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const adjustGoal = (delta: number) => {
    const next = Math.max(30, Math.min(240, settings.dailyFocusGoalMin + delta));
    onUpdateSettings({ dailyFocusGoalMin: next });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
          Beállítások és eszköz
        </p>
        <h1 className="mt-0.5 text-3xl font-bold tracking-tight text-[#1C1C1E] dark:text-[#F5F5F7]">
          Beállítások
        </h1>
      </div>

      {/* Appearance */}
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold text-[#6E6E73] dark:text-[#98989D]">
          Megjelenés
        </h2>
        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-3 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-1">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ theme: opt.id })}
                className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  settings.theme === opt.id
                    ? 'bg-white text-[#1C1C1E] shadow-sm dark:bg-[#1C1C1E] dark:text-[#F5F5F7]'
                    : 'text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Focus Preferences */}
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold text-[#6E6E73] dark:text-[#98989D]">
          Fókusz és értesítések
        </h2>
        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08]">
          <div className="flex min-h-[60px] items-center justify-between gap-4 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
                Napi fókuszcél
              </p>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                Napi célérték percben
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => adjustGoal(-15)}
                aria-label="Napi fókuszcél csökkentése"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-[#F5F5F7]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-14 text-center font-mono text-sm font-semibold tabular-nums text-[#1C1C1E] dark:text-[#F5F5F7]">
                {settings.dailyFocusGoalMin}p
              </span>
              <button
                type="button"
                onClick={() => adjustGoal(15)}
                aria-label="Napi fókuszcél növelése"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-[#F5F5F7]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex min-h-[60px] items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-3">
              {settings.soundEnabled ? (
                <Volume2 className="h-5 w-5 text-[#007AFF] dark:text-[#0A84FF]" />
              ) : (
                <VolumeX className="h-5 w-5 text-[#8E8E93]" />
              )}
              <div>
                <p className="text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
                  Befejezési hangjelzés
                </p>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                  Finom hangjelzés az időzítő lejártakor
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              aria-label="Befejezési hangjelzés kapcsolása"
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${
                settings.soundEnabled
                  ? 'bg-[#34C759]'
                  : 'bg-[#E5E5EA] dark:bg-[#39393D]'
              }`}
            >
              <span
                className={`h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                  settings.soundEnabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Install on iPhone / Desktop */}
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold text-[#6E6E73] dark:text-[#98989D]">
          iOS főképernyő alkalmazás
        </h2>
        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 space-y-3 border border-black/[0.06] dark:border-white/[0.08]">
          <p className="text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7]">
            Cadence telepítése az eszközödre
          </p>
          <p className="text-xs leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
            A Cadence teljes iOS webalkalmazás-jegyzékkel, Apple érintőikonnal és offline
            gyorsítótárral rendelkezik, így Safari-ból közvetlenül hozzáadható az iPhone vagy
            iPad főképernyőjéhez.
          </p>
          <PWAInstallButton variant="card" />
        </div>
      </section>

      {/* Data Controls */}
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold text-[#6E6E73] dark:text-[#98989D]">
          Helyi adatok kezelése
        </h2>
        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08]">
          <button
            type="button"
            disabled={completedTasksCount === 0}
            onClick={onClearCompleted}
            className="flex min-h-[54px] w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-[#1C1C1E] dark:text-[#F5F5F7] hover:bg-black/[0.02] dark:hover:bg-white/[0.02] disabled:opacity-40"
          >
            <span className="flex items-center gap-2.5">
              <Trash2 className="h-4 w-4 text-[#8E8E93]" />
              Elvégzett feladatok törlése
            </span>
            <span className="font-mono text-xs tabular-nums text-[#6E6E73] dark:text-[#98989D]">
              {completedTasksCount}
            </span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex min-h-[54px] w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-medium text-[#FF3B30] hover:bg-[#FF3B30]/5"
            >
              <RotateCcw className="h-4 w-4" />
              Mintaadatok visszaállítása
            </button>
          ) : (
            <div className="flex min-h-[54px] items-center justify-between gap-3 px-4 py-2.5 bg-[#FF3B30]/5">
              <span className="text-xs font-medium text-[#FF3B30]">
                Visszaállítod az alapértelmezett feladatokat?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[38px] rounded-lg px-3 text-xs font-semibold text-[#6E6E73] dark:text-[#98989D]"
                >
                  Mégse
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                  }}
                  className="min-h-[38px] rounded-lg bg-[#FF3B30] px-3 text-xs font-semibold text-white"
                >
                  Visszaállítás
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
