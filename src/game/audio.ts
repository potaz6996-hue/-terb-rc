import { SKILL_BY_ID } from '../shared/worldData';
import type { HeroClassId } from '../shared/worldData';
import type { AudioSettings } from '../shared/settings';

let sharedCtx: AudioContext | null = null;
let audioCfg: AudioSettings = {
  muted: false,
  masterVolume: 0.85,
  sfxVolume: 1,
  uiVolume: 1,
};

export function configureAudio(next: AudioSettings): void {
  audioCfg = { ...next };
}

function getEffectiveGain(channel: 'sfx' | 'ui', mutedOverride?: boolean): number {
  if (mutedOverride || audioCfg.muted) return 0;
  const ch = channel === 'sfx' ? audioCfg.sfxVolume : audioCfg.uiVolume;
  return Math.max(0, Math.min(1, audioCfg.masterVolume * ch));
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    sharedCtx = new AudioCtor();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume();
  }
  return sharedCtx;
}

export function playSkillSound(
  heroClass: HeroClassId,
  slot: number,
  muted: boolean,
  skillId?: string
): void {
  const vol = getEffectiveGain('sfx', muted);
  if (vol <= 0.001) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const skill = skillId ? SKILL_BY_ID[skillId] : undefined;

  if (skill?.kind === 'heal' || skill?.kind === 'buff') {
    const notes = skill.kind === 'buff' ? [440, 554.37, 659.25] : [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      g.gain.setValueAtTime(0.001, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.08 * vol), now + i * 0.06 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.35);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.4);
    });
    return;
  }

  const osc = ctx.createOscillator();
  const g = ctx.createGain();

  if (skill?.kind === 'meteor') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.28);
    g.gain.setValueAtTime(Math.max(0.002, 0.11 * vol), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
  } else if (skill?.kind === 'projectile') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(skill.id === 'frost_lance' ? 840 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
    g.gain.setValueAtTime(Math.max(0.002, 0.08 * vol), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  } else if (skill?.kind === 'aoe') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.2);
    g.gain.setValueAtTime(Math.max(0.002, 0.09 * vol), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  } else if (heroClass === 'berserker' || heroClass === 'knight' || heroClass === 'paladin') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(slot === 2 ? 220 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.14);
    g.gain.setValueAtTime(Math.max(0.002, 0.09 * vol), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  } else if (heroClass === 'assassin' || heroClass === 'archer') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heroClass === 'assassin' ? 660 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.11);
    g.gain.setValueAtTime(Math.max(0.002, 0.08 * vol), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
  } else {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(slot === 4 ? 760 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.22);
    g.gain.setValueAtTime(Math.max(0.002, 0.09 * vol), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
  }

  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.32);
}

export function playLevelUpFanfare(muted: boolean): void {
  const vol = getEffectiveGain('ui', muted);
  if (vol <= 0.001) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.09);
    g.gain.setValueAtTime(0.001, now + i * 0.09);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.11 * vol), now + i * 0.09 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.5);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.09);
    osc.stop(now + i * 0.09 + 0.55);
  });
}

export function playDashSound(muted: boolean): void {
  const vol = getEffectiveGain('sfx', muted);
  if (vol <= 0.001) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(280, now);
  osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
  osc.frequency.exponentialRampToValueAtTime(190, now + 0.24);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.11 * vol), now + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.26);
}

export function playMountSound(mounted: boolean, muted: boolean): void {
  const vol = getEffectiveGain('sfx', muted);
  if (vol <= 0.001) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = mounted ? [392.0, 523.25] : [349.23, 261.63];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = mounted ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.06);
    g.gain.setValueAtTime(0.001, now + i * 0.06);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.09 * vol), now + i * 0.06 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.22);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.06);
    osc.stop(now + i * 0.06 + 0.24);
  });
}

export function playLootSound(muted: boolean): void {
  const vol = getEffectiveGain('ui', muted);
  if (vol <= 0.001) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [659.25, 987.77].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.055);
    g.gain.setValueAtTime(0.001, now + i * 0.055);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.07 * vol), now + i * 0.055 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.2);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.055);
    osc.stop(now + i * 0.055 + 0.22);
  });
}
