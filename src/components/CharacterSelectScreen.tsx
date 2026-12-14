import React, { useEffect, useState } from 'react';
import {
  Axe,
  Crown,
  History,
  Monitor,
  Play,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Sword,
  Swords,
  Trash2,
  Wind,
} from 'lucide-react';
import {
  HERO_CLASSES,
  HERO_CLASS_ORDER,
  SKILL_BY_ID,
  SKILL_LIBRARY,
} from '../shared/worldData';
import type { HeroClassId, SavedHeroProfile } from '../shared/worldData';
import { deleteLocalSave, loadLocalSaves, mergeSaves } from '../shared/localSaves';

interface CharacterSelectScreenProps {
  onEnterRealm: (
    name: string,
    heroClass: HeroClassId,
    initialSkills: [string, string, string, string],
    saveId?: string,
    savedProfile?: SavedHeroProfile
  ) => void;
}

export const CharacterSelectScreen: React.FC<CharacterSelectScreenProps> = ({
  onEnterRealm,
}) => {
  const [name, setName] = useState('Kaelen');
  const [selectedClass, setSelectedClass] = useState<HeroClassId>('knight');
  const [selectedSlot, setSelectedSlot] = useState<1 | 2 | 3 | 4>(1);
  const [equippedSkills, setEquippedSkills] = useState<[string, string, string, string]>(() => [
    ...HERO_CLASSES.knight.defaultSkills,
  ]);
  const [saves, setSaves] = useState<SavedHeroProfile[]>(() => loadLocalSaves());

  useEffect(() => {
    let active = true;
    fetch('/api/saves')
      .then((res) => (res.ok ? res.json() : []))
      .then((serverList: SavedHeroProfile[]) => {
        if (!active || !Array.isArray(serverList)) return;
        setSaves(mergeSaves(serverList, loadLocalSaves()));
      })
      .catch(() => {
        // Fallback to localStorage saves if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDeleteSave = async (saveId: string) => {
    deleteLocalSave(saveId);
    setSaves((prev) => prev.filter((s) => s.saveId !== saveId));
    try {
      await fetch(`/api/save/${encodeURIComponent(saveId)}`, { method: 'DELETE' });
    } catch {
      // Ignore network errors
    }
  };

  const handleSelectClass = (id: HeroClassId) => {
    setSelectedClass(id);
    setEquippedSkills([...HERO_CLASSES[id].defaultSkills]);
  };

  const handleAssignSkill = (skillId: string) => {
    setEquippedSkills((prev) => {
      const next = [...prev] as [string, string, string, string];
      const targetIdx = selectedSlot - 1;
      const existingIdx = next.indexOf(skillId);
      if (existingIdx === targetIdx) return prev;
      if (existingIdx !== -1) {
        const prevSkill = next[targetIdx];
        next[targetIdx] = skillId;
        next[existingIdx] = prevSkill;
      } else {
        next[targetIdx] = skillId;
      }
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onEnterRealm(name.trim() || 'Kalandor', selectedClass, equippedSkills);
  };

  const renderClassIcon = (id: HeroClassId) => {
    if (id === 'knight') return <Shield className="h-5 w-5" />;
    if (id === 'archer') return <Wind className="h-5 w-5" />;
    if (id === 'mage') return <Sparkles className="h-5 w-5" />;
    if (id === 'berserker') return <Axe className="h-5 w-5" />;
    if (id === 'assassin') return <Swords className="h-5 w-5" />;
    return <Crown className="h-5 w-5" />;
  };

  const currentCfg = HERO_CLASSES[selectedClass];

  return (
    <div className="min-h-[100dvh] w-full overflow-y-auto bg-[#090D16] text-slate-100 flex items-start sm:items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl rounded-3xl bg-[#111827] border border-white/10 p-4 sm:p-7 shadow-2xl my-2 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs font-semibold text-sky-400">
              3D Nyílt Világú MMORPG · 10000×10000 Térkép · 10 Dungeon · Ház & Hátasok
            </p>
            <h1 className="mt-1 text-2xl sm:text-4xl font-bold tracking-tight text-white">
              Éterbérc Online
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md">
            Folytasd a mentett hősödet, vagy hozz létre új kalandort 6 kasztból és{' '}
            {SKILL_LIBRARY.length} egyedi képességből!
          </p>
        </div>

        {/* Saved Heroes Continue Panel */}
        {saves.length > 0 && (
          <div className="rounded-2xl bg-[#0F172A] border border-emerald-400/30 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-emerald-400" />
                <span className="text-xs sm:text-sm font-bold text-emerald-200">
                  Mentett Hősök — Folytatás ({saves.length})
                </span>
              </div>
              <span className="text-[11px] text-slate-400">
                Automatikus és kézi mentés megőrzi a szinted, felszerelésed, házad és küldetéseid
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {saves.slice(0, 6).map((s) => {
                const cfg = HERO_CLASSES[s.heroClass] ?? HERO_CLASSES.knight;
                const savedDate = s.savedAt
                  ? new Date(s.savedAt).toLocaleString('hu-HU', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Mentve';
                return (
                  <div
                    key={s.saveId}
                    className="rounded-xl bg-[#162033] border border-white/10 p-3 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white truncate">{s.name}</span>
                        <span className="font-mono text-xs font-bold text-sky-300 shrink-0">
                          Lv.{s.level}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium" style={{ color: cfg.accentHex }}>
                        {cfg.name} · {s.gold} Arany
                      </p>
                      <p className="mt-1 font-mono text-[10px] text-slate-400">
                        Ház: Lv.{s.housing?.houseTier ?? 1} · Hátas: {s.ownedMounts?.length ?? 0} · Pet:{' '}
                        {s.ownedPets?.length ?? 0}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-500">Utolsó mentés: {savedDate}</p>
                    </div>

                    <div className="flex items-center gap-1.5 pt-1 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() =>
                          onEnterRealm(s.name, s.heroClass, s.equippedSkills, s.saveId, s)
                        }
                        className="flex-1 inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Folytatás</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSave(s.saveId)}
                        title="Mentés törlése"
                        aria-label={`${s.name} mentésének törlése`}
                        className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-rose-400/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Name Input */}
          <div>
            <label className="block">
              <span className="text-xs font-semibold text-slate-300">Új karakter neve</span>
              <input
                type="text"
                maxLength={18}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Add meg a hősöd nevét..."
                className="mt-1.5 w-full sm:max-w-sm min-h-[46px] rounded-xl bg-[#1F2937] border border-white/10 px-4 text-base font-medium text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>
          </div>

          {/* 6-Class Selection Grid */}
          <div>
            <span className="block text-xs font-semibold text-slate-300 mb-2.5">
              Válassz kasztot (6 hőstípus)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {HERO_CLASS_ORDER.map((id) => {
                const cfg = HERO_CLASSES[id];
                const active = selectedClass === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectClass(id)}
                    className={`flex flex-col justify-between rounded-2xl p-4 text-left border transition-colors ${
                      active
                        ? 'bg-[#1E293B] border-sky-400 text-white'
                        : 'bg-[#0F172A] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-base font-bold text-white">{cfg.name}</span>
                          <p className="text-[11px] font-medium text-slate-400">{cfg.title}</p>
                        </div>
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${cfg.accentHex}26`, color: cfg.accentHex }}
                        >
                          {renderClassIcon(id)}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-300">
                        {cfg.description}
                      </p>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tabular-nums text-slate-400">
                      <span>ÉP {cfg.baseHp}</span>
                      <span aria-hidden="true">·</span>
                      <span>MP {cfg.baseMp}</span>
                      <span aria-hidden="true">·</span>
                      <span>Sebzés {cfg.baseAtk}</span>
                      <span aria-hidden="true">·</span>
                      <span>Krit {Math.round(cfg.critBonus * 100)}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 Active Slots + Choose from Expanded Skill Library */}
          <div className="rounded-2xl bg-[#0F172A] border border-white/10 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-white">
                  {currentCfg.name} — 4 aktív képesség ({SKILL_LIBRARY.length} választható képességből)
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Kattints egy helyre (1–4), majd válaszd ki alul, melyik képességet teszed bele.
                  Játék közben a Képességek ablakban fejleszthetők és a Képességfán erősíthetők!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEquippedSkills([...currentCfg.defaultSkills])}
                className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Kaszt alapértelmezett</span>
              </button>
            </div>

            {/* 4 Equipped Slots */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {equippedSkills.map((skillId, idx) => {
                const slotNum = (idx + 1) as 1 | 2 | 3 | 4;
                const skill = SKILL_BY_ID[skillId];
                const isSelectedSlot = selectedSlot === slotNum;
                if (!skill) return null;
                return (
                  <button
                    key={slotNum}
                    type="button"
                    onClick={() => setSelectedSlot(slotNum)}
                    className={`rounded-xl p-3 text-left border transition-colors ${
                      isSelectedSlot
                        ? 'bg-[#1E293B] border-sky-400'
                        : 'bg-[#162033] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-sky-400">
                        {slotNum}. hely
                      </span>
                      <span className="text-[10px] text-slate-400">{skill.categoryLabel}</span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-white truncate">{skill.name}</p>
                    <p className="mt-1 font-mono text-[10px] tabular-nums text-slate-400">
                      {skill.manaCost} MP · {skill.cooldownSec} mp
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Skill Library Choices */}
            <div className="pt-2 border-t border-white/10">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-semibold text-slate-300">
                  Válassz képességet a(z) {selectedSlot}. helyre ({SKILL_LIBRARY.length} képesség):
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-[260px] overflow-y-auto pr-1">
                {SKILL_LIBRARY.map((skill) => {
                  const equippedIdx = equippedSkills.indexOf(skill.id);
                  const isInSelected = equippedIdx === selectedSlot - 1;
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      onClick={() => handleAssignSkill(skill.id)}
                      className={`flex flex-col justify-between rounded-xl p-2.5 text-left border transition-colors ${
                        isInSelected
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : equippedIdx !== -1
                          ? 'bg-slate-800/80 border-emerald-400/35 text-slate-100 hover:border-sky-400/60'
                          : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="text-xs font-bold truncate"
                            style={{ color: skill.accentHex }}
                          >
                            {skill.name}
                          </span>
                          {equippedIdx !== -1 && (
                            <span className="font-mono text-[10px] font-bold text-emerald-300 shrink-0">
                              [{equippedIdx + 1}]
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {skill.categoryLabel} · {skill.manaCost} MP
                        </p>
                      </div>
                      <p className="mt-1.5 text-[10px] leading-snug text-slate-400 line-clamp-2">
                        {skill.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-safe">
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Monitor className="h-3.5 w-3.5 text-sky-400" />
                LoL irányítás: Jobb klikk (mozgás, támadás) · Q W E R (skillek) · M (hátas) · D F (italok)
              </span>
              <span className="inline-flex items-center gap-1">
                <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
                Koppintás · Ujjal kamera · Jobb gombok
              </span>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 px-8 py-3 text-sm font-bold text-slate-950 transition-transform active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Sword className="h-4 w-4" />
              <span>Új hős indítása</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
