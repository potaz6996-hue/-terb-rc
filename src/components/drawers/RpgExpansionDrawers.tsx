import React, { useState } from 'react';
import {
  Anvil,
  Award,
  BookOpen,
  Compass,
  DoorOpen,
  Flame,
  Hammer,
  Heart,
  Home,
  MapPin,
  PawPrint,
  RotateCcw,
  Sparkles,
  Swords,
  Trees,
  X,
} from 'lucide-react';
import {
  BOSS_SHRINES,
  computeSkillTreeBonuses,
  CRAFT_RECIPES,
  CRAFTING_MATERIALS,
  EQUIP_SLOT_LABELS,
  GEAR_BY_ID,
  HOUSE_FACILITIES,
  HOUSE_TIERS,
  MATERIAL_BY_ID,
  MAX_GEAR_INVENTORY,
  MOUNT_CATALOG,
  PET_CATALOG,
  PLAYABLE_RADIUS,
  RARITY_META,
  SKILL_TREE_BRANCH_META,
  SKILL_TREE_NODES,
  STORY_CHAPTERS,
  SUMMONABLE_BOSSES,
  UNIQUE_ABILITIES,
  WAYSTONE_DESTINATIONS,
  WORLD_ZONES,
} from '../../shared/worldData';
import type {
  BossShrineDef,
  FacilityId,
  NetMob,
  NetPlayer,
  NetShrineState,
  SkillTreeBranch,
} from '../../shared/worldData';

// 1. Housing Drawer
interface HousingDrawerProps {
  selfPlayer: NetPlayer;
  onClose: () => void;
  onEnterHouse: () => void;
  onExitHouse: () => void;
  onUpgradeHouse: () => void;
  onUpgradeFacility: (facilityId: FacilityId) => void;
}

export const HousingDrawer: React.FC<HousingDrawerProps> = ({
  selfPlayer,
  onClose,
  onEnterHouse,
  onExitHouse,
  onUpgradeHouse,
  onUpgradeFacility,
}) => {
  const houseTierNum = selfPlayer.housing?.houseTier ?? 1;
  const currentTier = HOUSE_TIERS.find((h) => h.tier === houseTierNum) ?? HOUSE_TIERS[0];
  const nextTier = HOUSE_TIERS.find((h) => h.tier === houseTierNum + 1);

  const canUpgradeHouse = (() => {
    if (!nextTier) return false;
    if (selfPlayer.gold < nextTier.upgradeCostGold) return false;
    if (nextTier.upgradeMaterials) {
      for (const [mid, req] of Object.entries(nextTier.upgradeMaterials)) {
        if ((selfPlayer.materials[mid] || 0) < req) return false;
      }
    }
    return true;
  })();

  return (
    <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-2xl rounded-2xl bg-slate-950/95 border border-amber-400/40 p-4 text-white shadow-2xl max-h-[82dvh] overflow-y-auto space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <h2 className="text-base font-bold text-amber-200 flex items-center gap-2">
            <Home className="h-4 w-4 text-amber-400" />
            <span>Saját Ház és Birtok</span>
          </h2>
          <p className="text-xs text-slate-400 font-mono">
            {currentTier.name} (Tier {currentTier.tier}/4) · Aranyad:{' '}
            <span className="text-amber-300 font-bold">{selfPlayer.gold}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Ház bezárása"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Realm Enter / Exit Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900 border border-amber-400/25 p-3.5">
        <div className="space-y-1">
          <p className="text-sm font-bold text-white">{currentTier.name}</p>
          <p className="text-xs text-slate-300">{currentTier.description}</p>
          <p className="font-mono text-[11px] text-emerald-300">
            Passzív áldás: +{currentTier.xpBonusPct}% XP · +{currentTier.goldBonusPct}% Arany · +
            {currentTier.regenBonusPct}% ÉP/MP regeneráció
          </p>
        </div>
        {selfPlayer.inHouse ? (
          <button
            type="button"
            onClick={() => {
              onExitHouse();
              onClose();
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-500 px-4 text-xs font-bold text-slate-950 hover:bg-sky-400 shrink-0"
          >
            <DoorOpen className="h-4 w-4" />
            <span>Kilépés a Menedékbe</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={selfPlayer.dead}
            onClick={() => {
              onEnterHouse();
              onClose();
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-400 px-4 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40 shrink-0"
          >
            <Home className="h-4 w-4" />
            <span>Belépés a 3D Birtokodra</span>
          </button>
        )}
      </div>

      {/* Upgrade House Tier */}
      {nextTier ? (
        <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-amber-300">
                Következő épület szint: {nextTier.name} (Tier {nextTier.tier})
              </p>
              <p className="text-xs text-slate-300 mt-0.5">{nextTier.description}</p>
              <p className="text-[11px] font-mono text-emerald-300 mt-1">
                Új bónusz: +{nextTier.xpBonusPct}% XP · +{nextTier.goldBonusPct}% Arany · +
                {nextTier.regenBonusPct}% Regeneráció
              </p>
            </div>
            <button
              type="button"
              disabled={!canUpgradeHouse}
              onClick={onUpgradeHouse}
              className="min-h-[38px] rounded-xl bg-amber-400 px-3.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40 shrink-0"
            >
              Fejlesztés ({nextTier.upgradeCostGold} A)
            </button>
          </div>
          {nextTier.upgradeMaterials && (
            <div className="flex flex-wrap gap-2 pt-1">
              {Object.entries(nextTier.upgradeMaterials).map(([mid, req]) => {
                const mat = MATERIAL_BY_ID[mid];
                const have = selfPlayer.materials[mid] || 0;
                const ok = have >= req;
                return (
                  <span
                    key={mid}
                    className={`rounded-lg border px-2 py-1 font-mono text-[10px] ${
                      ok
                        ? 'border-emerald-400/40 bg-emerald-950/30 text-emerald-300'
                        : 'border-rose-400/35 bg-rose-950/30 text-rose-300'
                    }`}
                  >
                    {mat?.name ?? mid}: {have}/{req}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-950/20 px-3 py-2 text-xs font-semibold text-emerald-300">
          Elérted a legmagasabb (Tier 4 — Mennyei Citadella) ház szintet!
        </p>
      )}

      {/* 5 Estate Facilities */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
          Birtok Építmények & Fejlesztések (Állandó bónuszok bárhol)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {HOUSE_FACILITIES.map((fac) => {
            const lv = selfPlayer.housing?.facilities?.[fac.id] ?? 0;
            const isMax = lv >= fac.maxLevel;
            const cost = fac.baseCostGold * (lv + 1);
            const canBuy = !isMax && selfPlayer.gold >= cost;

            return (
              <div
                key={fac.id}
                className="rounded-xl bg-slate-900 border border-white/10 p-3 flex flex-col justify-between gap-2"
                style={{ borderColor: `${fac.colorHex}45` }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold" style={{ color: fac.colorHex }}>
                      {fac.name}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-slate-300">
                      Lv.{lv}/{fac.maxLevel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{fac.description}</p>
                  <p className="mt-1 font-mono text-[11px] text-emerald-300">
                    {fac.effectPerLevelLabel}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onUpgradeFacility(fac.id)}
                  className="min-h-[34px] rounded-lg bg-slate-800 border border-white/15 px-3 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-40"
                >
                  {isMax ? 'Max szint' : `Építés / Fejlesztés (${cost} Arany)`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// 2. Companions (Mounts & Pets) Drawer
interface CompanionsDrawerProps {
  selfPlayer: NetPlayer;
  onClose: () => void;
  onBuyMount: (mountId: string) => void;
  onToggleMount: (mountId?: string) => void;
  onBuyPet: (petId: string) => void;
  onEquipPet: (petId: string | null) => void;
  onOpenCrafting: () => void;
}

export const CompanionsDrawer: React.FC<CompanionsDrawerProps> = ({
  selfPlayer,
  onClose,
  onBuyMount,
  onToggleMount,
  onBuyPet,
  onEquipPet,
  onOpenCrafting,
}) => {
  const [tab, setTab] = useState<'mounts' | 'pets'>('mounts');

  return (
    <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-2xl rounded-2xl bg-slate-950/95 border border-emerald-400/35 p-4 text-white shadow-2xl max-h-[82dvh] overflow-y-auto space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <h2 className="text-base font-bold text-emerald-200 flex items-center gap-2">
            <PawPrint className="h-4 w-4 text-emerald-400" />
            <span>Hátasok (Mount) és Harci Petek</span>
          </h2>
          <p className="text-xs text-slate-400 font-mono">
            Aranyad: <span className="text-amber-300 font-bold">{selfPlayer.gold}</span> · Birtokolt hátas:{' '}
            {selfPlayer.ownedMounts.length}/{MOUNT_CATALOG.length} · Pet:{' '}
            {selfPlayer.ownedPets.length}/{PET_CATALOG.length}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Hátasok bezárása"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('mounts')}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
            tab === 'mounts'
              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
              : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Hátasok (Lovak, Farkas, Sárkány)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('pets')}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
            tab === 'pets'
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
              : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Heart className="h-3.5 w-3.5" />
          <span>Harci Petek (Társak)</span>
        </button>
      </div>

      {tab === 'mounts' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {MOUNT_CATALOG.map((m) => {
            const owned = selfPlayer.ownedMounts.includes(m.id);
            const active = selfPlayer.activeMountId === m.id && selfPlayer.mounted;
            const meta = RARITY_META[m.rarity];
            const canBuy = m.priceGold > 0 && selfPlayer.gold >= m.priceGold;

            return (
              <div
                key={m.id}
                className="rounded-xl border bg-slate-900 p-3.5 flex flex-col justify-between gap-2.5"
                style={{ borderColor: active ? '#38BDF8' : `${meta.colorHex}55` }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold" style={{ color: meta.colorHex }}>
                      {m.name}
                    </span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                      +{m.speedBonusPct}% sebesség
                    </span>
                  </div>
                  <p className="text-[10px] font-mono text-slate-400 mt-0.5">{meta.label}</p>
                  <p className="mt-1.5 text-xs text-slate-300">{m.description}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  {owned ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleMount(m.id);
                      }}
                      className={`w-full min-h-[36px] rounded-lg px-3 text-xs font-bold ${
                        active
                          ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                          : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                      }`}
                    >
                      {active ? 'Leszállás a hátasról' : 'Felszállás'}
                    </button>
                  ) : m.priceGold > 0 ? (
                    <>
                      <span className="font-mono text-xs font-bold text-amber-300">
                        {m.priceGold} Arany
                      </span>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyMount(m.id)}
                        className="min-h-[36px] rounded-lg bg-amber-400 px-3.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
                      >
                        Megvesz
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenCrafting}
                      className="w-full min-h-[36px] rounded-lg border border-orange-400/40 bg-orange-500/15 px-3 text-xs font-bold text-orange-200 hover:bg-orange-500/25"
                    >
                      Kovácsolással megszerezhető →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {PET_CATALOG.map((p) => {
            const owned = selfPlayer.ownedPets.includes(p.id);
            const equipped = selfPlayer.activePetId === p.id;
            const meta = RARITY_META[p.rarity];
            const canBuy = p.priceGold > 0 && selfPlayer.gold >= p.priceGold;

            return (
              <div
                key={p.id}
                className="rounded-xl border bg-slate-900 p-3.5 flex flex-col justify-between gap-2.5"
                style={{ borderColor: equipped ? '#34D399' : `${meta.colorHex}55` }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold" style={{ color: meta.colorHex }}>
                      {p.name}
                    </span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300">
                      {Math.round(p.atkRatio * 100)}% Hős ATK
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-emerald-300 mt-0.5">
                    {p.passiveLabel}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-300">{p.description}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  {owned ? (
                    <button
                      type="button"
                      onClick={() => onEquipPet(equipped ? null : p.id)}
                      className={`w-full min-h-[36px] rounded-lg px-3 text-xs font-bold ${
                        equipped
                          ? 'bg-slate-800 border border-white/20 text-slate-200 hover:bg-slate-700'
                          : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                      }`}
                    >
                      {equipped ? 'Pihentetés (Eltávolítás)' : 'Harcba hívás'}
                    </button>
                  ) : p.priceGold > 0 ? (
                    <>
                      <span className="font-mono text-xs font-bold text-amber-300">
                        {p.priceGold} Arany
                      </span>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyPet(p.id)}
                        className="min-h-[36px] rounded-lg bg-amber-400 px-3.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
                      >
                        Örökbefogadás
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenCrafting}
                      className="w-full min-h-[36px] rounded-lg border border-purple-400/40 bg-purple-500/15 px-3 text-xs font-bold text-purple-200 hover:bg-purple-500/25"
                    >
                      Kovácsolással kikelthető →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// 3. Crafting & Materials Drawer
interface CraftingDrawerProps {
  selfPlayer: NetPlayer;
  onClose: () => void;
  onCraft: (recipeId: string) => void;
}

export const CraftingDrawer: React.FC<CraftingDrawerProps> = ({
  selfPlayer,
  onClose,
  onCraft,
}) => {
  const [cat, setCat] = useState<'all' | 'gear' | 'mount' | 'pet' | 'consumable'>('all');

  const filtered = CRAFT_RECIPES.filter((r) => cat === 'all' || r.category === cat);

  return (
    <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-2xl rounded-2xl bg-slate-950/95 border border-orange-400/40 p-4 text-white shadow-2xl max-h-[82dvh] overflow-y-auto space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <h2 className="text-base font-bold text-orange-200 flex items-center gap-2">
            <Anvil className="h-4 w-4 text-orange-400" />
            <span>Kovácsolás & Alkímia (Crafting)</span>
          </h2>
          <p className="text-xs text-slate-400 font-mono">
            Aranyad: <span className="text-amber-300 font-bold">{selfPlayer.gold}</span> · Hátizsák:{' '}
            {selfPlayer.gearInventory.length}/{MAX_GEAR_INVENTORY}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Kovácsolás bezárása"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Materials Inventory */}
      <div className="rounded-xl bg-slate-900 border border-white/10 p-3 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Trees className="h-3.5 w-3.5 text-emerald-400" />
          <span>Nyersanyagaid (Bányászatból, Bossokból és Kazamatákból)</span>
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {CRAFTING_MATERIALS.map((mat) => {
            const count = selfPlayer.materials[mat.id] || 0;
            return (
              <div
                key={mat.id}
                title={mat.description}
                className="flex items-center justify-between rounded-lg bg-slate-950 border border-white/10 px-2.5 py-1.5"
              >
                <span className="text-[11px] font-semibold truncate" style={{ color: mat.colorHex }}>
                  {mat.name}
                </span>
                <span className="font-mono text-xs font-bold text-white ml-1">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'all', label: 'Összes recept' },
            { id: 'gear', label: 'Legendás & Mitikus Tárgyak' },
            { id: 'mount', label: 'Hátasok' },
            { id: 'pet', label: 'Harci Petek' },
            { id: 'consumable', label: 'Italok' },
          ] as const
        ).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              cat === c.id
                ? 'bg-orange-400 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Recipes Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {filtered.map((rec) => {
          const lvOk = selfPlayer.level >= rec.minLevel;
          const goldOk = selfPlayer.gold >= rec.goldCost;
          const bagOk = !rec.resultGearId || selfPlayer.gearInventory.length < MAX_GEAR_INVENTORY;
          const matsOk = Object.entries(rec.materials).every(
            ([mid, req]) => (selfPlayer.materials[mid] || 0) >= req
          );
          const canCraft = lvOk && goldOk && bagOk && matsOk;
          const gearTpl = rec.resultGearId ? GEAR_BY_ID[rec.resultGearId] : undefined;
          const uniqueAb = gearTpl?.uniqueAbilityId
            ? UNIQUE_ABILITIES[gearTpl.uniqueAbilityId]
            : undefined;

          return (
            <div
              key={rec.id}
              className="rounded-xl border bg-slate-900 p-3.5 flex flex-col justify-between gap-2.5"
              style={{ borderColor: `${rec.accentHex}55` }}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-bold" style={{ color: rec.accentHex }}>
                    {rec.name}
                  </span>
                  <span
                    className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                      lvOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    Lv.{rec.minLevel}+
                  </span>
                </div>
                <p className="text-xs text-slate-300">{rec.description}</p>
                {gearTpl && (
                  <p className="font-mono text-[10px] text-slate-400">
                    {EQUIP_SLOT_LABELS[gearTpl.slot]} · +{gearTpl.atkBonus} ATK · +{gearTpl.hpBonus} ÉP
                  </p>
                )}
                {uniqueAb && (
                  <p className="text-[11px] font-semibold" style={{ color: uniqueAb.colorHex }}>
                    Egyedi képesség: {uniqueAb.name}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {Object.entries(rec.materials).map(([mid, req]) => {
                    const mat = MATERIAL_BY_ID[mid];
                    const have = selfPlayer.materials[mid] || 0;
                    const ok = have >= req;
                    return (
                      <span
                        key={mid}
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                          ok
                            ? 'border-emerald-400/35 bg-emerald-950/30 text-emerald-300'
                            : 'border-rose-400/35 bg-rose-950/30 text-rose-300'
                        }`}
                      >
                        {mat?.name ?? mid}: {have}/{req}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="font-mono text-xs font-bold text-amber-300">
                  {rec.goldCost} Arany
                </span>
                <button
                  type="button"
                  disabled={!canCraft}
                  onClick={() => onCraft(rec.id)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-orange-400 px-3 text-xs font-bold text-slate-950 hover:bg-orange-300 disabled:opacity-40"
                >
                  <Hammer className="h-3.5 w-3.5" />
                  <span>Elkészítés</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// 4. Skill Tree Panel (inside Skills Drawer)
interface SkillTreePanelProps {
  selfPlayer: NetPlayer;
  onUpgradeNode: (nodeId: string) => void;
  onResetTree: () => void;
}

export const SkillTreePanel: React.FC<SkillTreePanelProps> = ({
  selfPlayer,
  onUpgradeNode,
  onResetTree,
}) => {
  const [branch, setBranch] = useState<SkillTreeBranch>('vanguard');
  const ranks = selfPlayer.skillTreeRanks || {};
  const bonuses = computeSkillTreeBonuses(ranks);
  const spentPoints = Object.values(ranks).reduce((acc, v) => acc + (v || 0), 0);
  const nodes = SKILL_TREE_NODES.filter((n) => n.branch === branch).sort((a, b) => a.tier - b.tier);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900 border border-white/10 p-3">
        <div className="text-xs text-slate-300 space-y-1">
          <p className="font-bold text-violet-200">
            Elérhető Képességpont: <span className="text-amber-300">{selfPlayer.skillPoints}</span> ·
            Elköltött pontok: {spentPoints}
          </p>
          <p className="font-mono text-[11px] text-emerald-300">
            Aktív fa bónusz: +{Math.round(bonuses.atkPct * 100)}% ATK · +
            {Math.round(bonuses.hpPct * 100)}% ÉP · +{Math.round(bonuses.critPct * 100)}% Krit · -
            {Math.round(bonuses.cdrPct * 100)}% CDR · +{Math.round(bonuses.bossDmgPct * 100)}% Boss
          </p>
        </div>
        {spentPoints > 0 && (
          <button
            type="button"
            onClick={onResetTree}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Pontok visszaállítása</span>
          </button>
        )}
      </div>

      {/* 4 Branches */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(['vanguard', 'arcana', 'shadow', 'warden'] as SkillTreeBranch[]).map((br) => {
          const meta = SKILL_TREE_BRANCH_META[br];
          const active = branch === br;
          return (
            <button
              key={br}
              type="button"
              onClick={() => setBranch(br)}
              className={`rounded-xl border p-2.5 text-left transition-colors ${
                active ? 'bg-slate-800' : 'bg-slate-900/70 border-white/10 hover:bg-slate-900'
              }`}
              style={{ borderColor: active ? meta.colorHex : undefined }}
            >
              <p className="text-xs font-bold" style={{ color: meta.colorHex }}>
                {meta.name}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400 line-clamp-2">{meta.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* 5 Nodes of selected branch */}
      <div className="space-y-2.5">
        {nodes.map((node) => {
          const rank = ranks[node.id] || 0;
          const isMax = rank >= node.maxRank;
          const reqMet = !node.requires || (ranks[node.requires] || 0) >= 1;
          const canUpgrade = !isMax && reqMet && selfPlayer.skillPoints > 0;
          const brMeta = SKILL_TREE_BRANCH_META[node.branch];

          return (
            <div
              key={node.id}
              className="rounded-xl border bg-slate-900 p-3 flex items-center justify-between gap-3"
              style={{
                borderColor: rank > 0 ? `${brMeta.colorHex}80` : 'rgba(255,255,255,0.1)',
                opacity: reqMet ? 1 : 0.6,
              }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950"
                    style={{ backgroundColor: brMeta.colorHex }}
                  >
                    T{node.tier}
                  </span>
                  <span className="text-sm font-bold text-white truncate">{node.name}</span>
                  <span className="font-mono text-xs font-bold text-sky-300">
                    {rank}/{node.maxRank}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300">{node.description}</p>
                {!reqMet && node.requires && (
                  <p className="mt-0.5 text-[10px] text-amber-300">
                    Előfeltétel: előző szintű csomópont legalább Lv.1
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={!canUpgrade}
                onClick={() => onUpgradeNode(node.id)}
                className="min-h-[36px] rounded-lg bg-violet-500 px-3 text-xs font-bold text-slate-950 hover:bg-violet-400 disabled:opacity-40 shrink-0"
              >
                {isMax ? 'Max' : '+1 Pont'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// 5. Main Story Section (inside Quests Drawer)
interface StorySectionProps {
  selfPlayer: NetPlayer;
  onClaimStory: () => void;
}

export const StorySection: React.FC<StorySectionProps> = ({ selfPlayer, onClaimStory }) => {
  const idx = selfPlayer.storyChapterIndex ?? 0;
  const chapter = STORY_CHAPTERS[idx];

  const getProgress = () => {
    if (!chapter) return 0;
    const sp = selfPlayer.storyProgress || {
      kills: 0,
      gathers: 0,
      crafts: 0,
      summonedBossKills: 0,
      dungeonClears: 0,
      houseUpgrades: 0,
    };
    if (chapter.kind === 'kill_any') return sp.kills;
    if (chapter.kind === 'gather') return sp.gathers;
    if (chapter.kind === 'craft') return sp.crafts;
    if (chapter.kind === 'upgrade_house') return sp.houseUpgrades;
    if (chapter.kind === 'summon_boss') return sp.summonedBossKills;
    if (chapter.kind === 'clear_dungeon') return sp.dungeonClears;
    if (chapter.kind === 'level') return selfPlayer.level;
    return 0;
  };

  if (!chapter) {
    return (
      <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/25 p-3.5 space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
          <BookOpen className="h-4 w-4" />
          <span>Fő Történet Befejezve ({STORY_CHAPTERS.length}/{STORY_CHAPTERS.length})</span>
        </p>
        <p className="text-xs text-slate-300">
          Teljesítetted Éterbérc összes fő történetszálát és kiérdemelted a Halhatatlan Legenda címet!
        </p>
      </div>
    );
  }

  const rawProg = getProgress();
  const clamped = Math.min(chapter.targetCount, rawProg);
  const ready = rawProg >= chapter.targetCount;
  const pct = Math.max(0, Math.min(100, (clamped / Math.max(1, chapter.targetCount)) * 100));
  const mat = chapter.materialReward ? MATERIAL_BY_ID[chapter.materialReward.id] : undefined;

  return (
    <div className="rounded-xl border border-sky-400/45 bg-sky-950/25 p-3.5 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
            Fő Történet · {chapter.chapter}/{STORY_CHAPTERS.length}. Fejezet · {chapter.speaker}
          </p>
          <h3 className="text-sm font-bold text-white">{chapter.title}</h3>
        </div>
        <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
          {clamped}/{chapter.targetCount}
        </span>
      </div>

      <p className="text-xs italic text-slate-300">"{chapter.loreText}"</p>
      <p className="text-xs font-semibold text-sky-200">Cél: {chapter.objectiveLabel}</p>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-sky-400 transition-[width]" style={{ width: `${pct}%` }} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="font-mono text-[11px] text-slate-300">
          Jutalom: {chapter.xpReward} XP · {chapter.goldReward} Arany · +{chapter.ticketReward} Kristály
          {mat && chapter.materialReward ? ` · +${chapter.materialReward.count} ${mat.name}` : ''}
        </span>
        {ready ? (
          <button
            type="button"
            onClick={onClaimStory}
            className="rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
          >
            Fejezet lezárása
          </button>
        ) : (
          <span className="text-xs font-semibold text-slate-400">Folyamatban</span>
        )}
      </div>
    </div>
  );
};

// 6. 27 Summonable Bosses Shrine Drawer Content
interface ShrineBossListProps {
  shrineDef: BossShrineDef;
  shrineState: NetShrineState | undefined;
  mobs: NetMob[];
  selfPlayer: NetPlayer;
  now: number;
  onSummonBoss: (shrineId: string, bossId: string) => void;
  onClose: () => void;
}

export const ShrineBossDrawer: React.FC<ShrineBossListProps> = ({
  shrineDef,
  shrineState,
  mobs,
  selfPlayer,
  now,
  onSummonBoss,
  onClose,
}) => {
  const [tierFilter, setTierFilter] = useState<'all' | 'low' | 'mid' | 'high'>('all');

  const shrineActiveMob = shrineState?.activeMobId
    ? mobs.find((m) => m.id === shrineState.activeMobId && !m.dead)
    : undefined;
  const shrineCooldownSec = Math.max(
    0,
    Math.ceil(((shrineState?.cooldownUntil || 0) - now) / 1000)
  );

  const visibleBosses = SUMMONABLE_BOSSES.filter((b) => {
    if (tierFilter === 'low') return b.level <= 60;
    if (tierFilter === 'mid') return b.level > 60 && b.level <= 135;
    if (tierFilter === 'high') return b.level > 135;
    return true;
  });

  return (
    <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-2xl rounded-2xl bg-slate-950/95 border border-orange-400/35 p-4 text-white shadow-2xl max-h-[82dvh] overflow-y-auto space-y-3">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <h2 className="text-base font-bold text-orange-200 flex items-center gap-2">
            <Flame className="h-4 w-4 text-orange-400" />
            <span>
              {shrineDef.name} ({SUMMONABLE_BOSSES.length} Idézhető Boss)
            </span>
          </h2>
          <p className="text-xs text-slate-400">
            {shrineDef.zone} · Aranyad:{' '}
            <span className="font-mono text-amber-300 font-bold">{selfPlayer.gold}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Oltár bezárása"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {shrineActiveMob ? (
        <div className="rounded-xl bg-rose-950/50 border border-rose-500/40 p-3 text-xs text-rose-200">
          Jelenleg egy megidézett főellenség harcol az oltárnál:{' '}
          <strong>{shrineActiveMob.name}</strong> ({Math.round(shrineActiveMob.hp)} /{' '}
          {shrineActiveMob.maxHp} ÉP). Győzzétek le az új idézés előtt!
        </div>
      ) : shrineCooldownSec > 0 ? (
        <div className="rounded-xl bg-amber-950/50 border border-amber-500/40 p-3 text-xs text-amber-200 font-mono tabular-nums">
          Az oltár éteri energiája töltődik: {shrineCooldownSec} mp múlva idézhető új boss.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'all', label: `Mind (${SUMMONABLE_BOSSES.length})` },
            { id: 'low', label: 'Lv.6–60' },
            { id: 'mid', label: 'Lv.61–135' },
            { id: 'high', label: 'Lv.136–200' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTierFilter(t.id)}
            className={`rounded-lg px-3 py-1 text-xs font-bold ${
              tierFilter === t.id
                ? 'bg-orange-400 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {visibleBosses.map((opt) => {
          const canAfford = selfPlayer.gold >= opt.summonCost;
          const disabled =
            Boolean(shrineActiveMob) || shrineCooldownSec > 0 || !canAfford || selfPlayer.dead;
          const dropMat = MATERIAL_BY_ID[opt.dropMaterialId];
          return (
            <div
              key={opt.id}
              className="rounded-xl bg-slate-900 border border-white/10 p-3 flex flex-col justify-between gap-2"
              style={{ borderColor: `${opt.accentHex}45` }}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold" style={{ color: opt.accentHex }}>
                    {opt.title}
                  </p>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 shrink-0">
                    Lv.{opt.level}
                  </span>
                </div>
                <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-400">
                  {opt.maxHp.toLocaleString('hu-HU')} ÉP · {opt.xpReward.toLocaleString('hu-HU')} XP ·{' '}
                  {opt.goldReward.toLocaleString('hu-HU')} Arany
                </p>
                <p className="mt-1 text-xs text-slate-300">{opt.subtitle}</p>
                {dropMat && (
                  <p className="mt-1 text-[10px] font-mono" style={{ color: dropMat.colorHex }}>
                    Zsákmány: +{dropMat.name} & ritka kincs
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                <span className="font-mono text-xs text-amber-300">
                  {opt.summonCost === 0 ? 'Ingyenes rituálé' : `${opt.summonCost} Arany`}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onSummonBoss(shrineDef.id, opt.id);
                    onClose();
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-orange-500 px-3 text-xs font-bold text-slate-950 hover:bg-orange-400 disabled:opacity-40"
                >
                  <Swords className="h-3.5 w-3.5" />
                  <span>Idézés</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// 7. World Map Overview for 10000x10000 World (inside Portal Drawer)
export const WorldMapOverview: React.FC<{ selfPlayer: NetPlayer }> = ({ selfPlayer }) => {
  const discovered = new Set(selfPlayer.discoveredZones || []);
  const size = 260;
  const pad = 12;
  const span = size - pad * 2;
  const mapCoord = (v: number) => pad + ((v + PLAYABLE_RADIUS) / (PLAYABLE_RADIUS * 2)) * span;
  const px = mapCoord(selfPlayer.x);
  const pz = mapCoord(selfPlayer.z);

  return (
    <div className="rounded-xl bg-slate-900 border border-white/10 p-3 space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-sky-300 flex items-center gap-1.5">
          <Compass className="h-4 w-4" />
          <span>10000×10000 Nyílt Világtérkép</span>
        </span>
        <span className="font-mono text-[11px] text-emerald-300">
          Felfedezve: {discovered.size}/{WORLD_ZONES.length} zóna
        </span>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-center">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="w-[210px] h-[210px] shrink-0 rounded-xl bg-slate-950 border border-white/10"
        >
          <line x1={size / 2} y1={pad} x2={size / 2} y2={size - pad} stroke="rgba(148,163,184,0.15)" />
          <line x1={pad} y1={size / 2} x2={size - pad} y2={size / 2} stroke="rgba(148,163,184,0.15)" />
          {WORLD_ZONES.map((z) => {
            const x = mapCoord(z.centerX);
            const y = mapCoord(z.centerZ);
            const isDisc = discovered.has(z.name);
            return (
              <g key={z.id}>
                <circle
                  cx={x}
                  cy={y}
                  r={10}
                  fill={z.colorHex}
                  fillOpacity={isDisc ? 0.25 : 0.08}
                  stroke={z.colorHex}
                  strokeOpacity={isDisc ? 0.8 : 0.35}
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={y - 11}
                  textAnchor="middle"
                  fontSize="6.5"
                  fill={isDisc ? '#E2E8F0' : '#64748B'}
                >
                  {z.recommendedLevel > 1 ? `Lv.${z.recommendedLevel}` : 'Város'}
                </text>
              </g>
            );
          })}
          {BOSS_SHRINES.map((s) => (
            <rect
              key={s.id}
              x={mapCoord(s.x) - 2}
              y={mapCoord(s.z) - 2}
              width={4}
              height={4}
              fill={s.colorHex}
            />
          ))}
          {!selfPlayer.activeDungeonId && !selfPlayer.inHouse && (
            <circle cx={px} cy={pz} r={4.2} fill="#FFFFFF" stroke="#38BDF8" strokeWidth={1.6} />
          )}
        </svg>

        <div className="flex-1 grid grid-cols-1 gap-1 max-h-[210px] overflow-y-auto w-full pr-1">
          {WORLD_ZONES.map((z) => {
            const isDisc = discovered.has(z.name);
            const hasWp = WAYSTONE_DESTINATIONS.some((w) => w.zone === z.name);
            return (
              <div
                key={z.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/80 border border-white/5 px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="h-3 w-3 shrink-0" style={{ color: z.colorHex }} />
                  <span
                    className={`font-semibold truncate ${
                      isDisc ? 'text-white' : 'text-slate-500'
                    }`}
                  >
                    {z.name}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-slate-400 shrink-0">
                  {z.levelRange}
                  {hasWp ? ' · Kapu' : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
