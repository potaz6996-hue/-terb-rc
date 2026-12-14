import type { SavedHeroProfile } from './worldData';

const LOCAL_SAVES_KEY = 'eterberc_saves_v1';
const MAX_LOCAL_SAVES = 12;

export function loadLocalSaves(): SavedHeroProfile[] {
  try {
    const raw = localStorage.getItem(LOCAL_SAVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedHeroProfile =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.saveId === 'string' &&
          typeof item.name === 'string' &&
          typeof item.heroClass === 'string'
      )
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  } catch {
    return [];
  }
}

export function upsertLocalSave(profile: SavedHeroProfile): void {
  try {
    const current = loadLocalSaves().filter((s) => s.saveId !== profile.saveId);
    const next = [profile, ...current]
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
      .slice(0, MAX_LOCAL_SAVES);
    localStorage.setItem(LOCAL_SAVES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function deleteLocalSave(saveId: string): void {
  try {
    const next = loadLocalSaves().filter((s) => s.saveId !== saveId);
    localStorage.setItem(LOCAL_SAVES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function mergeSaves(
  serverSaves: SavedHeroProfile[],
  localSaves: SavedHeroProfile[]
): SavedHeroProfile[] {
  const byId = new Map<string, SavedHeroProfile>();
  for (const s of [...localSaves, ...serverSaves]) {
    if (!s || !s.saveId) continue;
    const prev = byId.get(s.saveId);
    if (!prev || (s.savedAt || 0) >= (prev.savedAt || 0)) {
      byId.set(s.saveId, s);
    }
  }
  return Array.from(byId.values()).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
}
