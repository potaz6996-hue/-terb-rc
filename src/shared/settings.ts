export type GraphicsQuality = 'low' | 'medium' | 'high';
export type ViewDistanceMode = 'short' | 'medium' | 'far';

export interface GraphicsSettings {
  quality: GraphicsQuality;
  shadows: boolean;
  particles: boolean;
  fog: boolean;
  resolutionScale: number; // 0.65 | 0.85 | 1 | 1.25
  viewDistance: ViewDistanceMode;
}

export interface AudioSettings {
  muted: boolean;
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  uiVolume: number; // 0..1
}

export type KeybindAction =
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'skill4'
  | 'hpPotion'
  | 'mpPotion'
  | 'centerCamera'
  | 'targetNearest'
  | 'toggleGear'
  | 'toggleGacha'
  | 'toggleSkills'
  | 'toggleQuests'
  | 'toggleMount';

export interface KeybindSettings {
  lolMouseMode: boolean;
  cameraSensitivity: number; // 0.5..2.0
  bindings: Record<KeybindAction, string>;
}

export interface GameSettings {
  graphics: GraphicsSettings;
  audio: AudioSettings;
  keybinds: KeybindSettings;
}

export const KEYBIND_LABELS: { action: KeybindAction; label: string }[] = [
  { action: 'skill1', label: '1. Képesség (Alaptámadás)' },
  { action: 'skill2', label: '2. Képesség' },
  { action: 'skill3', label: '3. Képesség' },
  { action: 'skill4', label: '4. Képesség (Végső)' },
  { action: 'hpPotion', label: 'Gyógyital használata' },
  { action: 'mpPotion', label: 'Mana ital használata' },
  { action: 'centerCamera', label: 'Kamera középre állítása' },
  { action: 'targetNearest', label: 'Legközelebbi célpont kijelölése' },
  { action: 'toggleGear', label: 'Felszerelés & Bolt ablak' },
  { action: 'toggleGacha', label: 'Éter-Gacha ablak' },
  { action: 'toggleSkills', label: 'Képességek & Skillfa' },
  { action: 'toggleQuests', label: 'Történet & Küldetések' },
  { action: 'toggleMount', label: 'Hátas fel- / leszállás' },
];

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  graphics: {
    quality: 'medium',
    shadows: true,
    particles: true,
    fog: true,
    resolutionScale: 1,
    viewDistance: 'medium',
  },
  audio: {
    muted: false,
    masterVolume: 0.85,
    sfxVolume: 1,
    uiVolume: 1,
  },
  keybinds: {
    lolMouseMode: true,
    cameraSensitivity: 1,
    bindings: {
      skill1: 'KeyQ',
      skill2: 'KeyW',
      skill3: 'KeyE',
      skill4: 'KeyR',
      hpPotion: 'KeyD',
      mpPotion: 'KeyF',
      centerCamera: 'Space',
      targetNearest: 'Tab',
      toggleGear: 'KeyB',
      toggleGacha: 'KeyG',
      toggleSkills: 'KeyK',
      toggleQuests: 'KeyL',
      toggleMount: 'KeyM',
    },
  },
};

export const SETTINGS_STORAGE_KEY = 'eterberc_settings_v1';

export function loadGameSettings(): GameSettings {
  if (typeof window === 'undefined') return structuredClone(DEFAULT_GAME_SETTINGS);
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_GAME_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const mergedBindings = { ...DEFAULT_GAME_SETTINGS.keybinds.bindings };
    const rawBindings = parsed.keybinds?.bindings;
    if (rawBindings && typeof rawBindings === 'object') {
      for (const action of Object.keys(mergedBindings) as KeybindAction[]) {
        const val = rawBindings[action];
        if (typeof val === 'string' && val.trim().length > 0) {
          mergedBindings[action] = val;
        }
      }
    }
    return {
      graphics: {
        ...DEFAULT_GAME_SETTINGS.graphics,
        ...(parsed.graphics ?? {}),
      },
      audio: {
        ...DEFAULT_GAME_SETTINGS.audio,
        ...(parsed.audio ?? {}),
      },
      keybinds: {
        lolMouseMode:
          parsed.keybinds?.lolMouseMode ?? DEFAULT_GAME_SETTINGS.keybinds.lolMouseMode,
        cameraSensitivity:
          parsed.keybinds?.cameraSensitivity ?? DEFAULT_GAME_SETTINGS.keybinds.cameraSensitivity,
        bindings: mergedBindings,
      },
    };
  } catch {
    return structuredClone(DEFAULT_GAME_SETTINGS);
  }
}

export function saveGameSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function applyGraphicsPreset(quality: GraphicsQuality): GraphicsSettings {
  if (quality === 'low') {
    return {
      quality: 'low',
      shadows: false,
      particles: false,
      fog: false,
      resolutionScale: 0.65,
      viewDistance: 'short',
    };
  }
  if (quality === 'medium') {
    return {
      quality: 'medium',
      shadows: true,
      particles: true,
      fog: true,
      resolutionScale: 0.85,
      viewDistance: 'medium',
    };
  }
  return {
    quality: 'high',
    shadows: true,
    particles: true,
    fog: true,
    resolutionScale: 1,
    viewDistance: 'far',
  };
}

export function formatKeyCode(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num${code.slice(6)}`;
  if (code === 'Space') return 'Szóköz';
  if (code === 'Tab') return 'Tab';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'AltLeft' || code === 'AltRight') return 'Alt';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  return code;
}
