import React, { useEffect, useState } from 'react';
import {
  Anvil,
  ArrowUpCircle,
  Award,
  BookOpen,
  Castle,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Crosshair,
  DoorOpen,
  Flame,
  FlaskConical,
  Gamepad2,
  Gem,
  Hammer,
  Home,
  Keyboard,
  Lock,
  MessageSquare,
  Monitor,
  PawPrint,
  RotateCcw,
  Save,
  ScrollText,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Skull,
  Sparkles,
  Sword,
  Swords,
  Trash2,
  Trees,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  BOSS_SHRINES,
  computeEquippedGearTotals,
  computeSkillTreeBonuses,
  DUNGEONS,
  EQUIP_SLOT_LABELS,
  GACHA_PITY_MYTHIC,
  GACHA_SINGLE_GOLD,
  GACHA_TEN_GOLD,
  GEAR_BY_ID,
  GEAR_CATALOG,
  getGearEnhanceCost,
  getGearScaledStats,
  getGearSellValue,
  getMilestoneRewardForLevel,
  getNextMilestoneLevel,
  getScaledSkillStats,
  getSkillGoldUpgradeCost,
  HERO_CLASSES,
  HOUSING_ARENA_RADIUS,
  HOUSING_ARENA_X,
  HOUSING_ARENA_Z,
  isBossKind,
  MATERIAL_BY_ID,
  MAX_GEAR_ENHANCE,
  MAX_GEAR_INVENTORY,
  MAX_PLAYER_LEVEL,
  MAX_SKILL_LEVEL,
  MOUNT_BY_ID,
  PET_BY_ID,
  PLAYABLE_RADIUS,
  QUESTS,
  RARITY_META,
  SKILL_BY_ID,
  SKILL_LIBRARY,
  STORY_CHAPTERS,
  UNIQUE_ABILITIES,
  WAYSTONE_DESTINATIONS,
  WEAPON_TIERS,
  WORLD_ZONES,
  zoneNameAt,
} from '../shared/worldData';
import type {
  AdminCommand,
  ChatEntry,
  EquipSlot,
  FacilityId,
  GachaPullEntry,
  NetMob,
  NetPlayer,
  NetShrineState,
} from '../shared/worldData';
import { TouchJoystick } from './TouchJoystick';
import type { JoystickInput, NearbyInteractable } from './WorldCanvas';
import {
  applyGraphicsPreset,
  formatKeyCode,
  KEYBIND_LABELS,
} from '../shared/settings';
import type {
  GameSettings,
  GraphicsQuality,
  KeybindAction,
  ViewDistanceMode,
} from '../shared/settings';
import { playLevelUpFanfare } from '../game/audio';
import {
  CompanionsDrawer,
  CraftingDrawer,
  HousingDrawer,
  ShrineBossDrawer,
  SkillTreePanel,
  StorySection,
  WorldMapOverview,
} from './drawers/RpgExpansionDrawers';

export type ActiveDrawer =
  | null
  | 'quests'
  | 'smith'
  | 'gear'
  | 'gacha'
  | 'chat'
  | 'shrine'
  | 'portal'
  | 'dungeons'
  | 'skills'
  | 'housing'
  | 'companions'
  | 'crafting'
  | 'settings'
  | 'admin';

interface MmoHudProps {
  selfPlayer: NetPlayer;
  players: NetPlayer[];
  mobs: NetMob[];
  shrines: NetShrineState[];
  selectedMob: NetMob | null;
  nearbyTarget: NearbyInteractable;
  activeShrineId: string | null;
  chat: ChatEntry[];
  cooldownEnds: Record<number, number>;
  dashCooldownEnd: number;
  comboState: { count: number; expiresAt: number } | null;
  zoneBanner: { name: string; at: number } | null;
  lastGachaResults: GachaPullEntry[] | null;
  lastSavedAt: number | null;
  adminFeedback: { ok: boolean; message: string; at: number } | null;
  latestMilestone: { level: number; summary: string; at: number } | null;
  muted: boolean;
  connected: boolean;
  activeDrawer: ActiveDrawer;
  showTouchControls: boolean;
  joystickRef: React.MutableRefObject<JoystickInput>;
  settings: GameSettings;
  capturingAction: KeybindAction | null;
  onSetCapturingAction: (action: KeybindAction | null) => void;
  onUpdateSettings: (updater: (prev: GameSettings) => GameSettings) => void;
  onResetSettings: () => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onSetDrawer: (drawer: ActiveDrawer) => void;
  onOpenInteractable: (target: Exclude<NearbyInteractable, null>) => void;
  onRequestSkill: (slot: 1 | 2 | 3 | 4) => void;
  onRequestDash: () => void;
  onTargetNearest: () => void;
  onEquipSkill: (slot: 1 | 2 | 3 | 4, skillId: string) => void;
  onUpgradeSkill: (skillId: string) => void;
  onUpgradeSkillNode: (nodeId: string) => void;
  onResetSkillTree: () => void;
  onUsePotion: (kind: 'hp' | 'mp') => void;
  onClaimQuest: (questId: string) => void;
  onClaimStory: () => void;
  onUpgradeWeapon: () => void;
  onBuyGear: (templateId: string) => void;
  onEquipGear: (uid: string) => void;
  onEnhanceGear: (uid: string) => void;
  onSellGear: (uid: string) => void;
  onPullGacha: (count: 1 | 10) => void;
  onClearGachaResults: () => void;
  onBuyPotion: (kind: 'hp' | 'mp') => void;
  onSummonBoss: (shrineId: string, bossId: string) => void;
  onTeleport: (destinationId: string) => void;
  onEnterDungeon: (dungeonId: string) => void;
  onExitDungeon: () => void;
  onBuyMount: (mountId: string) => void;
  onToggleMount: (mountId?: string) => void;
  onBuyPet: (petId: string) => void;
  onEquipPet: (petId: string | null) => void;
  onCraftRecipe: (recipeId: string) => void;
  onEnterHouse: () => void;
  onExitHouse: () => void;
  onUpgradeHouse: () => void;
  onUpgradeFacility: (facilityId: FacilityId) => void;
  onSaveNow: () => void;
  onAuthAdmin: (code: string) => void;
  onSendAdminCommand: (cmd: AdminCommand) => void;
  onClearAdminFeedback: () => void;
  onClearMilestone: () => void;
  onRespawn: () => void;
  onSendChat: (text: string) => void;
  onClearTarget: () => void;
}

interface MiniRadarProps {
  selfPlayer: NetPlayer;
  players: NetPlayer[];
  mobs: NetMob[];
  shrines: NetShrineState[];
  selectedMobId: string | null;
}

const MiniRadar: React.FC<MiniRadarProps> = React.memo(({
  selfPlayer,
  players,
  mobs,
  shrines,
  selectedMobId,
}) => {
  const size = 116;
  const pad = 6;
  const span = size - pad * 2;
  const r = span / 2;
  const cxMid = size / 2;
  const selfRealmId = selfPlayer.activeDungeonId ?? null;
  const inHouse = Boolean(selfPlayer.inHouse);
  const activeDungeon =
    !inHouse && selfRealmId ? DUNGEONS.find((d) => d.id === selfRealmId) ?? null : null;

  const toSvg = (wx: number, wz: number) =>
    inHouse
      ? {
          cx: cxMid + ((wx - HOUSING_ARENA_X) / HOUSING_ARENA_RADIUS) * r,
          cy: cxMid + ((wz - HOUSING_ARENA_Z) / HOUSING_ARENA_RADIUS) * r,
        }
      : activeDungeon
      ? {
          cx: cxMid + ((wx - activeDungeon.x) / activeDungeon.radius) * r,
          cy: cxMid + ((wz - activeDungeon.z) / activeDungeon.radius) * r,
        }
      : {
          cx: cxMid + (wx / PLAYABLE_RADIUS) * r,
          cy: cxMid + (wz / PLAYABLE_RADIUS) * r,
        };

  const selfPos = toSvg(selfPlayer.x, selfPlayer.z);
  const lookX = selfPos.cx + Math.sin(selfPlayer.rotY) * 8;
  const lookY = selfPos.cy + Math.cos(selfPlayer.rotY) * 8;
  const townR = Math.max(2.2, (20 / PLAYABLE_RADIUS) * r);
  const exitPos = inHouse
    ? toSvg(HOUSING_ARENA_X, HOUSING_ARENA_Z + 17)
    : activeDungeon
    ? toSvg(activeDungeon.x, activeDungeon.z + 18)
    : null;

  return (
    <div
      aria-label="Térkép radar"
      className="relative h-[92px] w-[92px] sm:h-[116px] sm:w-[116px] rounded-2xl bg-slate-950/92 border border-white/15 shadow-xl overflow-hidden"
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full">
        <defs>
          <clipPath id="radarClip">
            <circle cx={cxMid} cy={cxMid} r={r} />
          </clipPath>
        </defs>

        {/* Base */}
        <circle
          cx={cxMid}
          cy={cxMid}
          r={r}
          fill={
            inHouse
              ? 'rgba(30, 27, 15, 0.92)'
              : activeDungeon
              ? 'rgba(9, 13, 22, 0.94)'
              : 'rgba(15, 23, 42, 0.85)'
          }
        />

        {!activeDungeon && !inHouse && (
          <>
            {/* Subtle Biome Sector Tints */}
            <g clipPath="url(#radarClip)">
              <rect x={cxMid - 22} y={pad} width={44} height={r * 0.56} fill="rgba(100, 116, 139, 0.22)" />
              <rect x={cxMid + r * 0.5} y={pad} width={r * 0.5} height={span} fill="rgba(239, 68, 68, 0.14)" />
              <rect x={cxMid - 24} y={cxMid + 8} width={span * 0.72} height={r} fill="rgba(56, 189, 248, 0.12)" />
              <rect x={pad} y={cxMid - 12} width={r * 0.78} height={r + 12} fill="rgba(16, 185, 129, 0.11)" />
              <rect x={pad} y={pad} width={r * 0.65} height={r * 0.7} fill="rgba(249, 115, 22, 0.13)" />
            </g>

            {/* Cardinal paths */}
            <line
              x1={pad}
              y1={cxMid}
              x2={size - pad}
              y2={cxMid}
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth={1.2}
            />
            <line
              x1={cxMid}
              y1={pad}
              x2={cxMid}
              y2={size - pad}
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth={1.2}
            />
            {/* Town Sanctuary */}
            <circle
              cx={cxMid}
              cy={cxMid}
              r={townR}
              fill="rgba(56, 189, 248, 0.18)"
              stroke="rgba(56, 189, 248, 0.5)"
              strokeWidth={1}
            />

            {/* Boss Summoning Shrines (Diamonds) */}
            {BOSS_SHRINES.map((s) => {
              const p = toSvg(s.x, s.z);
              const state = shrines.find((st) => st.id === s.id);
              const hasBoss = Boolean(state?.activeMobId);
              return (
                <g key={s.id}>
                  {hasBoss && (
                    <circle
                      cx={p.cx}
                      cy={p.cy}
                      r={5.2}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth={1.1}
                    />
                  )}
                  <polygon
                    points={`${p.cx},${p.cy - 3.6} ${p.cx + 3.6},${p.cy} ${p.cx},${p.cy + 3.6} ${p.cx - 3.6},${p.cy}`}
                    fill={s.colorHex}
                    stroke="#0f172a"
                    strokeWidth={0.7}
                  />
                </g>
              );
            })}
          </>
        )}

        {/* Border */}
        <circle
          cx={cxMid}
          cy={cxMid}
          r={r}
          fill="none"
          stroke={
            inHouse
              ? '#FBBF24'
              : activeDungeon
              ? activeDungeon.accentHex
              : 'rgba(148, 163, 184, 0.3)'
          }
          strokeWidth={inHouse || activeDungeon ? 1.4 : 1.1}
        />

        {/* Exit Portal Marker */}
        {exitPos && (
          <circle
            cx={exitPos.cx}
            cy={exitPos.cy}
            r={4.2}
            fill="rgba(56, 189, 248, 0.35)"
            stroke={inHouse ? '#FBBF24' : '#38bdf8'}
            strokeWidth={1.2}
          />
        )}

        {/* Living Mobs in same realm */}
        {!inHouse &&
          mobs.map((m) => {
            if (m.dead || (m.dungeonId ?? null) !== selfRealmId) return null;
            const pos = toSvg(m.x, m.z);
            const isSelected = m.id === selectedMobId;
            const isBoss = Boolean(m.isBoss || isBossKind(m.kind));
            return (
              <g key={m.id}>
                {isSelected && (
                  <circle
                    cx={pos.cx}
                    cy={pos.cy}
                    r={isBoss ? 5.5 : 3.8}
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth={1}
                  />
                )}
                <circle
                  cx={pos.cx}
                  cy={pos.cy}
                  r={isBoss ? 3.2 : activeDungeon ? 2.1 : 1.55}
                  fill={isBoss ? '#f59e0b' : '#f43f5e'}
                />
              </g>
            );
          })}

        {/* Other Players in same realm */}
        {players.map((p) => {
          if (p.id === selfPlayer.id || p.dead) return null;
          if (inHouse ? !p.inHouse : p.inHouse || (p.activeDungeonId ?? null) !== selfRealmId)
            return null;
          const pos = toSvg(p.x, p.z);
          return (
            <circle
              key={p.id}
              cx={pos.cx}
              cy={pos.cy}
              r={2.2}
              fill="#34d399"
            />
          );
        })}

        {/* Self Player & Facing Indicator */}
        <line
          x1={selfPos.cx}
          y1={selfPos.cy}
          x2={lookX}
          y2={lookY}
          stroke="#38bdf8"
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <circle
          cx={selfPos.cx}
          cy={selfPos.cy}
          r={2.9}
          fill="#ffffff"
          stroke="#38bdf8"
          strokeWidth={1.3}
        />
      </svg>
      <span className="pointer-events-none absolute bottom-1 left-1.5 text-[9px] font-bold tracking-wider text-slate-400">
        {inHouse ? 'HÁZ' : activeDungeon ? 'DNG' : 'É'}
      </span>
    </div>
  );
});

export const MmoHud: React.FC<MmoHudProps> = ({
  selfPlayer,
  players,
  mobs,
  shrines,
  selectedMob,
  nearbyTarget,
  activeShrineId,
  chat,
  cooldownEnds,
  dashCooldownEnd,
  comboState,
  zoneBanner,
  lastGachaResults,
  lastSavedAt,
  adminFeedback,
  latestMilestone,
  muted,
  connected,
  activeDrawer,
  showTouchControls,
  joystickRef,
  settings,
  capturingAction,
  onSetCapturingAction,
  onUpdateSettings,
  onResetSettings,
  onToggleMute,
  onToggleTouchControls,
  onSetDrawer,
  onOpenInteractable,
  onRequestSkill,
  onRequestDash,
  onTargetNearest,
  onEquipSkill,
  onUpgradeSkill,
  onUpgradeSkillNode,
  onResetSkillTree,
  onUsePotion,
  onClaimQuest,
  onClaimStory,
  onUpgradeWeapon,
  onBuyGear,
  onEquipGear,
  onEnhanceGear,
  onSellGear,
  onPullGacha,
  onClearGachaResults,
  onBuyPotion,
  onSummonBoss,
  onTeleport,
  onEnterDungeon,
  onExitDungeon,
  onBuyMount,
  onToggleMount,
  onBuyPet,
  onEquipPet,
  onCraftRecipe,
  onEnterHouse,
  onExitHouse,
  onUpgradeHouse,
  onUpgradeFacility,
  onSaveNow,
  onAuthAdmin,
  onSendAdminCommand,
  onClearAdminFeedback,
  onClearMilestone,
  onRespawn,
  onSendChat,
  onClearTarget,
}) => {
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [chatText, setChatText] = useState('');
  const [selectedSkillSlot, setSelectedSkillSlot] = useState<1 | 2 | 3 | 4>(1);
  const [skillsTab, setSkillsTab] = useState<'active' | 'tree'>('active');
  const [gearTab, setGearTab] = useState<'inventory' | 'shop'>('inventory');
  const [gearSlotFilter, setGearSlotFilter] = useState<'all' | EquipSlot>('all');
  const [settingsTab, setSettingsTab] = useState<'graphics' | 'audio' | 'keybinds'>('graphics');
  const [adminCodeInput, setAdminCodeInput] = useState('');
  const [adminLevelInput, setAdminLevelInput] = useState('50');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (activeDrawer !== 'settings' && capturingAction) {
      onSetCapturingAction(null);
    }
  }, [activeDrawer, capturingAction, onSetCapturingAction]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (capturingAction) {
        e.preventDefault();
        e.stopPropagation();
        if (e.code === 'Escape') {
          onSetCapturingAction(null);
          return;
        }
        onUpdateSettings((prev) => {
          const nextBindings = { ...prev.keybinds.bindings };
          const oldKey = nextBindings[capturingAction];
          for (const [act, code] of Object.entries(nextBindings) as [KeybindAction, string][]) {
            if (act !== capturingAction && code === e.code) {
              nextBindings[act] = oldKey;
            }
          }
          nextBindings[capturingAction] = e.code;
          return {
            ...prev,
            keybinds: {
              ...prev.keybinds,
              bindings: nextBindings,
            },
          };
        });
        onSetCapturingAction(null);
        return;
      }

      if (e.repeat) return;

      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
      ) {
        return;
      }

      const b = settings.keybinds.bindings;
      if (e.code === b.hpPotion) {
        onUsePotion('hp');
      } else if (e.code === b.mpPotion) {
        onUsePotion('mp');
      } else if (e.code === b.targetNearest) {
        e.preventDefault();
        onTargetNearest();
      } else if (e.code === b.toggleMount) {
        e.preventDefault();
        onToggleMount();
      } else if (e.code === b.toggleGear) {
        onSetDrawer(activeDrawer === 'gear' ? null : 'gear');
      } else if (e.code === b.toggleGacha) {
        onSetDrawer(activeDrawer === 'gacha' ? null : 'gacha');
      } else if (e.code === b.toggleSkills) {
        onSetDrawer(activeDrawer === 'skills' ? null : 'skills');
      } else if (e.code === b.toggleQuests) {
        onSetDrawer(activeDrawer === 'quests' ? null : 'quests');
      } else if (e.code === 'Escape') {
        onSetDrawer(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    capturingAction,
    settings.keybinds.bindings,
    activeDrawer,
    onSetCapturingAction,
    onUpdateSettings,
    onUsePotion,
    onTargetNearest,
    onToggleMount,
    onSetDrawer,
  ]);

  const cls = HERO_CLASSES[selfPlayer.heroClass];
  const weapon = WEAPON_TIERS.find((w) => w.tier === selfPlayer.weaponTier) ?? WEAPON_TIERS[0];
  const nextWeapon = WEAPON_TIERS.find((w) => w.tier === selfPlayer.weaponTier + 1);
  const gearTotals = computeEquippedGearTotals(selfPlayer.gearInventory, selfPlayer.equippedGear);
  const treeBonuses = computeSkillTreeBonuses(selfPlayer.skillTreeRanks);
  const petDef = selfPlayer.activePetId ? PET_BY_ID[selfPlayer.activePetId] : undefined;
  const activeMountDef = selfPlayer.activeMountId ? MOUNT_BY_ID[selfPlayer.activeMountId] : undefined;
  const smithyLv = selfPlayer.housing?.facilities?.smithy || 0;
  const totalHeroAtk =
    Math.round(
      (cls.baseAtk +
        (selfPlayer.level - 1) * 5 +
        weapon.bonusAtk +
        gearTotals.atkBonus +
        (petDef?.passiveBonus?.atkFlat || 0)) *
        (1 + treeBonuses.atkPct + smithyLv * 0.04)
    ) + (selfPlayer.adminPower ? 5000 : 0);
  const totalDefPct = Math.min(
    0.85,
    gearTotals.defPct +
      treeBonuses.defPct +
      (gearTotals.activeAbilities.includes('titan_bulwark') ? 0.1 : 0)
  );
  const totalCritPct =
    cls.critBonus +
    gearTotals.critPct +
    treeBonuses.critPct +
    (petDef?.passiveBonus?.critPct || 0);
  const zoneName = zoneNameAt(
    selfPlayer.x,
    selfPlayer.z,
    selfPlayer.activeDungeonId,
    selfPlayer.inHouse
  );
  const inDungeon = Boolean(selfPlayer.activeDungeonId);
  const inHouse = Boolean(selfPlayer.inHouse);
  const inTown = !inDungeon && !inHouse && Math.hypot(selfPlayer.x, selfPlayer.z) <= 20;
  const shieldSecLeft = Math.max(0, Math.ceil(((selfPlayer.shieldUntil || 0) - now) / 1000));
  const dashRemMs = Math.max(0, dashCooldownEnd - now);
  const dashOnCd = dashRemMs > 0;
  const comboRemMs = comboState ? Math.max(0, comboState.expiresAt - now) : 0;
  const comboPct = comboState ? Math.min(100, (comboRemMs / 4500) * 100) : 0;
  const nextMilestone = getNextMilestoneLevel(selfPlayer.level);
  const nextMilestoneReward = nextMilestone ? getMilestoneRewardForLevel(nextMilestone) : null;

  const equippedSkillItems = selfPlayer.equippedSkills.map((skillId, idx) => {
    const slot = (idx + 1) as 1 | 2 | 3 | 4;
    const def = SKILL_BY_ID[skillId] ?? SKILL_LIBRARY[0];
    const level = selfPlayer.skillLevels[def.id] ?? 1;
    const scaled = getScaledSkillStats(def, level);
    return { slot, def, level, scaled };
  });

  const hpPct = Math.max(0, Math.min(100, (selfPlayer.hp / Math.max(1, selfPlayer.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (selfPlayer.mp / Math.max(1, selfPlayer.maxMp)) * 100));
  const isMaxLevel = selfPlayer.level >= MAX_PLAYER_LEVEL;
  const xpPct = isMaxLevel
    ? 100
    : Math.max(0, Math.min(100, (selfPlayer.xp / Math.max(1, selfPlayer.xpToNext)) * 100));

  const claimableQuests = QUESTS.filter(
    (q) =>
      !selfPlayer.claimedQuests.includes(q.id) &&
      (selfPlayer.kills[q.targetKind] || 0) >= q.targetCount
  ).length;
  const activeStoryChapter = STORY_CHAPTERS[selfPlayer.storyChapterIndex ?? 0];
  const storyReady = (() => {
    if (!activeStoryChapter) return false;
    const sp = selfPlayer.storyProgress;
    if (!sp) return false;
    if (activeStoryChapter.kind === 'kill_any') return sp.kills >= activeStoryChapter.targetCount;
    if (activeStoryChapter.kind === 'gather') return sp.gathers >= activeStoryChapter.targetCount;
    if (activeStoryChapter.kind === 'craft') return sp.crafts >= activeStoryChapter.targetCount;
    if (activeStoryChapter.kind === 'upgrade_house')
      return sp.houseUpgrades >= activeStoryChapter.targetCount;
    if (activeStoryChapter.kind === 'summon_boss')
      return sp.summonedBossKills >= activeStoryChapter.targetCount;
    if (activeStoryChapter.kind === 'clear_dungeon')
      return sp.dungeonClears >= activeStoryChapter.targetCount;
    if (activeStoryChapter.kind === 'level') return selfPlayer.level >= activeStoryChapter.targetCount;
    return false;
  })();
  const totalQuestBadges = claimableQuests + (storyReady ? 1 : 0);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText);
    setChatText('');
  };

  const currentShrineDef =
    BOSS_SHRINES.find((s) => s.id === activeShrineId) ?? BOSS_SHRINES[0];
  const currentShrineState = shrines.find((s) => s.id === currentShrineDef.id);

  const renderNearbyLabel = () => {
    if (!nearbyTarget) return null;
    if (nearbyTarget.kind === 'elder') return 'Aldric Főstrázsa — Történet & Küldetések';
    if (nearbyTarget.kind === 'smith') return 'Torin Kovács — Felszerelésbolt';
    if (nearbyTarget.kind === 'portal') return 'Ősi Világkapu — Térkép & Gyorsutazás';
    if (nearbyTarget.kind === 'dungeon_gate') return 'Ősi Kazamata Kapu — 10 Dungeon';
    if (nearbyTarget.kind === 'dungeon_exit') return 'Kilépő Portál — Vissza a Menedékbe';
    if (nearbyTarget.kind === 'house_gate') return 'Saját Birtok Kapu — Belépés a Házadba';
    if (nearbyTarget.kind === 'house_exit') return 'Birtok Kapu — Kilépés a Menedékbe';
    if (nearbyTarget.kind === 'resource') return `${nearbyTarget.name} — Nyersanyag gyűjtése`;
    const sh = BOSS_SHRINES.find((s) => s.id === nearbyTarget.shrineId);
    return `${sh?.name ?? 'Idéző Oltár'} — 27 Boss idézés`;
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none">
      {/* Top-Left Compact Hero Status */}
      <div className="pointer-events-auto absolute left-3 top-3 sm:left-4 sm:top-4 w-[215px] sm:w-[274px] rounded-2xl bg-slate-950/90 border border-white/10 p-2.5 sm:p-3 text-white shadow-xl">
        <div className="flex items-center justify-between gap-1.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-xs sm:text-sm truncate">{selfPlayer.name}</span>
              <span
                className={`font-mono text-[10px] sm:text-[11px] font-semibold tabular-nums ${
                  isMaxLevel ? 'text-amber-300' : 'text-sky-400'
                }`}
              >
                Lv.{selfPlayer.level}/{MAX_PLAYER_LEVEL}
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">
              {cls.name} · {zoneName}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleTouchControls}
              title={showTouchControls ? 'Asztali gombok mód' : 'Érintőképernyős irányítás'}
              aria-label={showTouchControls ? 'Asztali vezérlés mód' : 'Érintő vezérlés mód'}
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                showTouchControls
                  ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Gamepad2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Hang bekapcsolása' : 'Hang némítása'}
              title={muted ? 'Hang bekapcsolása' : 'Hang némítása'}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-slate-300 hover:bg-white/10"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'settings' ? null : 'settings')}
              aria-label="Beállítások"
              title="Beállítások (Grafika, Hang, Billentyűzet)"
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                activeDrawer === 'settings'
                  ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'admin' ? null : 'admin')}
              aria-label="Admin panel"
              title="Admin rész"
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                activeDrawer === 'admin' || selfPlayer.isAdmin
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {selfPlayer.isAdmin ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        <div className="mt-2 space-y-1.5">
          <div>
            <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-300">
              <span>ÉP</span>
              <span>
                {Math.round(selfPlayer.hp)} / {selfPlayer.maxHp}
              </span>
            </div>
            <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-emerald-500 transition-[width] duration-150"
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-300">
              <span>MP</span>
              <span>
                {Math.round(selfPlayer.mp)} / {selfPlayer.maxMp}
              </span>
            </div>
            <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-sky-400 transition-[width] duration-150"
                style={{ width: `${mpPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-0.5 text-[10px] sm:text-[11px] font-mono tabular-nums text-slate-300">
            <span className="flex items-center gap-1 text-amber-300" title="Arany">
              <Coins className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              {selfPlayer.gold}
            </span>
            <span className="flex items-center gap-1 text-fuchsia-300" title="Éterkristály (Gacha)">
              <Gem className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              {selfPlayer.gachaTickets}
            </span>
            <span className="text-slate-400">
              {isMaxLevel ? 'MAX SZINT' : `XP ${selfPlayer.xp}/${selfPlayer.xpToNext}`}
            </span>
            <span className="flex items-center gap-1 text-slate-400" title="Online játékosok">
              <Users className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              {players.length}
            </span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-amber-400 transition-[width] duration-200"
              style={{ width: `${xpPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
            <span>Támadás: {totalHeroAtk}</span>
            <span>Véd: {Math.round(totalDefPct * 100)}%</span>
            <span>Krit: +{Math.round(totalCritPct * 100)}%</span>
          </div>
          <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-400">
            <span>
              {inHouse
                ? 'Birtok (Biztonságos)'
                : inDungeon
                ? 'Dungeon'
                : `X:${Math.round(selfPlayer.x)} Z:${Math.round(selfPlayer.z)}`}
            </span>
            <span>
              Zónák: {(selfPlayer.discoveredZones || []).length}/{WORLD_ZONES.length}
            </span>
          </div>
          {(activeMountDef || petDef) && (
            <p className="text-[10px] font-mono text-emerald-300 truncate">
              {activeMountDef && selfPlayer.mounted ? `Hátas: ${activeMountDef.name}` : ''}
              {activeMountDef && selfPlayer.mounted && petDef ? ' · ' : ''}
              {petDef ? `Pet: ${petDef.name}` : ''}
            </p>
          )}
          {nextMilestone && (
            <p className="flex items-center justify-between text-[10px] font-mono text-amber-300/90">
              <span className="flex items-center gap-1">
                <Award className="h-3 w-3" />
                <span>Következő 5-ös jutalom:</span>
              </span>
              <span className="font-bold">Lv.{nextMilestone}</span>
            </p>
          )}
        </div>

        {(selfPlayer.godMode || selfPlayer.adminPower) && (
          <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-mono font-bold">
            {selfPlayer.godMode && (
              <span className="rounded bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 text-emerald-300">
                ISTEN MÓD
              </span>
            )}
            {selfPlayer.adminPower && (
              <span className="rounded bg-rose-500/20 border border-rose-400/40 px-1.5 py-0.5 text-rose-300">
                +5000 ATK
              </span>
            )}
          </div>
        )}

        <div className="mt-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSaveNow}
            title="Hős azonnali mentése"
            className="flex-1 flex min-h-[30px] items-center justify-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
          >
            <Save className="h-3 w-3" />
            <span>
              {lastSavedAt ? 'Mentés ✓' : 'Mentés'}
            </span>
          </button>
          {selfPlayer.ownedMounts.length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMount();
              }}
              title={`Hátas fel/leszállás (${formatKeyCode(settings.keybinds.bindings.toggleMount)})`}
              className={`flex min-h-[30px] items-center justify-center gap-1 rounded-lg border px-2 text-[10px] font-bold ${
                selfPlayer.mounted
                  ? 'border-amber-400 bg-amber-400 text-slate-950'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <PawPrint className="h-3 w-3" />
              <span>{selfPlayer.mounted ? 'Leszáll' : 'Hátas'}</span>
            </button>
          )}
        </div>

        {inDungeon && (
          <button
            type="button"
            onClick={onExitDungeon}
            className="mt-2 flex w-full min-h-[34px] items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/30"
          >
            <DoorOpen className="h-3.5 w-3.5" />
            <span>Kilépés a Menedékbe</span>
          </button>
        )}

        {inHouse && (
          <button
            type="button"
            onClick={onExitHouse}
            className="mt-2 flex w-full min-h-[34px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
          >
            <DoorOpen className="h-3.5 w-3.5" />
            <span>Kilépés a Birtokról</span>
          </button>
        )}

        {shieldSecLeft > 0 && (
          <p className="mt-1.5 text-[10px] font-semibold font-mono tabular-nums text-amber-300">
            Éterpajzs aktív · {shieldSecLeft} mp (-40% sebződés, +25% támadás)
          </p>
        )}

        {!connected && (
          <p className="mt-1.5 text-[10px] font-medium text-amber-300">
            Újracsatlakozás a szerverhez...
          </p>
        )}
      </div>

      {/* 5-Level Milestone Reward Toast */}
      {latestMilestone && (
        <div className="pointer-events-auto fixed left-1/2 top-24 sm:top-20 -translate-x-1/2 z-20 w-[90vw] max-w-md rounded-2xl border border-amber-400/60 bg-slate-950/95 px-4 py-3 text-white shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <Award className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  Lv.{latestMilestone.level} Mérföldkő Jutalom!
                </p>
                <p className="mt-0.5 text-xs text-slate-200">{latestMilestone.summary}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearMilestone}
              aria-label="Értesítés bezárása"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-slate-300 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top-Right Compact Minimap Radar + Mobile Utility Stack */}
      <div className="pointer-events-auto absolute right-3 top-3 sm:right-4 sm:top-4 flex flex-col items-end gap-1.5">
        <MiniRadar
          selfPlayer={selfPlayer}
          players={players}
          mobs={mobs}
          shrines={shrines}
          selectedMobId={selectedMob?.id ?? null}
        />

        {showTouchControls && (
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'gear' ? null : 'gear')}
              aria-label="Felszerelés és bolt"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'gear'
                  ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                  : 'border-white/15 bg-slate-950/90 text-sky-300'
              }`}
            >
              <Shield className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'gacha' ? null : 'gacha')}
              aria-label="Éter-Gacha idézés"
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'gacha'
                  ? 'border-fuchsia-400 bg-fuchsia-500/25 text-fuchsia-200'
                  : 'border-white/15 bg-slate-950/90 text-fuchsia-300'
              }`}
            >
              <Gem className="h-4 w-4" />
              {selfPlayer.gachaTickets > 0 && (
                <span className="absolute -left-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-md bg-fuchsia-400 px-1 font-mono text-[10px] font-bold text-slate-950">
                  {selfPlayer.gachaTickets}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'skills' ? null : 'skills')}
              aria-label="Képességek és fejlesztés"
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'skills'
                  ? 'border-violet-400 bg-violet-500/25 text-violet-200'
                  : 'border-white/15 bg-slate-950/90 text-violet-300'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              {selfPlayer.skillPoints > 0 && (
                <span className="absolute -left-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-md bg-violet-400 px-1 font-mono text-[10px] font-bold text-slate-950">
                  {selfPlayer.skillPoints}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'housing' ? null : 'housing')}
              aria-label="Saját Ház és Birtok"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'housing'
                  ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                  : 'border-white/15 bg-slate-950/90 text-amber-300'
              }`}
            >
              <Home className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'companions' ? null : 'companions')}
              aria-label="Hátasok és Harci Petek"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'companions'
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                  : 'border-white/15 bg-slate-950/90 text-emerald-300'
              }`}
            >
              <PawPrint className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'crafting' ? null : 'crafting')}
              aria-label="Kovácsolás és Crafting"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'crafting'
                  ? 'border-orange-400 bg-orange-500/25 text-orange-200'
                  : 'border-white/15 bg-slate-950/90 text-orange-300'
              }`}
            >
              <Anvil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'dungeons' ? null : 'dungeons')}
              aria-label="Dungeonek"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'dungeons'
                  ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                  : 'border-white/15 bg-slate-950/90 text-rose-300'
              }`}
            >
              <Castle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'portal' ? null : 'portal')}
              aria-label="Világkapu és Oltárok"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'portal'
                  ? 'border-orange-400 bg-orange-500/25 text-orange-200'
                  : 'border-white/15 bg-slate-950/90 text-orange-300'
              }`}
            >
              <Flame className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'quests' ? null : 'quests')}
              aria-label="Küldetések és Fő Történet"
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'quests'
                  ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                  : 'border-white/15 bg-slate-950/90 text-slate-200'
              }`}
            >
              <ScrollText className="h-4 w-4" />
              {totalQuestBadges > 0 && (
                <span className="absolute -left-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-md bg-amber-400 px-1 font-mono text-[10px] font-bold text-slate-950">
                  {totalQuestBadges}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'chat' ? null : 'chat')}
              aria-label="Világcsevegés"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'chat'
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                  : 'border-white/15 bg-slate-950/90 text-slate-200'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'settings' ? null : 'settings')}
              aria-label="Beállítások"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'settings'
                  ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                  : 'border-white/15 bg-slate-950/90 text-slate-200'
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSetDrawer(activeDrawer === 'admin' ? null : 'admin')}
              aria-label="Admin rész"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                activeDrawer === 'admin' || selfPlayer.isAdmin
                  ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                  : 'border-white/15 bg-slate-950/90 text-amber-300'
              }`}
            >
              {selfPlayer.isAdmin ? (
                <ShieldCheck className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setHudCollapsed((c) => !c)}
              aria-label={hudCollapsed ? 'Irányítás megjelenítése' : 'Irányítás elrejtése'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-950/90 text-slate-200 shadow-lg"
            >
              {hudCollapsed ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Zone Discovery / Transition Banner */}
      {zoneBanner && !latestMilestone && (
        <div className="pointer-events-none fixed left-1/2 top-24 sm:top-20 -translate-x-1/2 z-20 rounded-xl border border-amber-400/40 bg-slate-950/88 px-5 py-2 text-center shadow-2xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300/90">
            Területváltás
          </p>
          <p className="text-sm sm:text-base font-extrabold tracking-tight text-white">
            {zoneBanner.name}
          </p>
        </div>
      )}

      {/* Selected Target Bar */}
      {selectedMob && !selectedMob.dead && (
        <div className="pointer-events-auto absolute left-1/2 top-[134px] md:top-4 -translate-x-1/2 w-[215px] sm:w-[258px] rounded-2xl bg-slate-950/90 border border-rose-500/45 px-3 py-2 text-white shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-rose-200 truncate">
                {selectedMob.name}
              </p>
              <p className="text-[10px] font-mono tabular-nums text-slate-400">
                {selectedMob.level}. szint · {Math.round(selectedMob.hp)} / {selectedMob.maxHp} ÉP
              </p>
            </div>
            <button
              type="button"
              onClick={onClearTarget}
              aria-label="Célpont megszüntetése"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-slate-300 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-rose-500 transition-[width] duration-150"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(100, (selectedMob.hp / Math.max(1, selectedMob.maxHp)) * 100)
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Active Combat Combo Counter */}
      {comboState && comboState.count >= 2 && comboRemMs > 0 && (
        <div
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-10 w-[144px] rounded-xl border border-sky-400/45 bg-slate-950/88 px-3 py-1.5 text-center shadow-lg ${
            selectedMob && !selectedMob.dead
              ? 'top-[200px] md:top-[82px]'
              : 'top-[134px] md:top-4'
          }`}
        >
          <p className="font-mono text-xs font-extrabold tracking-tight text-sky-300 tabular-nums">
            {comboState.count}× KOMBÓ
          </p>
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-sky-400 transition-[width] duration-150"
              style={{ width: `${comboPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Nearby Interactable Prompt (NPCs, Boss Shrines, Portal, Dungeon Gate/Exit) */}
      {nearbyTarget && !activeDrawer && !selfPlayer.dead && (
        <button
          type="button"
          onClick={() => onOpenInteractable(nearbyTarget)}
          className={`pointer-events-auto fixed left-1/2 -translate-x-1/2 flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold shadow-2xl transition-transform active:scale-95 whitespace-nowrap ${
            showTouchControls ? 'bottom-[152px]' : 'bottom-24'
          } ${
            nearbyTarget.kind === 'shrine'
              ? 'border-orange-400/70 bg-slate-950/95 text-orange-200'
              : nearbyTarget.kind === 'dungeon_gate'
              ? 'border-rose-400/70 bg-slate-950/95 text-rose-200'
              : nearbyTarget.kind === 'house_gate' || nearbyTarget.kind === 'house_exit'
              ? 'border-amber-400/70 bg-slate-950/95 text-amber-200'
              : nearbyTarget.kind === 'resource'
              ? 'border-emerald-400/70 bg-slate-950/95 text-emerald-200'
              : nearbyTarget.kind === 'elder'
              ? 'border-amber-400/60 bg-slate-950/95 text-amber-200'
              : 'border-sky-400/60 bg-slate-950/95 text-sky-200'
          }`}
        >
          {nearbyTarget.kind === 'shrine' ? (
            <Flame className="h-4 w-4 text-orange-400" />
          ) : nearbyTarget.kind === 'dungeon_gate' ? (
            <Castle className="h-4 w-4 text-rose-400" />
          ) : nearbyTarget.kind === 'dungeon_exit' || nearbyTarget.kind === 'house_exit' ? (
            <DoorOpen className="h-4 w-4 text-sky-300" />
          ) : nearbyTarget.kind === 'house_gate' ? (
            <Home className="h-4 w-4 text-amber-300" />
          ) : nearbyTarget.kind === 'resource' ? (
            <Trees className="h-4 w-4 text-emerald-400" />
          ) : nearbyTarget.kind === 'portal' ? (
            <Compass className="h-4 w-4 text-sky-300" />
          ) : nearbyTarget.kind === 'elder' ? (
            <ScrollText className="h-4 w-4 text-amber-300" />
          ) : (
            <Hammer className="h-4 w-4 text-sky-300" />
          )}
          <span>{renderNearbyLabel()}</span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px]">
            Kattints
          </span>
        </button>
      )}

      {/* MOBILE / TOUCH HUD CONTROLS */}
      {showTouchControls && !hudCollapsed && !selfPlayer.dead && (
        <>
          <div className="pointer-events-auto fixed bottom-4 left-3 sm:left-5 pb-safe">
            <TouchJoystick joystickRef={joystickRef} />
          </div>

          <div className="pointer-events-auto fixed bottom-4 right-3 sm:right-5 pb-safe flex flex-col items-end gap-2 touch-none">
            <div className="flex items-center gap-1.5">
              {selfPlayer.ownedMounts.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMount();
                  }}
                  aria-label={selfPlayer.mounted ? 'Leszállás a hátasról' : 'Felszállás hátasra'}
                  className={`flex h-11 min-w-[48px] items-center justify-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold active:scale-95 ${
                    selfPlayer.mounted
                      ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-lg'
                      : 'border-emerald-400/40 bg-slate-950/90 text-emerald-200'
                  }`}
                >
                  <PawPrint className="h-3.5 w-3.5" />
                  <span>{selfPlayer.mounted ? 'Leszáll' : 'Hátas'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={dashOnCd}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRequestDash();
                }}
                aria-label="Éter-roham"
                className={`relative flex h-11 min-w-[46px] items-center justify-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold active:scale-95 ${
                  dashOnCd
                    ? 'border-white/10 bg-slate-950/80 text-slate-500'
                    : 'border-sky-400/45 bg-sky-950/85 text-sky-200'
                }`}
              >
                <Wind className="h-3.5 w-3.5" />
                <span>{dashOnCd ? `${(dashRemMs / 1000).toFixed(1)}s` : 'Roham'}</span>
              </button>
              <button
                type="button"
                onClick={onTargetNearest}
                aria-label="Legközelebbi ellenség kijelölése"
                className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-xl border border-amber-400/40 bg-slate-950/90 px-2.5 text-[11px] font-bold text-amber-200 active:scale-95"
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>Cél</span>
              </button>
              <button
                type="button"
                disabled={selfPlayer.hpPotions <= 0}
                onClick={() => onUsePotion('hp')}
                aria-label="Gyógyital"
                className="flex h-11 min-w-[46px] flex-col items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-950/85 px-2 text-emerald-200 active:scale-95 disabled:opacity-40"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span className="font-mono text-[10px] font-bold tabular-nums">
                  {selfPlayer.hpPotions}
                </span>
              </button>
              <button
                type="button"
                disabled={selfPlayer.mpPotions <= 0}
                onClick={() => onUsePotion('mp')}
                aria-label="Mana ital"
                className="flex h-11 min-w-[46px] flex-col items-center justify-center rounded-xl border border-sky-400/35 bg-sky-950/85 px-2 text-sky-200 active:scale-95 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="font-mono text-[10px] font-bold tabular-nums">
                  {selfPlayer.mpPotions}
                </span>
              </button>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex items-center gap-1.5">
                {equippedSkillItems.slice(1).map(({ slot, def, level, scaled }) => {
                  const readyAt = cooldownEnds[slot] || 0;
                  const remMs = Math.max(0, readyAt - now);
                  const onCd = remMs > 0;
                  const lowMp = selfPlayer.mp < scaled.manaCost;
                  return (
                    <button
                      key={`${slot}-${def.id}`}
                      type="button"
                      disabled={onCd || lowMp}
                      onClick={() => onRequestSkill(slot)}
                      aria-label={def.name}
                      className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-2xl border px-1 transition-transform active:scale-90 ${
                        onCd || lowMp
                          ? 'border-white/10 bg-slate-950/80 text-slate-500'
                          : 'border-sky-400/45 bg-slate-900/95 text-white shadow-lg'
                      }`}
                    >
                      <span className="font-mono text-[9px] text-sky-400">
                        {slot}{level > 1 ? `·${level}` : ''}
                      </span>
                      <span className="text-[9px] font-bold leading-tight text-center line-clamp-2">
                        {def.name.split(' ')[0]}
                      </span>
                      {onCd && (
                        <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/80 font-mono text-[11px] font-bold tabular-nums text-amber-300">
                          {(remMs / 1000).toFixed(1)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {(() => {
                const primary = equippedSkillItems[0];
                const readyAt = cooldownEnds[primary.slot] || 0;
                const remMs = Math.max(0, readyAt - now);
                const onCd = remMs > 0;
                const lowMp = selfPlayer.mp < primary.scaled.manaCost;
                return (
                  <button
                    type="button"
                    disabled={onCd || lowMp}
                    onClick={() => onRequestSkill(primary.slot)}
                    aria-label={primary.def.name}
                    className={`relative flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 shadow-2xl transition-transform active:scale-90 ${
                      onCd || lowMp
                        ? 'border-white/15 bg-slate-900 text-slate-500'
                        : 'border-sky-300/80 bg-sky-600/90 text-white'
                    }`}
                  >
                    <Sword className="h-5 w-5" />
                    <span className="mt-0.5 text-[10px] font-bold truncate max-w-[54px]">
                      {primary.def.name.split(' ')[0]}
                    </span>
                    {onCd && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/75 font-mono text-xs font-bold tabular-nums text-amber-300">
                        {(remMs / 1000).toFixed(1)}
                      </span>
                    )}
                  </button>
                );
              })()}
            </div>
          </div>
        </>
      )}

      {/* DESKTOP UNIFIED COLLAPSIBLE BOTTOM DOCK (LoL-style + 100% Mouse Clickable) */}
      {!showTouchControls && (
        <div className="pointer-events-auto fixed bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center max-w-[97vw]">
          <button
            type="button"
            onClick={() => setHudCollapsed((c) => !c)}
            className="mb-1.5 inline-flex items-center gap-1.5 rounded-t-xl rounded-b-lg bg-slate-950/90 border border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-900 whitespace-nowrap"
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>HUD megjelenítése</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>HUD elrejtése</span>
              </>
            )}
          </button>

          {!hudCollapsed && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-2xl bg-slate-950/92 border border-white/15 p-2 shadow-2xl">
              {equippedSkillItems.map(({ slot, def, level, scaled }) => {
                const readyAt = cooldownEnds[slot] || 0;
                const remMs = Math.max(0, readyAt - now);
                const onCd = remMs > 0;
                const lowMp = selfPlayer.mp < scaled.manaCost;
                const keyMap = [
                  settings.keybinds.bindings.skill1,
                  settings.keybinds.bindings.skill2,
                  settings.keybinds.bindings.skill3,
                  settings.keybinds.bindings.skill4,
                ];
                const keyLabel = formatKeyCode(keyMap[slot - 1]);
                return (
                  <button
                    key={`${slot}-${def.id}`}
                    type="button"
                    disabled={onCd || lowMp || selfPlayer.dead}
                    onClick={() => onRequestSkill(slot)}
                    title={`${keyLabel} — ${def.name} (Lv.${level} · ${scaled.manaCost} MP · ${scaled.cooldownSec} mp) — ${def.description}`}
                    className={`relative flex h-12 min-w-[64px] sm:min-w-[78px] flex-col items-center justify-center rounded-xl border px-2 transition-transform active:scale-[0.96] ${
                      onCd || lowMp
                        ? 'border-white/10 bg-slate-900 text-slate-500'
                        : 'border-sky-400/40 bg-slate-800 text-white hover:bg-slate-700'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-bold text-sky-400 tabular-nums">
                      {keyLabel}
                      {level > 1 ? ` · Lv.${level}` : ''}
                    </span>
                    <span className="text-[11px] font-semibold leading-tight truncate max-w-[76px]">
                      {def.name}
                    </span>
                    {onCd && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/75 font-mono text-xs font-bold tabular-nums text-amber-300">
                        {(remMs / 1000).toFixed(1)}s
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={dashOnCd || selfPlayer.dead}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRequestDash();
                }}
                title="Éter-roham — gyors kitörés a mozgás irányába (Shift)"
                className={`relative flex h-12 min-w-[52px] flex-col items-center justify-center rounded-xl border px-2 transition-colors ${
                  dashOnCd
                    ? 'border-white/10 bg-slate-900 text-slate-500'
                    : 'border-sky-400/40 bg-sky-950/50 text-sky-200 hover:bg-sky-900/60'
                }`}
              >
                <Wind className="h-3.5 w-3.5" />
                <span className="font-mono text-[10px] font-semibold">
                  {dashOnCd ? `${(dashRemMs / 1000).toFixed(1)}s` : 'Shift'}
                </span>
              </button>

              <button
                type="button"
                onClick={onTargetNearest}
                title={`Legközelebbi ellenség kijelölése (${formatKeyCode(
                  settings.keybinds.bindings.targetNearest
                )})`}
                className="flex h-12 min-w-[46px] flex-col items-center justify-center rounded-xl border border-amber-400/30 bg-amber-950/40 px-2 text-amber-200 hover:bg-amber-900/50"
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span className="text-[10px] font-semibold">
                  {formatKeyCode(settings.keybinds.bindings.targetNearest)}
                </span>
              </button>

              <div className="hidden sm:block h-8 w-px bg-white/10 mx-0.5" />

              <button
                type="button"
                disabled={selfPlayer.hpPotions <= 0 || selfPlayer.dead}
                onClick={() => onUsePotion('hp')}
                title={`Gyógyital használata (${formatKeyCode(
                  settings.keybinds.bindings.hpPotion
                )})`}
                className="flex h-12 min-w-[48px] flex-col items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-950/50 px-2 text-emerald-200 hover:bg-emerald-900/60 disabled:opacity-40"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span className="font-mono text-[10px] font-semibold tabular-nums">
                  {formatKeyCode(settings.keybinds.bindings.hpPotion)}·{selfPlayer.hpPotions}
                </span>
              </button>

              <button
                type="button"
                disabled={selfPlayer.mpPotions <= 0 || selfPlayer.dead}
                onClick={() => onUsePotion('mp')}
                title={`Mana ital használata (${formatKeyCode(
                  settings.keybinds.bindings.mpPotion
                )})`}
                className="flex h-12 min-w-[48px] flex-col items-center justify-center rounded-xl border border-sky-400/30 bg-sky-950/50 px-2 text-sky-200 hover:bg-sky-900/60 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="font-mono text-[10px] font-semibold tabular-nums">
                  {formatKeyCode(settings.keybinds.bindings.mpPotion)}·{selfPlayer.mpPotions}
                </span>
              </button>

              {selfPlayer.ownedMounts.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMount();
                  }}
                  title={`Hátas fel/leszállás (${formatKeyCode(settings.keybinds.bindings.toggleMount)})`}
                  className={`flex h-12 min-w-[54px] flex-col items-center justify-center rounded-xl border px-2 font-semibold transition-colors ${
                    selfPlayer.mounted
                      ? 'border-amber-300 bg-amber-400 text-slate-950 hover:bg-amber-300'
                      : 'border-emerald-400/35 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/60'
                  }`}
                >
                  <PawPrint className="h-3.5 w-3.5" />
                  <span className="font-mono text-[10px] font-bold">
                    {selfPlayer.mounted ? 'Leszáll' : 'Hátas'} [{formatKeyCode(settings.keybinds.bindings.toggleMount)}]
                  </span>
                </button>
              )}

              <div className="hidden sm:block h-8 w-px bg-white/10 mx-0.5" />

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'gear' ? null : 'gear')}
                title="Felszerelésbolt, felszerelés és kovácsolás"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'gear'
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-slate-900 text-sky-300 hover:bg-slate-800'
                }`}
              >
                <Shield className="h-4 w-4" />
                <span className="hidden lg:inline">Felszerelés</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'gacha' ? null : 'gacha')}
                title="Éter-Gacha felszerelés idézés"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'gacha'
                    ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200'
                    : 'border-white/10 bg-slate-900 text-fuchsia-300 hover:bg-slate-800'
                }`}
              >
                <Gem className="h-4 w-4" />
                <span className="hidden lg:inline">Gacha</span>
                {selfPlayer.gachaTickets > 0 && (
                  <span className="font-mono text-[11px] font-bold text-amber-300">
                    {selfPlayer.gachaTickets}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'skills' ? null : 'skills')}
                title="Képességek választása és fejlesztése"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'skills'
                    ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                    : 'border-white/10 bg-slate-900 text-violet-300 hover:bg-slate-800'
                }`}
              >
                <BookOpen className="h-4 w-4" />
                <span className="hidden lg:inline">Képességek</span>
                {selfPlayer.skillPoints > 0 && (
                  <span className="font-mono text-[11px] font-bold text-amber-300">
                    +{selfPlayer.skillPoints}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'crafting' ? null : 'crafting')}
                title="Kovácsolás & Crafting"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'crafting'
                    ? 'border-orange-400 bg-orange-500/20 text-orange-200'
                    : 'border-white/10 bg-slate-900 text-orange-300 hover:bg-slate-800'
                }`}
              >
                <Anvil className="h-4 w-4" />
                <span className="hidden xl:inline">Craft</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'companions' ? null : 'companions')}
                title="Hátasok és Harci Petek"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'companions'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-slate-900 text-emerald-300 hover:bg-slate-800'
                }`}
              >
                <PawPrint className="h-4 w-4" />
                <span className="hidden xl:inline">Hátas/Pet</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'housing' ? null : 'housing')}
                title="Saját Ház és Birtok"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'housing'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-slate-900 text-amber-300 hover:bg-slate-800'
                }`}
              >
                <Home className="h-4 w-4" />
                <span className="hidden xl:inline">Ház</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'dungeons' ? null : 'dungeons')}
                title="Kazamaták / Dungeonek"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'dungeons'
                    ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                    : 'border-white/10 bg-slate-900 text-rose-300 hover:bg-slate-800'
                }`}
              >
                <Castle className="h-4 w-4" />
                <span className="hidden xl:inline">Dungeonek</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'portal' ? null : 'portal')}
                title="Világtérkép, Kapu és Oltárok"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'portal'
                    ? 'border-orange-400 bg-orange-500/20 text-orange-200'
                    : 'border-white/10 bg-slate-900 text-orange-300 hover:bg-slate-800'
                }`}
              >
                <Compass className="h-4 w-4" />
                <span className="hidden xl:inline">Térkép</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'quests' ? null : 'quests')}
                title="Fő Történet, Küldetések és Mérföldkövek"
                className={`relative flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'quests'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <ScrollText className="h-4 w-4" />
                <span className="hidden xl:inline">Történet</span>
                {totalQuestBadges > 0 && (
                  <span className="font-mono text-[11px] font-bold text-amber-300">
                    ({totalQuestBadges})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'chat' ? null : 'chat')}
                title="Világcsevegés"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'chat'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                <span className="hidden lg:inline">Csevegés</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'settings' ? null : 'settings')}
                title="Beállítások (Grafika, Hang, Billentyűzet)"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'settings'
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Settings className="h-4 w-4" />
                <span className="hidden lg:inline">Beállítások</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDrawer(activeDrawer === 'admin' ? null : 'admin')}
                title="Admin rész"
                className={`flex h-12 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeDrawer === 'admin' || selfPlayer.isAdmin
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-slate-900 text-amber-300 hover:bg-slate-800'
                }`}
              >
                {selfPlayer.isAdmin ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                <span className="hidden lg:inline">Admin</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Skills Selection, Upgrade & Skill Tree Drawer */}
      {activeDrawer === 'skills' && (
        <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-2xl rounded-2xl bg-slate-950/95 border border-violet-400/35 p-4 text-white shadow-2xl max-h-[82dvh] overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold text-white">Képességek és Képességfa</h2>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                Képességpont: <span className="text-violet-300 font-bold">{selfPlayer.skillPoints}</span> · Aranyad:{' '}
                <span className="text-amber-300 font-bold">{selfPlayer.gold}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSetDrawer(null)}
              aria-label="Képességek bezárása"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSkillsTab('active')}
              className={`min-h-[36px] rounded-xl border px-3.5 text-xs font-bold ${
                skillsTab === 'active'
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Aktív Képességek ({SKILL_LIBRARY.length})
            </button>
            <button
              type="button"
              onClick={() => setSkillsTab('tree')}
              className={`min-h-[36px] rounded-xl border px-3.5 text-xs font-bold ${
                skillsTab === 'tree'
                  ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                  : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Képességfa (4 Ösvény)
            </button>
          </div>

          {skillsTab === 'tree' ? (
            <SkillTreePanel
              selfPlayer={selfPlayer}
              onUpgradeNode={onUpgradeSkillNode}
              onResetTree={onResetSkillTree}
            />
          ) : (
            <>
              {/* 4 Active Equipped Slots with Direct Upgrade */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Aktív 4 képességed (kattints egy helyre a cseréhez)
                  </h3>
                  <span className="text-[11px] font-mono text-sky-300">
                    Kijelölt hely: {selectedSkillSlot}.
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {equippedSkillItems.map(({ slot, def, level, scaled }) => {
                    const isSelected = selectedSkillSlot === slot;
                    const isMax = level >= MAX_SKILL_LEVEL;
                    const goldCost = getSkillGoldUpgradeCost(level);
                    const usePoint = selfPlayer.skillPoints > 0;
                    const canUpgrade = !isMax && (usePoint || selfPlayer.gold >= goldCost);

                    return (
                      <div
                        key={slot}
                        className={`rounded-xl border p-3 transition-colors ${
                          isSelected
                            ? 'border-sky-400 bg-slate-900'
                            : 'border-white/10 bg-slate-900/70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedSkillSlot(slot)}
                            className="text-left min-w-0 flex-1"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] font-bold text-sky-400">
                                {slot}. gomb
                              </span>
                              <span className="text-sm font-bold text-white truncate">
                                {def.name}
                              </span>
                            </div>
                            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                              Lv.{level}/{MAX_SKILL_LEVEL} · {def.categoryLabel} · {scaled.cooldownSec} mp
                            </p>
                          </button>

                          <button
                            type="button"
                            disabled={!canUpgrade}
                            onClick={() => onUpgradeSkill(def.id)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-violet-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-violet-400 disabled:opacity-40 whitespace-nowrap shrink-0"
                          >
                            <ArrowUpCircle className="h-3.5 w-3.5" />
                            <span>
                              {isMax
                                ? 'Max'
                                : usePoint
                                ? 'Fejleszt (1 P)'
                                : `Fejleszt (${goldCost} A)`}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* All 22 Selectable & Upgradeable Skills */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <h3 className="text-xs font-semibold text-slate-300">
                  Válassz a {SKILL_LIBRARY.length} képesség közül a(z) {selectedSkillSlot}. helyre
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SKILL_LIBRARY.map((skill) => {
                    const level = selfPlayer.skillLevels[skill.id] ?? 1;
                    const scaled = getScaledSkillStats(skill, level);
                    const equippedSlotIdx = selfPlayer.equippedSkills.indexOf(skill.id);
                    const isInSelected = equippedSlotIdx === selectedSkillSlot - 1;
                    const isMax = level >= MAX_SKILL_LEVEL;
                    const goldCost = getSkillGoldUpgradeCost(level);
                    const usePoint = selfPlayer.skillPoints > 0;
                    const canUpgrade = !isMax && (usePoint || selfPlayer.gold >= goldCost);

                    return (
                      <div
                        key={skill.id}
                        className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                          isInSelected
                            ? 'border-sky-400 bg-sky-950/30'
                            : equippedSlotIdx !== -1
                            ? 'border-emerald-400/35 bg-slate-900'
                            : 'border-white/10 bg-slate-900/75'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold" style={{ color: skill.accentHex }}>
                              {skill.name}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-slate-300">
                              Lv.{level}/{MAX_SKILL_LEVEL}
                              {equippedSlotIdx !== -1 ? ` · ${equippedSlotIdx + 1}. helyen` : ''}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-400">
                            {skill.categoryLabel} · {scaled.manaCost} MP · {scaled.cooldownSec} mp ·{' '}
                            {skill.kind === 'heal'
                              ? `${Math.round(scaled.powerMultiplier * 100)}% gyógyítás`
                              : skill.kind === 'buff'
                              ? `${Math.round(scaled.buffDurationMs / 1000)} mp pajzs`
                              : `×${scaled.powerMultiplier} erő`}
                          </p>
                          <p className="mt-1.5 text-xs text-slate-300">{skill.description}</p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                          <button
                            type="button"
                            disabled={isInSelected}
                            onClick={() => onEquipSkill(selectedSkillSlot, skill.id)}
                            className="min-h-[36px] rounded-lg bg-sky-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40 whitespace-nowrap"
                          >
                            {isInSelected
                              ? `Kijelölve (${selectedSkillSlot}.)`
                              : equippedSlotIdx !== -1
                              ? `Csere (${equippedSlotIdx + 1}. ↔ ${selectedSkillSlot}.)`
                              : `${selectedSkillSlot}. helyre tesz`}
                          </button>

                          <button
                            type="button"
                            disabled={!canUpgrade}
                            onClick={() => onUpgradeSkill(skill.id)}
                            className="min-h-[36px] rounded-lg border border-violet-400/40 bg-violet-500/20 px-3 py-1.5 text-[11px] font-bold text-violet-200 hover:bg-violet-500/35 disabled:opacity-40 whitespace-nowrap"
                          >
                            {isMax
                              ? 'Max szint'
                              : usePoint
                              ? 'Fejleszt (1 P)'
                              : `Fejleszt (${goldCost} A)`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Boss Summoning Shrine Drawer (27 Bosses) */}
      {activeDrawer === 'shrine' && (
        <ShrineBossDrawer
          shrineDef={currentShrineDef}
          shrineState={currentShrineState}
          mobs={mobs}
          selfPlayer={selfPlayer}
          now={now}
          onSummonBoss={onSummonBoss}
          onClose={() => onSetDrawer(null)}
        />
      )}

      {/* Portal / 10000x10000 World Map / Shrines Overview & Fast Travel Drawer */}
      {activeDrawer === 'portal' && (
        <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-2xl rounded-2xl bg-slate-950/95 border border-white/15 p-4 text-white shadow-2xl max-h-[82dvh] overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold">Világtérkép, Kapu és Oltárok (10000×10000)</h2>
              <p className="text-xs text-slate-400">
                Gyorsutazás a 14 zónába és a 12 Idéző Oltár állapota
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSetDrawer(null)}
              aria-label="Világkapu bezárása"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!inTown && (
            <button
              type="button"
              onClick={() => {
                onTeleport('town');
                onSetDrawer(null);
              }}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              <Home className="h-4 w-4" />
              <span>Hazatérés Éterbérc Menedékbe</span>
            </button>
          )}

          <WorldMapOverview selfPlayer={selfPlayer} />

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Idéző Oltárok állapota ({BOSS_SHRINES.length} oltár)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BOSS_SHRINES.map((sh) => {
                const st = shrines.find((s) => s.id === sh.id);
                const activeMob = st?.activeMobId
                  ? mobs.find((m) => m.id === st.activeMobId && !m.dead)
                  : undefined;
                const cd = Math.max(0, Math.ceil(((st?.cooldownUntil || 0) - now) / 1000));
                const dist = Math.round(Math.hypot(selfPlayer.x - sh.x, selfPlayer.z - sh.z));
                return (
                  <div
                    key={sh.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-900 border border-white/10 p-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold" style={{ color: sh.colorHex }}>
                        {sh.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {sh.zone} · {dist} m távolság
                      </p>
                    </div>
                    <span className="font-mono text-[11px] font-semibold">
                      {activeMob ? (
                        <span className="text-rose-300">Aktív boss!</span>
                      ) : cd > 0 ? (
                        <span className="text-amber-300">{cd} mp</span>
                      ) : (
                        <span className="text-emerald-400">Szabad</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Világkapu úti célok {inTown ? '(Aktív)' : '(Menj vissza a Menedékbe)'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WAYSTONE_DESTINATIONS.map((dest) => (
                <button
                  key={dest.id}
                  type="button"
                  disabled={!inTown || selfPlayer.dead}
                  onClick={() => {
                    onTeleport(dest.id);
                    onSetDrawer(null);
                  }}
                  className="rounded-xl bg-slate-900 border border-white/10 p-2.5 text-left hover:bg-slate-800 disabled:opacity-40"
                >
                  <p className="text-xs font-bold text-sky-300">{dest.name}</p>
                  <p className="text-[10px] text-slate-400">{dest.zone}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Story, Side Quests & 5-Level Milestones Drawer */}
      {activeDrawer === 'quests' && (
        <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-xl rounded-2xl bg-slate-950/95 border border-white/15 p-4 text-white shadow-2xl max-h-[82dvh] overflow-y-auto space-y-3">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold">Fő Történet, Küldetések és Mérföldkövek</h2>
              <p className="text-xs text-slate-400">
                Szint: Lv.{selfPlayer.level}/{MAX_PLAYER_LEVEL} · Minden 5. szinten garantált jutalom!
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSetDrawer(null)}
              aria-label="Küldetések bezárása"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <StorySection selfPlayer={selfPlayer} onClaimStory={onClaimStory} />

          <div className="rounded-xl border border-amber-400/35 bg-amber-950/25 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-amber-300">
              <span className="flex items-center gap-1.5">
                <Award className="h-4 w-4" />
                <span>Minden 5. szint jutalma (Lv.5 → Lv.200)</span>
              </span>
              <span className="font-mono">
                {nextMilestone ? `Következő: Lv.${nextMilestone}` : 'Mind megszerezve!'}
              </span>
            </div>
            {nextMilestoneReward ? (
              <p className="text-[11px] text-slate-200 leading-relaxed">
                <strong>Lv.{nextMilestoneReward.level} csomag:</strong> +{nextMilestoneReward.gold} Arany · +
                {nextMilestoneReward.tickets} Éterkristály · +{nextMilestoneReward.potions} Gyógy/Mana ital · +
                {nextMilestoneReward.skillPoints} Képességpont · <strong>{nextMilestoneReward.gearLabel}</strong>
              </p>
            ) : (
              <p className="text-[11px] text-emerald-300">
                Elérted a maximális {MAX_PLAYER_LEVEL}. szintet és minden mérföldkő jutalmat!
              </p>
            )}
            <p className="text-[10px] text-slate-400">
              10. szintenként Epikus, 25. szintenként Legendás, 50/100/150/200. szinten Mitikus kincs jár!
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Mellékküldetések ({QUESTS.length})
            </h3>
            {QUESTS.map((q) => {
              const claimed = selfPlayer.claimedQuests.includes(q.id);
              const progress = Math.min(q.targetCount, selfPlayer.kills[q.targetKind] || 0);
              const ready = !claimed && progress >= q.targetCount;
              return (
                <div
                  key={q.id}
                  className="rounded-xl bg-slate-900 border border-white/10 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-white">{q.title}</p>
                      <p className="text-[11px] text-slate-400">{q.giver}</p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-amber-300 shrink-0">
                      {progress}/{q.targetCount}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{q.description}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="font-mono text-[11px] text-slate-400">
                      Jutalom: {q.xpReward} XP · {q.goldReward} Arany
                    </span>
                    {claimed ? (
                      <span className="text-xs font-semibold text-emerald-400">Teljesítve</span>
                    ) : ready ? (
                      <button
                        type="button"
                        onClick={() => onClaimQuest(q.id)}
                        className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                      >
                        Jutalom átvétele
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">Folyamatban</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Housing, Companions & Crafting Drawers */}
      {activeDrawer === 'housing' && (
        <HousingDrawer
          selfPlayer={selfPlayer}
          onClose={() => onSetDrawer(null)}
          onEnterHouse={onEnterHouse}
          onExitHouse={onExitHouse}
          onUpgradeHouse={onUpgradeHouse}
          onUpgradeFacility={onUpgradeFacility}
        />
      )}

      {activeDrawer === 'companions' && (
        <CompanionsDrawer
          selfPlayer={selfPlayer}
          onClose={() => onSetDrawer(null)}
          onBuyMount={onBuyMount}
          onToggleMount={onToggleMount}
          onBuyPet={onBuyPet}
          onEquipPet={onEquipPet}
          onOpenCrafting={() => onSetDrawer('crafting')}
        />
      )}

      {activeDrawer === 'crafting' && (
        <CraftingDrawer
          selfPlayer={selfPlayer}
          onClose={() => onSetDrawer(null)}
          onCraft={onCraftRecipe}
        />
      )}

      {/* Dungeons Drawer */}
      {activeDrawer === 'dungeons' && (
        <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-xl rounded-2xl bg-slate-950/95 border border-rose-400/35 p-4 text-white shadow-2xl max-h-[80dvh] overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold text-rose-200 flex items-center gap-2">
                <Castle className="h-4 w-4 text-rose-400" />
                <span>Kazamaták (Dungeonek)</span>
              </h2>
              <p className="text-xs text-slate-400">
                Lépj be zárt kazamata arénákba erősebb szörnyekért, hatalmas XP-ért és garantált kincsekért!
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSetDrawer(null)}
              aria-label="Dungeonek bezárása"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {inDungeon && (
            <button
              type="button"
              onClick={() => {
                onExitDungeon();
                onSetDrawer(null);
              }}
              className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              <DoorOpen className="h-4 w-4" />
              <span>Kilépés a Menedékbe</span>
            </button>
          )}

          <div className="space-y-3">
            {DUNGEONS.map((dng) => {
              const isInside = selfPlayer.activeDungeonId === dng.id;
              const recMet = selfPlayer.level >= dng.recommendedLevel;
              const bossDropLabel = `${RARITY_META[dng.dropRarity].label} kincs & ${
                MATERIAL_BY_ID[dng.dropMaterialId]?.name ?? 'Nyersanyag'
              }`;

              return (
                <div
                  key={dng.id}
                  className="rounded-xl border bg-slate-900/90 p-3.5 space-y-2.5"
                  style={{ borderColor: isInside ? '#38BDF8' : `${dng.accentHex}55` }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold" style={{ color: dng.accentHex }}>
                          {dng.name}
                        </h3>
                        <span
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            recMet
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          Ajánlott: Lv.{dng.recommendedLevel}+
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300">{dng.subtitle}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono text-slate-300 bg-slate-950/60 rounded-lg p-2.5 border border-white/5">
                    <div>
                      <span className="text-slate-400">Őrség:</span> {dng.mobCount}× Lv.{dng.mobLevel} ({dng.mobXp} XP)
                    </div>
                    <div>
                      <span className="text-slate-400">Főellenség:</span>{' '}
                      <span className="text-amber-300 font-semibold">{dng.bossName}</span> (Lv.{dng.bossLevel})
                    </div>
                    <div className="sm:col-span-2 text-fuchsia-300">
                      Boss jutalom: {dng.bossXp} XP · {dng.bossGold} Arany · +{dng.ticketReward} Éterkristály · {bossDropLabel}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    {isInside ? (
                      <button
                        type="button"
                        onClick={() => {
                          onExitDungeon();
                          onSetDrawer(null);
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
                      >
                        <DoorOpen className="h-4 w-4" />
                        <span>Kilépés</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={selfPlayer.dead}
                        onClick={() => {
                          onEnterDungeon(dng.id);
                          onSetDrawer(null);
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-40"
                        style={{ backgroundColor: dng.accentHex }}
                      >
                        <Swords className="h-4 w-4" />
                        <span>Belépés</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Equipment, Upgrade (+0..+10) & Gear Shop Drawer */}
      {activeDrawer === 'gear' && (
        <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-2xl rounded-2xl bg-slate-950/95 border border-sky-400/35 p-4 text-white shadow-2xl max-h-[80dvh] overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold text-white">Felszerelés, Bolt és Kovácsműhely</h2>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                Aranyad: <span className="text-amber-300 font-bold">{selfPlayer.gold}</span> ·
                Hátizsák: {selfPlayer.gearInventory.length}/{MAX_GEAR_INVENTORY} · Bónusz: +{gearTotals.atkBonus}{' '}
                ATK, +{gearTotals.hpBonus} ÉP, +{Math.round(gearTotals.defPct * 100)}% Véd
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSetDrawer(null)}
              aria-label="Felszerelés bezárása"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setGearTab('inventory')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  gearTab === 'inventory'
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Felszerelésem & Fejlesztés</span>
              </button>
              <button
                type="button"
                onClick={() => setGearTab('shop')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  gearTab === 'shop'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Felszerelésbolt & Italok</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {(['all', 'weapon', 'armor', 'helm', 'relic'] as const).map((slotKey) => (
                <button
                  key={slotKey}
                  type="button"
                  onClick={() => setGearSlotFilter(slotKey)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    gearSlotFilter === slotKey
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {slotKey === 'all' ? 'Mind' : EQUIP_SLOT_LABELS[slotKey]}
                </button>
              ))}
            </div>
          </div>

          {gearTab === 'inventory' ? (
            <div className="space-y-4">
              {/* 4 Equipped Slots */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-300">Aktív felszereléseid</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(['weapon', 'armor', 'helm', 'relic'] as EquipSlot[]).map((slot) => {
                    const uid = selfPlayer.equippedGear[slot];
                    const item = uid
                      ? selfPlayer.gearInventory.find((g) => g.uid === uid)
                      : undefined;
                    const tpl = item ? GEAR_BY_ID[item.templateId] : undefined;
                    if (!item || !tpl) {
                      return (
                        <div
                          key={slot}
                          className="rounded-xl border border-dashed border-white/15 bg-slate-900/50 p-3 flex items-center justify-between"
                        >
                          <div>
                            <p className="text-[11px] font-mono text-slate-400">
                              {EQUIP_SLOT_LABELS[slot]}
                            </p>
                            <p className="text-xs text-slate-500">Üres hely — válassz vagy vegyél</p>
                          </div>
                        </div>
                      );
                    }
                    const meta = RARITY_META[tpl.rarity];
                    const st = getGearScaledStats(tpl, item.enhanceLevel);
                    const isMax = item.enhanceLevel >= MAX_GEAR_ENHANCE;
                    const enhCost = getGearEnhanceCost(tpl, item.enhanceLevel);
                    return (
                      <div
                        key={slot}
                        className="rounded-xl border border-white/15 bg-slate-900 p-3 space-y-2"
                        style={{ borderColor: `${meta.colorHex}55` }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-mono uppercase text-slate-400">
                              {EQUIP_SLOT_LABELS[slot]} ·{' '}
                              <span style={{ color: meta.colorHex }}>{meta.label}</span>
                            </p>
                            <p className="text-sm font-bold truncate" style={{ color: meta.colorHex }}>
                              {tpl.name}{' '}
                              {item.enhanceLevel > 0 ? (
                                <span className="text-amber-300">+{item.enhanceLevel}</span>
                              ) : null}
                            </p>
                            <p className="text-[11px] font-mono tabular-nums text-slate-300">
                              {st.atkBonus > 0 ? `+${st.atkBonus} ATK ` : ''}
                              {st.hpBonus > 0 ? `+${st.hpBonus} ÉP ` : ''}
                              {st.mpBonus > 0 ? `+${st.mpBonus} MP ` : ''}
                              {st.defPct > 0 ? `+${Math.round(st.defPct * 100)}% Véd ` : ''}
                              {st.critPct > 0 ? `+${Math.round(st.critPct * 100)}% Krit` : ''}
                            </p>
                            {tpl.uniqueAbilityId && UNIQUE_ABILITIES[tpl.uniqueAbilityId] && (
                              <p
                                className="mt-1 text-[10px] font-semibold leading-snug"
                                style={{ color: UNIQUE_ABILITIES[tpl.uniqueAbilityId].colorHex }}
                              >
                                ★ {UNIQUE_ABILITIES[tpl.uniqueAbilityId].name}:{' '}
                                <span className="text-slate-300 font-normal">
                                  {UNIQUE_ABILITIES[tpl.uniqueAbilityId].description}
                                </span>
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={isMax || selfPlayer.gold < enhCost}
                            onClick={() => onEnhanceGear(item.uid)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40 whitespace-nowrap shrink-0"
                          >
                            <Hammer className="h-3.5 w-3.5" />
                            <span>{isMax ? 'Max +10' : `Fejleszt (${enhCost} A)`}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Backpack Items */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <h3 className="text-xs font-semibold text-slate-300">
                  Hátizsák ({selfPlayer.gearInventory.length} tárgy)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selfPlayer.gearInventory
                    .filter((item) => {
                      const tpl = GEAR_BY_ID[item.templateId];
                      if (!tpl) return false;
                      return gearSlotFilter === 'all' || tpl.slot === gearSlotFilter;
                    })
                    .sort((a, b) => {
                      const ta = GEAR_BY_ID[a.templateId];
                      const tb = GEAR_BY_ID[b.templateId];
                      const ra = ta ? RARITY_META[ta.rarity].tier : 0;
                      const rb = tb ? RARITY_META[tb.rarity].tier : 0;
                      return rb - ra || b.enhanceLevel - a.enhanceLevel;
                    })
                    .map((item) => {
                      const tpl = GEAR_BY_ID[item.templateId];
                      if (!tpl) return null;
                      const meta = RARITY_META[tpl.rarity];
                      const st = getGearScaledStats(tpl, item.enhanceLevel);
                      const isEquipped = selfPlayer.equippedGear[tpl.slot] === item.uid;
                      const isMax = item.enhanceLevel >= MAX_GEAR_ENHANCE;
                      const enhCost = getGearEnhanceCost(tpl, item.enhanceLevel);
                      const sellVal = getGearSellValue(tpl, item.enhanceLevel);

                      return (
                        <div
                          key={item.uid}
                          className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                            isEquipped ? 'bg-sky-950/25' : 'bg-slate-900/80'
                          }`}
                          style={{ borderColor: isEquipped ? '#38BDF8' : `${meta.colorHex}45` }}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="text-xs font-bold truncate"
                                style={{ color: meta.colorHex }}
                              >
                                {tpl.name}{' '}
                                {item.enhanceLevel > 0 ? `+${item.enhanceLevel}` : ''}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                                {EQUIP_SLOT_LABELS[tpl.slot]} · {meta.label}
                              </span>
                            </div>
                            <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-300">
                              {st.atkBonus > 0 ? `+${st.atkBonus} ATK ` : ''}
                              {st.hpBonus > 0 ? `+${st.hpBonus} ÉP ` : ''}
                              {st.mpBonus > 0 ? `+${st.mpBonus} MP ` : ''}
                              {st.defPct > 0 ? `+${Math.round(st.defPct * 100)}% Véd ` : ''}
                              {st.critPct > 0 ? `+${Math.round(st.critPct * 100)}% Krit` : ''}
                            </p>
                            {tpl.uniqueAbilityId && UNIQUE_ABILITIES[tpl.uniqueAbilityId] && (
                              <p
                                className="mt-1 text-[10px] font-semibold leading-snug"
                                style={{ color: UNIQUE_ABILITIES[tpl.uniqueAbilityId].colorHex }}
                              >
                                ★ {UNIQUE_ABILITIES[tpl.uniqueAbilityId].name}:{' '}
                                <span className="text-slate-300 font-normal">
                                  {UNIQUE_ABILITIES[tpl.uniqueAbilityId].description}
                                </span>
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-white/10">
                            <button
                              type="button"
                              disabled={isEquipped}
                              onClick={() => onEquipGear(item.uid)}
                              className="min-h-[32px] rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40"
                            >
                              {isEquipped ? 'Felszerelve' : 'Felszerel'}
                            </button>
                            <button
                              type="button"
                              disabled={isMax || selfPlayer.gold < enhCost}
                              onClick={() => onEnhanceGear(item.uid)}
                              className="min-h-[32px] rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
                            >
                              {isMax ? 'Max' : `+${item.enhanceLevel + 1} (${enhCost} A)`}
                            </button>
                            <button
                              type="button"
                              disabled={isEquipped}
                              onClick={() => onSellGear(item.uid)}
                              title={isEquipped ? 'Felszerelt tárgy nem adható el' : `Eladás (+${sellVal} Arany)`}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-35"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>{sellVal}A</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Potions */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={selfPlayer.gold < 25}
                  onClick={() => onBuyPotion('hp')}
                  className="rounded-xl bg-slate-900 border border-emerald-400/25 p-3 text-left hover:bg-slate-800 disabled:opacity-40"
                >
                  <p className="text-xs font-bold text-emerald-300">
                    +1 Gyógyital (Nálad: {selfPlayer.hpPotions})
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">25 Arany</p>
                </button>
                <button
                  type="button"
                  disabled={selfPlayer.gold < 20}
                  onClick={() => onBuyPotion('mp')}
                  className="rounded-xl bg-slate-900 border border-sky-400/25 p-3 text-left hover:bg-slate-800 disabled:opacity-40"
                >
                  <p className="text-xs font-bold text-sky-300">
                    +1 Mana ital (Nálad: {selfPlayer.mpPotions})
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">20 Arany</p>
                </button>
              </div>

              {/* Shop Gear Catalog */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {GEAR_CATALOG.filter(
                  (g) =>
                    g.shopPrice > 0 &&
                    (gearSlotFilter === 'all' || g.slot === gearSlotFilter)
                ).map((tpl) => {
                  const meta = RARITY_META[tpl.rarity];
                  const canBuy =
                    selfPlayer.gold >= tpl.shopPrice &&
                    selfPlayer.gearInventory.length < MAX_GEAR_INVENTORY;
                  return (
                    <div
                      key={tpl.id}
                      className="rounded-xl border bg-slate-900 p-3 flex flex-col justify-between gap-2.5"
                      style={{ borderColor: `${meta.colorHex}45` }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold" style={{ color: meta.colorHex }}>
                            {tpl.name}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {EQUIP_SLOT_LABELS[tpl.slot]} · {meta.label}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-300">
                          {tpl.atkBonus > 0 ? `+${tpl.atkBonus} ATK ` : ''}
                          {tpl.hpBonus > 0 ? `+${tpl.hpBonus} ÉP ` : ''}
                          {tpl.mpBonus > 0 ? `+${tpl.mpBonus} MP ` : ''}
                          {tpl.defPct > 0 ? `+${Math.round(tpl.defPct * 100)}% Véd ` : ''}
                          {tpl.critPct > 0 ? `+${Math.round(tpl.critPct * 100)}% Krit` : ''}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                        <span className="font-mono text-xs font-bold text-amber-300">
                          {tpl.shopPrice} Arany
                        </span>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onBuyGear(tpl.id)}
                          className="min-h-[34px] rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
                        >
                          Megvesz
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Éter-Gacha Summoning Drawer */}
      {activeDrawer === 'gacha' && (
        <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-2xl rounded-2xl bg-slate-950/95 border border-fuchsia-400/40 p-4 text-white shadow-2xl max-h-[82dvh] overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold text-fuchsia-200">Éter-Gacha Felszerelés Idézés</h2>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                Éterkristály:{' '}
                <span className="text-fuchsia-300 font-bold">{selfPlayer.gachaTickets}</span> ·
                Aranyad: <span className="text-amber-300 font-bold">{selfPlayer.gold}</span> ·
                Hátizsák: {selfPlayer.gearInventory.length}/{MAX_GEAR_INVENTORY}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSetDrawer(null)}
              aria-label="Gacha bezárása"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Pity Counter & Rates */}
          <div className="rounded-xl bg-slate-900 border border-fuchsia-400/25 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-fuchsia-200">
                Mitikus garancia (Pity számláló)
              </span>
              <span className="font-mono font-bold tabular-nums text-amber-300">
                {selfPlayer.gachaPity} / {GACHA_PITY_MYTHIC}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-fuchsia-400 transition-[width] duration-200"
                style={{
                  width: `${Math.min(100, (selfPlayer.gachaPity / GACHA_PITY_MYTHIC) * 100)}%`,
                }}
              />
            </div>
            <p className="text-[11px] text-slate-400">
              Esélyek: Közönséges 26% · Ritka 40% · Epikus 23% · Legendás 8,5% · Mitikus 2,5% ·
              10× húzásnál garantált Epikus+, minden 25. húzás Legendás+. Éterkristályt bosstól és
              küldetésből kapsz!
            </p>
          </div>

          {/* Summon Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(() => {
              const useTicket1 = selfPlayer.gachaTickets >= 1;
              const canPull1 =
                selfPlayer.gearInventory.length + 1 <= MAX_GEAR_INVENTORY &&
                (useTicket1 || selfPlayer.gold >= GACHA_SINGLE_GOLD);
              const useTicket10 = selfPlayer.gachaTickets >= 9;
              const canPull10 =
                selfPlayer.gearInventory.length + 10 <= MAX_GEAR_INVENTORY &&
                (useTicket10 || selfPlayer.gold >= GACHA_TEN_GOLD);

              return (
                <>
                  <button
                    type="button"
                    disabled={!canPull1}
                    onClick={() => onPullGacha(1)}
                    className="flex min-h-[56px] items-center justify-between gap-2 rounded-xl border border-sky-400/40 bg-slate-900 px-4 py-3 text-left hover:bg-slate-800 disabled:opacity-40"
                  >
                    <div>
                      <p className="text-sm font-bold text-white flex items-center gap-1.5">
                        <Wand2 className="h-4 w-4 text-sky-400" />
                        <span>1× Idézés</span>
                      </p>
                      <p className="text-[11px] text-slate-400">Egy felszerelés megidézése</p>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-300">
                      {useTicket1 ? '1 Kristály' : `${GACHA_SINGLE_GOLD} Arany`}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!canPull10}
                    onClick={() => onPullGacha(10)}
                    className="flex min-h-[56px] items-center justify-between gap-2 rounded-xl border border-fuchsia-400/60 bg-fuchsia-950/35 px-4 py-3 text-left hover:bg-fuchsia-900/40 disabled:opacity-40"
                  >
                    <div>
                      <p className="text-sm font-bold text-fuchsia-200 flex items-center gap-1.5">
                        <Gem className="h-4 w-4 text-fuchsia-300" />
                        <span>10× Idézés</span>
                      </p>
                      <p className="text-[11px] text-fuchsia-300/80">Garantált Epikus vagy jobb!</p>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-300">
                      {useTicket10 ? '9 Kristály' : `${GACHA_TEN_GOLD} Arany`}
                    </span>
                  </button>
                </>
              );
            })()}
          </div>

          {/* Gacha Pull Results */}
          {lastGachaResults && lastGachaResults.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-fuchsia-300">
                  Idézés eredménye ({lastGachaResults.length} tárgy)
                </h3>
                <button
                  type="button"
                  onClick={onClearGachaResults}
                  className="text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Lista törlése
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {lastGachaResults.map((entry) => {
                  const liveItem = selfPlayer.gearInventory.find(
                    (g) => g.uid === entry.gear.uid
                  );
                  const tpl = GEAR_BY_ID[entry.gear.templateId];
                  if (!tpl) return null;
                  const meta = RARITY_META[tpl.rarity];
                  const isEquipped = liveItem && selfPlayer.equippedGear[tpl.slot] === liveItem.uid;
                  const sellVal = getGearSellValue(tpl, liveItem?.enhanceLevel ?? 0);

                  return (
                    <div
                      key={entry.gear.uid}
                      className="rounded-xl border bg-slate-900 p-2.5 flex items-center justify-between gap-2"
                      style={{ borderColor: `${meta.colorHex}70` }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="text-xs font-bold truncate"
                            style={{ color: meta.colorHex }}
                          >
                            {tpl.name}
                          </span>
                          {entry.isNew && (
                            <span className="rounded bg-emerald-500/20 px-1 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
                              ÚJ
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] font-mono text-slate-400">
                          {EQUIP_SLOT_LABELS[tpl.slot]} · {meta.label} · +{tpl.atkBonus} ATK / +
                          {tpl.hpBonus} ÉP
                        </p>
                        {tpl.uniqueAbilityId && UNIQUE_ABILITIES[tpl.uniqueAbilityId] && (
                          <p
                            className="mt-0.5 text-[10px] font-semibold truncate"
                            style={{ color: UNIQUE_ABILITIES[tpl.uniqueAbilityId].colorHex }}
                          >
                            ★ {UNIQUE_ABILITIES[tpl.uniqueAbilityId].name}
                          </p>
                        )}
                      </div>

                      {liveItem ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={Boolean(isEquipped)}
                            onClick={() => onEquipGear(liveItem.uid)}
                            className="rounded-lg bg-sky-500 px-2 py-1 text-[10px] font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40"
                          >
                            {isEquipped ? 'Rajtad' : 'Felszerel'}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(isEquipped)}
                            onClick={() => onSellGear(liveItem.uid)}
                            className="rounded-lg border border-rose-400/30 bg-rose-500/15 px-2 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-35"
                          >
                            +{sellVal}A
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">
                          Eladva
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Blacksmith Drawer (legacy Torin quick panel + link to full gear workshop) */}
      {activeDrawer === 'smith' && (
        <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[92vw] max-w-md rounded-2xl bg-slate-950/95 border border-white/15 p-4 text-white shadow-2xl space-y-4 max-h-[72dvh] overflow-y-auto">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold">Torin Kovácsműhelye</h2>
              <p className="text-xs text-amber-300 font-mono tabular-nums">
                Aranyad: {selfPlayer.gold}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSetDrawer(null)}
              aria-label="Kovács ablak bezárása"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setGearTab('shop');
              onSetDrawer('gear');
            }}
            className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Teljes Felszerelésbolt & Kovácsolás (+0..+10)</span>
          </button>

          <div className="rounded-xl bg-slate-900 border border-white/10 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-bold text-white">
                <Sword className="h-4 w-4 text-sky-400" />
                {weapon.name}
              </span>
              <span className="font-mono text-xs text-sky-300">+{weapon.bonusAtk} Sebzés</span>
            </div>
            {nextWeapon ? (
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                <div className="text-xs text-slate-300">
                  Következő: <strong>{nextWeapon.name}</strong> (+{nextWeapon.bonusAtk} Sebzés)
                </div>
                <button
                  type="button"
                  disabled={selfPlayer.gold < weapon.upgradeCost}
                  onClick={onUpgradeWeapon}
                  className="rounded-lg bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40 whitespace-nowrap"
                >
                  Fejlesztés ({weapon.upgradeCost} Arany)
                </button>
              </div>
            ) : (
              <p className="text-xs font-semibold text-amber-300">
                Elérted a legmagasabb fegyver-szintet!
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={selfPlayer.gold < 25}
              onClick={() => onBuyPotion('hp')}
              className="rounded-xl bg-slate-900 border border-white/10 p-3 text-left hover:bg-slate-800 disabled:opacity-40"
            >
              <p className="text-xs font-bold text-emerald-300">+1 Gyógyital</p>
              <p className="mt-1 font-mono text-[11px] text-slate-400">25 Arany</p>
            </button>
            <button
              type="button"
              disabled={selfPlayer.gold < 20}
              onClick={() => onBuyPotion('mp')}
              className="rounded-xl bg-slate-900 border border-white/10 p-3 text-left hover:bg-slate-800 disabled:opacity-40"
            >
              <p className="text-xs font-bold text-sky-300">+1 Mana ital</p>
              <p className="mt-1 font-mono text-[11px] text-slate-400">20 Arany</p>
            </button>
          </div>
        </div>
      )}

      {/* Chat Drawer */}
      {activeDrawer === 'chat' && (
        <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[92vw] max-w-md rounded-2xl bg-slate-950/95 border border-white/15 p-4 text-white shadow-2xl">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
            <h2 className="text-sm font-bold">Világcsevegés</h2>
            <button
              type="button"
              onClick={() => onSetDrawer(null)}
              aria-label="Csevegés bezárása"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2.5 h-44 sm:h-48 overflow-y-auto space-y-1.5 pr-1 text-xs">
            {chat.map((entry) => (
              <div key={entry.id} className="leading-relaxed">
                {entry.system ? (
                  <span className="text-amber-300/90">{entry.text}</span>
                ) : (
                  <>
                    <span className="font-semibold text-sky-300">{entry.sender}: </span>
                    <span className="text-slate-200">{entry.text}</span>
                  </>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleSendChat} className="mt-3 flex items-center gap-2">
            <input
              type="text"
              maxLength={140}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Írj üzenetet a játékosoknak..."
              className="flex-1 min-h-[40px] rounded-xl bg-slate-900 border border-white/10 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <button
              type="submit"
              aria-label="Üzenet küldése"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 text-slate-950 hover:bg-sky-400"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Settings Drawer (Graphics, Audio, Keybindings & Mouse) */}
      {activeDrawer === 'settings' && (
        <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-2xl rounded-2xl bg-slate-950/95 border border-sky-400/35 p-4 text-white shadow-2xl max-h-[82dvh] overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Settings className="h-4 w-4 text-sky-400" />
                <span>Beállítások</span>
              </h2>
              <p className="text-xs text-slate-400">
                Grafika, hangzás és billentyűzet testreszabása (automatikusan mentve)
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onSetCapturingAction(null);
                onSetDrawer(null);
              }}
              aria-label="Beállítások bezárása"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Tabs + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onSetCapturingAction(null);
                  setSettingsTab('graphics');
                }}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  settingsTab === 'graphics'
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Grafika</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSetCapturingAction(null);
                  setSettingsTab('audio');
                }}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  settingsTab === 'audio'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Hang</span>
              </button>
              <button
                type="button"
                onClick={() => setSettingsTab('keybinds')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  settingsTab === 'keybinds'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Keyboard className="h-3.5 w-3.5" />
                <span>Billentyűzet & Egér</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onSetCapturingAction(null);
                onResetSettings();
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Alapértelmezett</span>
            </button>
          </div>

          {/* GRAPHICS TAB */}
          {settingsTab === 'graphics' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-900 border border-white/10 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-slate-300">Grafikai előbeállítás</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'low', label: 'Alacsony (Gyors)' },
                      { id: 'medium', label: 'Közepes' },
                      { id: 'high', label: 'Magas (Szép)' },
                    ] as { id: GraphicsQuality; label: string }[]
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          graphics: applyGraphicsPreset(preset.id),
                        }))
                      }
                      className={`min-h-[38px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                        settings.graphics.quality === preset.id
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-white/10 bg-slate-950 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      graphics: { ...prev.graphics, shadows: !prev.graphics.shadows },
                    }))
                  }
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    settings.graphics.shadows
                      ? 'border-emerald-400/45 bg-emerald-950/30'
                      : 'border-white/10 bg-slate-900'
                  }`}
                >
                  <p className="text-xs font-bold text-white">Árnyékok</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-300">
                    {settings.graphics.shadows ? 'Bekapcsolva' : 'Kikapcsolva'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      graphics: { ...prev.graphics, particles: !prev.graphics.particles },
                    }))
                  }
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    settings.graphics.particles
                      ? 'border-emerald-400/45 bg-emerald-950/30'
                      : 'border-white/10 bg-slate-900'
                  }`}
                >
                  <p className="text-xs font-bold text-white">Részecskék & Szentjánosbogarak</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-300">
                    {settings.graphics.particles ? 'Bekapcsolva' : 'Kikapcsolva'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      graphics: { ...prev.graphics, fog: !prev.graphics.fog },
                    }))
                  }
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    settings.graphics.fog
                      ? 'border-emerald-400/45 bg-emerald-950/30'
                      : 'border-white/10 bg-slate-900'
                  }`}
                >
                  <p className="text-xs font-bold text-white">Légköri köd</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-300">
                    {settings.graphics.fog ? 'Bekapcsolva' : 'Kikapcsolva'}
                  </p>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-900 border border-white/10 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">Felbontási skála</span>
                    <span className="font-mono text-sky-300 font-bold">
                      {Math.round(settings.graphics.resolutionScale * 100)}%
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[0.65, 0.85, 1, 1.25].map((scale) => (
                      <button
                        key={scale}
                        type="button"
                        onClick={() =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            graphics: { ...prev.graphics, resolutionScale: scale },
                          }))
                        }
                        className={`rounded-lg py-1.5 font-mono text-[11px] font-bold transition-colors ${
                          settings.graphics.resolutionScale === scale
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-950 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {Math.round(scale * 100)}%
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900 border border-white/10 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-slate-200">Látótávolság</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'short', label: 'Közeli' },
                        { id: 'medium', label: 'Közepes' },
                        { id: 'far', label: 'Távoli' },
                      ] as { id: ViewDistanceMode; label: string }[]
                    ).map((vd) => (
                      <button
                        key={vd.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            graphics: { ...prev.graphics, viewDistance: vd.id },
                          }))
                        }
                        className={`rounded-lg py-1.5 text-[11px] font-bold transition-colors ${
                          settings.graphics.viewDistance === vd.id
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-950 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {vd.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AUDIO TAB */}
          {settingsTab === 'audio' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-900 border border-white/10 p-3.5">
                <div>
                  <p className="text-sm font-bold text-white">Hangok állapota</p>
                  <p className="text-xs text-slate-400">
                    Azonnal elnémítja vagy engedélyezi az összes játékhangot
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                    settings.audio.muted
                      ? 'bg-rose-500/25 border border-rose-400/50 text-rose-200'
                      : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  }`}
                >
                  {settings.audio.muted ? (
                    <>
                      <VolumeX className="h-4 w-4" />
                      <span>Némítva</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4" />
                      <span>Bekapcsolva</span>
                    </>
                  )}
                </button>
              </div>

              <div className="rounded-xl bg-slate-900 border border-white/10 p-4 space-y-4">
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-200">Fő hangerő</span>
                    <span className="font-mono text-sky-300 font-bold">
                      {Math.round(settings.audio.masterVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(settings.audio.masterVolume * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      onUpdateSettings((prev) => ({
                        ...prev,
                        audio: { ...prev.audio, masterVolume: val },
                      }));
                    }}
                    className="w-full accent-sky-400"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-200">Harci és képesség effektek (SFX)</span>
                    <span className="font-mono text-emerald-300 font-bold">
                      {Math.round(settings.audio.sfxVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(settings.audio.sfxVolume * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      onUpdateSettings((prev) => ({
                        ...prev,
                        audio: { ...prev.audio, sfxVolume: val },
                      }));
                    }}
                    className="w-full accent-emerald-400"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-200">Szintlépés & Gacha dallamok</span>
                    <span className="font-mono text-amber-300 font-bold">
                      {Math.round(settings.audio.uiVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(settings.audio.uiVolume * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      onUpdateSettings((prev) => ({
                        ...prev,
                        audio: { ...prev.audio, uiVolume: val },
                      }));
                    }}
                    className="w-full accent-amber-400"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => playLevelUpFanfare(settings.audio.muted)}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Hang tesztelése</span>
                </button>
              </div>
            </div>
          )}

          {/* KEYBINDS & MOUSE TAB */}
          {settingsTab === 'keybinds' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-900 border border-white/10 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-slate-200">Egérirányítás módja</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          keybinds: { ...prev.keybinds, lolMouseMode: true },
                        }))
                      }
                      className={`rounded-lg py-2 px-2 text-[11px] font-bold transition-colors ${
                        settings.keybinds.lolMouseMode
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-950 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      LoL (Jobb klikk)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          keybinds: { ...prev.keybinds, lolMouseMode: false },
                        }))
                      }
                      className={`rounded-lg py-2 px-2 text-[11px] font-bold transition-colors ${
                        !settings.keybinds.lolMouseMode
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-950 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      Klasszikus (Bal klikk)
                    </button>
                  </div>
                </div>

                <label className="rounded-xl bg-slate-900 border border-white/10 p-3.5 space-y-2 block">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-200">Kamera érzékenység</span>
                    <span className="font-mono text-amber-300 font-bold">
                      {Math.round(settings.keybinds.cameraSensitivity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={200}
                    value={Math.round(settings.keybinds.cameraSensitivity * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      onUpdateSettings((prev) => ({
                        ...prev,
                        keybinds: { ...prev.keybinds, cameraSensitivity: val },
                      }));
                    }}
                    className="w-full accent-amber-400"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs text-slate-400">
                  Kattints egy billentyűre az átállításhoz, majd nyomd le az új gombot (Esc = mégse).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {KEYBIND_LABELS.map(({ action, label }) => {
                    const isListening = capturingAction === action;
                    const code = settings.keybinds.bindings[action];
                    return (
                      <div
                        key={action}
                        className="flex items-center justify-between gap-2 rounded-xl bg-slate-900 border border-white/10 px-3 py-2"
                      >
                        <span className="text-xs font-medium text-slate-200 truncate">
                          {label}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSetCapturingAction(isListening ? null : action)}
                          className={`min-w-[82px] rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold transition-colors shrink-0 ${
                            isListening
                              ? 'bg-amber-400 text-slate-950 animate-pulse'
                              : 'bg-slate-800 border border-white/15 text-sky-300 hover:bg-slate-700'
                          }`}
                        >
                          {isListening ? 'Nyomj...' : formatKeyCode(code)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Admin Drawer */}
      {activeDrawer === 'admin' && (
        <div className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-24 sm:translate-y-0 w-[94vw] max-w-xl rounded-2xl bg-slate-950/95 border border-amber-400/40 p-4 text-white shadow-2xl max-h-[82dvh] overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h2 className="text-base font-bold text-amber-200 flex items-center gap-2">
                {selfPlayer.isAdmin ? (
                  <ShieldCheck className="h-4 w-4 text-amber-400" />
                ) : (
                  <Lock className="h-4 w-4 text-amber-400" />
                )}
                <span>Admin Rész</span>
              </h2>
              <p className="text-xs text-slate-400">
                {selfPlayer.isAdmin
                  ? `Admin jogosultság aktív · Szint: ${selfPlayer.level}/${MAX_PLAYER_LEVEL}`
                  : 'Add meg az adminisztrátori hozzáférési kódot a vezérlők feloldásához.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearAdminFeedback();
                onSetDrawer(null);
              }}
              aria-label="Admin rész bezárása"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {adminFeedback && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 ${
                adminFeedback.ok
                  ? 'border-emerald-400/40 bg-emerald-950/40 text-emerald-200'
                  : 'border-rose-400/40 bg-rose-950/40 text-rose-200'
              }`}
            >
              <span>{adminFeedback.message}</span>
              <button
                type="button"
                onClick={onClearAdminFeedback}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!selfPlayer.isAdmin ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!adminCodeInput.trim()) return;
                onAuthAdmin(adminCodeInput.trim());
              }}
              className="space-y-3 rounded-xl bg-slate-900 border border-white/10 p-4"
            >
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">Admin belépőkód</span>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={adminCodeInput}
                    onChange={(e) => setAdminCodeInput(e.target.value)}
                    placeholder="Add meg a kódot..."
                    className="flex-1 min-h-[42px] rounded-xl bg-slate-950 border border-white/15 px-3 font-mono text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-xl bg-amber-400 px-4 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    Feloldás
                  </button>
                </div>
              </label>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Level Controls */}
              <div className="rounded-xl bg-slate-900 border border-white/10 p-3.5 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Szintezés (1–200 · 5-szintes jutalmakkal)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'add_levels', amount: 1 })}
                    className="min-h-[36px] rounded-lg bg-slate-800 border border-white/10 px-2.5 text-xs font-bold text-white hover:bg-slate-700"
                  >
                    +1 Szint
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'add_levels', amount: 5 })}
                    className="min-h-[36px] rounded-lg bg-amber-500/20 border border-amber-400/40 px-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    +5 Szint
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'add_levels', amount: 25 })}
                    className="min-h-[36px] rounded-lg bg-amber-500/20 border border-amber-400/40 px-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    +25 Szint
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'set_level', level: MAX_PLAYER_LEVEL })}
                    className="min-h-[36px] rounded-lg bg-amber-400 px-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    Lv.200 MAX
                  </button>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="number"
                    min={1}
                    max={MAX_PLAYER_LEVEL}
                    value={adminLevelInput}
                    onChange={(e) => setAdminLevelInput(e.target.value)}
                    className="w-24 min-h-[36px] rounded-lg bg-slate-950 border border-white/15 px-2.5 font-mono text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onSendAdminCommand({
                        action: 'set_level',
                        level: Math.max(1, Math.min(MAX_PLAYER_LEVEL, Number(adminLevelInput) || 1)),
                      })
                    }
                    className="min-h-[36px] rounded-lg bg-sky-500 px-3 text-xs font-bold text-slate-950 hover:bg-sky-400"
                  >
                    Szint beállítása
                  </button>
                </div>
              </div>

              {/* Resources & Power Toggles */}
              <div className="rounded-xl bg-slate-900 border border-white/10 p-3.5 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
                  Erőforrások, Harc és Módok
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'add_gold', amount: 10000 })}
                    className="min-h-[38px] rounded-lg bg-slate-800 border border-amber-400/30 px-2.5 text-xs font-bold text-amber-300 hover:bg-slate-700"
                  >
                    +10 000 Arany
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'add_tickets', amount: 25 })}
                    className="min-h-[38px] rounded-lg bg-slate-800 border border-fuchsia-400/30 px-2.5 text-xs font-bold text-fuchsia-300 hover:bg-slate-700"
                  >
                    +25 Éterkristály
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'add_potions', amount: 10 })}
                    className="min-h-[38px] rounded-lg bg-slate-800 border border-emerald-400/30 px-2.5 text-xs font-bold text-emerald-300 hover:bg-slate-700"
                  >
                    +10 Ital
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'add_materials', amount: 20 })}
                    className="min-h-[38px] rounded-lg bg-slate-800 border border-orange-400/30 px-2.5 text-xs font-bold text-orange-300 hover:bg-slate-700"
                  >
                    +20 Nyersanyag
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'heal_full' })}
                    className="min-h-[38px] rounded-lg bg-slate-800 border border-sky-400/30 px-2.5 text-xs font-bold text-sky-300 hover:bg-slate-700"
                  >
                    Teljes Gyógyítás
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'give_mythic' })}
                    className="min-h-[38px] rounded-lg bg-slate-800 border border-rose-400/30 px-2.5 text-xs font-bold text-rose-300 hover:bg-slate-700"
                  >
                    Mitikus Tárgy
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'kill_nearby' })}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-rose-500/20 border border-rose-400/40 px-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/30"
                  >
                    <Skull className="h-3.5 w-3.5" />
                    <span>Közeli Szörnyek KI</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'toggle_god' })}
                    className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold transition-colors ${
                      selfPlayer.godMode
                        ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                        : 'border-white/15 bg-slate-950 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    Isten Mód (Halhatatlan + Végtelen MP): {selfPlayer.godMode ? 'BE' : 'KI'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'toggle_power' })}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                      selfPlayer.adminPower
                        ? 'border-rose-400 bg-rose-500 text-slate-950'
                        : 'border-white/15 bg-slate-950 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>Szuper Erő (+5000 ATK): {selfPlayer.adminPower ? 'BE' : 'KI'}</span>
                  </button>
                </div>
              </div>

              {/* Instant Admin Teleport */}
              <div className="rounded-xl bg-slate-900 border border-white/10 p-3.5 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Azonnali Admin Teleport (Zónák & Dungeonek)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSendAdminCommand({ action: 'teleport_zone', destinationId: 'town' })}
                    className="min-h-[34px] rounded-lg bg-slate-800 border border-white/10 px-2 text-[11px] font-semibold text-sky-300 hover:bg-slate-700"
                  >
                    Menedék (Város)
                  </button>
                  {DUNGEONS.map((dng) => (
                    <button
                      key={dng.id}
                      type="button"
                      onClick={() => onSendAdminCommand({ action: 'teleport_zone', destinationId: dng.id })}
                      className="min-h-[34px] rounded-lg bg-slate-800 border border-rose-400/25 px-2 text-[11px] font-semibold text-rose-200 hover:bg-slate-700 truncate"
                    >
                      {dng.name}
                    </button>
                  ))}
                  {WAYSTONE_DESTINATIONS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSendAdminCommand({ action: 'teleport_zone', destinationId: w.id })}
                      className="min-h-[34px] rounded-lg bg-slate-800 border border-white/10 px-2 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 truncate"
                    >
                      {w.zone}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Respawn Overlay on Death */}
      {selfPlayer.dead && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-slate-950 border border-rose-500/40 p-6 text-center text-white shadow-2xl">
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
            <h2 className="mt-3 text-xl font-bold">Elesettél a harcban</h2>
            <p className="mt-1.5 text-xs text-slate-400">
              A szellemed visszatérhet Éterbérc Menedékbe, ahol teljes életerővel éledsz újjá.
            </p>
            <button
              type="button"
              onClick={onRespawn}
              className="mt-5 w-full min-h-[48px] rounded-xl bg-emerald-500 text-sm font-bold text-slate-950 hover:bg-emerald-400"
            >
              Újjáéledés a Menedékben
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
