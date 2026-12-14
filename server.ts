import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  BOSS_SHRINES,
  CRAFT_BY_ID,
  DUNGEON_ARENA_RADIUS,
  DUNGEONS,
  GACHA_PITY_MYTHIC,
  GACHA_SINGLE_GOLD,
  GACHA_TEN_GOLD,
  GEAR_BY_ID,
  GEAR_CATALOG,
  HOUSE_FACILITIES,
  HOUSE_TIERS,
  HOUSING_ARENA_RADIUS,
  HOUSING_ARENA_X,
  HOUSING_ARENA_Z,
  MAX_GEAR_ENHANCE,
  MAX_GEAR_INVENTORY,
  MAX_PLAYER_LEVEL,
  MAX_SKILL_LEVEL,
  MATERIAL_BY_ID,
  MOB_TEMPLATES,
  MOUNT_BY_ID,
  PET_BY_ID,
  PLAYABLE_RADIUS,
  QUESTS,
  RARITY_META,
  RESOURCE_NODE_SPECS,
  SKILL_BY_ID,
  SKILL_LIBRARY,
  SKILL_TREE_BY_ID,
  SKILL_TREE_NODES,
  STORY_CHAPTERS,
  SUMMON_BOSS_BY_ID,
  SUMMONABLE_BOSSES,
  WAYSTONE_DESTINATIONS,
  WEAPON_TIERS,
  computeEquippedGearTotals,
  computeSkillTreeBonuses,
  createDefaultHousingState,
  getGearEnhanceCost,
  getGearSellValue,
  getMilestoneRewardForLevel,
  getScaledSkillStats,
  getSkillGoldUpgradeCost,
  getXpForNextLevel,
  groundHeightAt,
  HERO_CLASSES,
  isBossKind,
  zoneNameAt,
} from './src/shared/worldData.ts';
import type {
  AdminCommand,
  ChatEntry,
  ClientMessage,
  CombatEvent,
  DungeonDef,
  FacilityId,
  GachaPullEntry,
  GearInstance,
  GearRarity,
  HeroClassId,
  MobKind,
  NetMob,
  NetPlayer,
  NetResourceNode,
  NetShrineState,
  SavedHeroProfile,
  ServerMessage,
} from './src/shared/worldData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ADMIN_CODE = process.env.ADMIN_CODE || '22211';

const DATA_DIR = path.resolve(__dirname, 'data');
const SAVES_FILE = path.join(DATA_DIR, 'saves.json');

interface ServerMob extends NetMob {
  spawnX: number;
  spawnZ: number;
  respawnAt: number;
  targetPlayerId: string | null;
  patrolX: number;
  patrolZ: number;
  nextPatrolAt: number;
  summoned?: boolean;
  despawnAt?: number;
  slowedUntil?: number;
  atkOverride?: number;
  xpRewardOverride?: number;
  goldRewardOverride?: number;
  dropMaterialId?: string;
}

interface PlayerMeta {
  ws: WebSocket;
  cooldowns: Record<number, number>;
  lastHitTakenAt: number;
  lastTargetMobId: string | null;
  nextPetAttackAt: number;
  phoenixReadyAt: number;
  isAdmin: boolean;
  failedAdminAttempts: number;
  adminLockUntil: number;
}

const players = new Map<string, NetPlayer>();
const playerMetas = new Map<string, PlayerMeta>();
const mobs = new Map<string, ServerMob>();
const shrines = new Map<string, NetShrineState>();
const resourceNodes = new Map<string, NetResourceNode>();
const savedProfiles = new Map<string, SavedHeroProfile>();

function ensureDataDir(): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch {
    // ignore
  }
}

function loadSavesFromDisk(): void {
  ensureDataDir();
  try {
    if (!fs.existsSync(SAVES_FILE)) return;
    const raw = fs.readFileSync(SAVES_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const entry of parsed) {
        if (entry && typeof entry.saveId === 'string') {
          savedProfiles.set(entry.saveId, entry as SavedHeroProfile);
        }
      }
    }
  } catch (err) {
    console.error('Failed to read saves.json:', err);
  }
}

let flushInFlight = false;
let flushQueued = false;

function flushSavesToDisk(): void {
  if (flushInFlight) {
    flushQueued = true;
    return;
  }
  flushInFlight = true;
  const arr = Array.from(savedProfiles.values()).sort((a, b) => b.savedAt - a.savedAt);
  const payload = JSON.stringify(arr, null, 2);
  const tmp = `${SAVES_FILE}.tmp`;

  void (async () => {
    try {
      await fs.promises.mkdir(DATA_DIR, { recursive: true });
      await fs.promises.writeFile(tmp, payload, 'utf-8');
      await fs.promises.rename(tmp, SAVES_FILE);
    } catch (err) {
      console.error('Failed to persist saves.json:', err);
    } finally {
      flushInFlight = false;
      if (flushQueued) {
        flushQueued = false;
        flushSavesToDisk();
      }
    }
  })();
}

loadSavesFromDisk();

function extractSaveProfile(player: NetPlayer): SavedHeroProfile {
  const now = Date.now();
  player.savedAt = now;
  const profile: SavedHeroProfile = {
    saveId: player.saveId,
    name: player.name,
    heroClass: player.heroClass,
    level: player.level,
    xp: player.xp,
    gold: player.gold,
    gachaTickets: player.gachaTickets,
    gachaPity: player.gachaPity,
    weaponTier: player.weaponTier,
    hpPotions: player.hpPotions,
    mpPotions: player.mpPotions,
    gearInventory: player.gearInventory,
    equippedGear: player.equippedGear,
    equippedSkills: player.equippedSkills,
    skillLevels: player.skillLevels,
    skillTreeRanks: player.skillTreeRanks,
    skillPoints: player.skillPoints,
    kills: player.kills,
    claimedQuests: player.claimedQuests,
    storyChapterIndex: player.storyChapterIndex,
    storyProgress: player.storyProgress,
    materials: player.materials,
    ownedMounts: player.ownedMounts,
    activeMountId: player.activeMountId,
    mounted: player.mounted,
    ownedPets: player.ownedPets,
    activePetId: player.activePetId,
    housing: player.housing,
    discoveredZones: player.discoveredZones,
    lastMilestoneLevel: player.lastMilestoneLevel ?? 0,
    lastX: !player.activeDungeonId && !player.inHouse ? Math.round(player.x * 10) / 10 : 0,
    lastZ: !player.activeDungeonId && !player.inHouse ? Math.round(player.z * 10) / 10 : 4,
    savedAt: now,
  };
  savedProfiles.set(profile.saveId, profile);
  return profile;
}

for (const s of BOSS_SHRINES) {
  shrines.set(s.id, {
    id: s.id,
    activeMobId: null,
    cooldownUntil: 0,
  });
}

for (const rn of RESOURCE_NODE_SPECS) {
  resourceNodes.set(rn.id, {
    id: rn.id,
    name: rn.name,
    materialId: rn.materialId,
    x: rn.x,
    y: groundHeightAt(rn.x, rn.z),
    z: rn.z,
    colorHex: rn.colorHex,
    depletedUntil: 0,
  });
}

const chatHistory: ChatEntry[] = [
  {
    id: 'sys-init',
    sender: 'Éterbérc Krónika',
    text: 'Üdvözlünk Éterbérc 10000×10000-es világában! Fedezd fel a 14 zónát, 10 kazamatát, 12 oltárt (27 boss), a Házat, Hátasokat, Peteket és Skillfát!',
    system: true,
    timestamp: Date.now(),
  },
];

function createMobSpawns(): void {
  interface ZoneMobPack {
    kind: MobKind;
    name: string;
    level: number;
    hp: number;
    atk: number;
    xp: number;
    gold: number;
    cx: number;
    cz: number;
    spread: number;
    count: number;
    isBoss?: boolean;
    bodyTintHex?: string;
    accentHex?: string;
    visualScale?: number;
    dropMaterialId?: string;
  }

  const packs: ZoneMobPack[] = [
    // 1. Zöldellő Rét (Lv.1-12)
    { kind: 'goblin', name: 'Goblin Fosztogató', level: 2, hp: 75, atk: 9, xp: 45, gold: 18, cx: 44, cz: -10, spread: 24, count: 6, dropMaterialId: 'mat_iron' },
    { kind: 'goblin', name: 'Goblin Felderítő', level: 5, hp: 120, atk: 14, xp: 68, gold: 24, cx: 110, cz: -45, spread: 36, count: 6, bodyTintHex: '#3F6212', dropMaterialId: 'mat_iron' },
    { kind: 'shroom', name: 'Erdei Gombaszellem', level: 9, hp: 180, atk: 18, xp: 105, gold: 34, cx: 180, cz: 30, spread: 42, count: 5, dropMaterialId: 'mat_timber' },

    // 2. Smaragd Berek (Lv.12-25)
    { kind: 'shroom', name: 'Smaragd Spóralény', level: 15, hp: 320, atk: 24, xp: 190, gold: 56, cx: 380, cz: 60, spread: 60, count: 6, bodyTintHex: '#047857', accentHex: '#34D399', dropMaterialId: 'mat_timber' },
    { kind: 'wolf', name: 'Berek Vadászfarkasa', level: 21, hp: 480, atk: 31, xp: 290, gold: 82, cx: 520, cz: 170, spread: 65, count: 6, bodyTintHex: '#065F46', dropMaterialId: 'mat_timber' },

    // 3. Kristály-kanyon (Lv.25-40)
    { kind: 'golem', name: 'Kristály Gólem', level: 28, hp: 720, atk: 40, xp: 450, gold: 120, cx: -20, cz: 360, spread: 75, count: 6, dropMaterialId: 'mat_shard' },
    { kind: 'golem', name: 'Éter-kő Gólem', level: 36, hp: 1050, atk: 49, xp: 660, gold: 165, cx: 90, cz: 610, spread: 80, count: 6, bodyTintHex: '#0369A1', accentHex: '#38BDF8', dropMaterialId: 'mat_shard' },

    // 4. Árnyék-liget (Lv.40-55)
    { kind: 'wolf', name: 'Árnyékfarkas', level: 43, hp: 1450, atk: 58, xp: 940, gold: 225, cx: -390, cz: 110, spread: 80, count: 6, dropMaterialId: 'mat_shadowcloth' },
    { kind: 'void_stalker', name: 'Liget Árnydémona', level: 51, hp: 2000, atk: 70, xp: 1350, gold: 300, cx: -560, cz: 210, spread: 85, count: 5, bodyTintHex: '#4C1D95', dropMaterialId: 'mat_shadowcloth' },

    // 5. Északi Rúnaromok (Lv.55-72)
    { kind: 'crypt_guard', name: 'Rúnaőrző Harcos', level: 60, hp: 2800, atk: 84, xp: 1950, gold: 410, cx: -60, cz: -520, spread: 85, count: 6, bodyTintHex: '#3730A3', dropMaterialId: 'mat_rune' },
    { kind: 'golem', name: 'Ősi Rúna-kolosszus', level: 68, hp: 3700, atk: 98, xp: 2650, gold: 520, cx: 80, cz: -740, spread: 90, count: 5, bodyTintHex: '#4338CA', accentHex: '#818CF8', visualScale: 1.2, dropMaterialId: 'mat_rune' },

    // 6. Ködös Lápvidék (Lv.72-90)
    { kind: 'shroom', name: 'Lápi Mérgező Szellem', level: 77, hp: 4800, atk: 112, xp: 3500, gold: 650, cx: -1280, cz: 1180, spread: 110, count: 6, bodyTintHex: '#115E59', accentHex: '#2DD4BF', visualScale: 1.2, dropMaterialId: 'mat_shadowcloth' },
    { kind: 'wolf', name: 'Köd-predátor', level: 86, hp: 6200, atk: 128, xp: 4700, gold: 820, cx: -1460, cz: 1380, spread: 110, count: 5, bodyTintHex: '#134E4A', visualScale: 1.25, dropMaterialId: 'mat_shadowcloth' },

    // 7. Örök Tél Felföldje (Lv.90-108)
    { kind: 'golem', name: 'Gleccser Gólem', level: 95, hp: 8200, atk: 146, xp: 6400, gold: 1050, cx: -180, cz: -2520, spread: 140, count: 6, bodyTintHex: '#E0F2FE', accentHex: '#7DD3FC', visualScale: 1.25, dropMaterialId: 'mat_shard' },
    { kind: 'wolf', name: 'Hófarkas', level: 104, hp: 10500, atk: 165, xp: 8500, gold: 1320, cx: 40, cz: -2780, spread: 130, count: 5, bodyTintHex: '#CBD5E1', accentHex: '#38BDF8', dropMaterialId: 'mat_rune' },

    // 8. Keleti Tűzmező (Lv.108-126)
    { kind: 'void_stalker', name: 'Lángdémon', level: 114, hp: 13400, atk: 186, xp: 11200, gold: 1680, cx: 1580, cz: 60, spread: 130, count: 6, bodyTintHex: '#9A3412', accentHex: '#F97316', dropMaterialId: 'mat_firecore' },
    { kind: 'golem', name: 'Magma Gólem', level: 122, hp: 16800, atk: 208, xp: 14500, gold: 2100, cx: 1790, cz: 220, spread: 130, count: 5, bodyTintHex: '#450A0A', accentHex: '#FB923C', visualScale: 1.3, dropMaterialId: 'mat_firecore' },

    // 9. Napfény-sivatag (Lv.126-144)
    { kind: 'crypt_guard', name: 'Fáraó Aranyőre', level: 132, hp: 21000, atk: 232, xp: 18500, gold: 2600, cx: 2480, cz: 2420, spread: 150, count: 6, bodyTintHex: '#CA8A04', accentHex: '#FDE047', dropMaterialId: 'mat_rune' },
    { kind: 'wolf', name: 'Dűne-sakál', level: 140, hp: 25500, atk: 256, xp: 23000, gold: 3150, cx: 2660, cz: 2620, spread: 140, count: 5, bodyTintHex: '#B45309', accentHex: '#FBBF24', dropMaterialId: 'mat_dragonscale' },

    // 10. Sárkánybérc (Lv.144-162)
    { kind: 'dragonlord', name: 'Sárkányfióka Őrző', level: 150, hp: 32000, atk: 285, xp: 29000, gold: 3900, cx: -2360, cz: -2380, spread: 140, count: 5, isBoss: false, bodyTintHex: '#991B1B', accentHex: '#F97316', visualScale: 0.72, dropMaterialId: 'mat_dragonscale' },
    { kind: 'boss', name: 'Ősi Sárkányőrző', level: 158, hp: 58000, atk: 340, xp: 62000, gold: 7800, cx: -2540, cz: -2540, spread: 60, count: 2, isBoss: true, visualScale: 1.25, dropMaterialId: 'mat_dragonscale' },

    // 11. Obszidián Kráter (Lv.162-178)
    { kind: 'golem', name: 'Obszidián Pusztító', level: 168, hp: 45000, atk: 350, xp: 42000, gold: 5200, cx: 3580, cz: -580, spread: 140, count: 5, bodyTintHex: '#18181B', accentHex: '#F43F5E', visualScale: 1.4, dropMaterialId: 'mat_firecore' },
    { kind: 'void_stalker', name: 'Kráter-démon', level: 175, hp: 54000, atk: 382, xp: 52000, gold: 6100, cx: 3760, cz: -720, spread: 130, count: 5, bodyTintHex: '#7F1D1D', accentHex: '#FB7185', dropMaterialId: 'mat_mythic_essence' },

    // 12. Csillagfény-fennsík (Lv.178-190)
    { kind: 'titan', name: 'Asztrális Őr', level: 184, hp: 68000, atk: 420, xp: 68000, gold: 7800, cx: -200, cz: 3380, spread: 140, count: 5, isBoss: false, bodyTintHex: '#6B21A8', accentHex: '#E879F9', visualScale: 0.85, dropMaterialId: 'mat_shard' },

    // 13. Káosz-hasadék (Lv.190-200)
    { kind: 'void_stalker', name: 'Káosz-hírnök', level: 194, hp: 85000, atk: 470, xp: 88000, gold: 9800, cx: -3520, cz: 1020, spread: 140, count: 6, bodyTintHex: '#3B0764', accentHex: '#F43F5E', visualScale: 1.35, dropMaterialId: 'mat_mythic_essence' },
    { kind: 'dungeon_overlord', name: 'Végső Orom Sárkánya', level: 200, hp: 165000, atk: 590, xp: 240000, gold: 28000, cx: -3720, cz: 1180, spread: 40, count: 2, isBoss: true, bodyTintHex: '#0F172A', accentHex: '#FBBF24', visualScale: 1.45, dropMaterialId: 'mat_mythic_essence' },
  ];

  let mobIdx = 1;
  for (const pk of packs) {
    for (let i = 0; i < pk.count; i++) {
      const a = (i / Math.max(1, pk.count)) * Math.PI * 2 + mobIdx * 0.37;
      const r = 12 + ((i * 19) % Math.max(18, pk.spread));
      const rawX = pk.cx + Math.cos(a) * r;
      const rawZ = pk.cz + Math.sin(a) * r;
      const safe = clampToPlayable(rawX, rawZ, PLAYABLE_RADIUS - 25);
      const y = groundHeightAt(safe.x, safe.z);
      const id = `mob-${mobIdx++}`;
      mobs.set(id, {
        id,
        kind: pk.kind,
        name: pk.name,
        level: pk.level,
        x: safe.x,
        y,
        z: safe.z,
        rotY: Math.random() * Math.PI * 2,
        hp: pk.hp,
        maxHp: pk.hp,
        dead: false,
        lastAttackAt: 0,
        isBoss: Boolean(pk.isBoss),
        bodyTintHex: pk.bodyTintHex,
        accentHex: pk.accentHex,
        visualScale: pk.visualScale,
        dropMaterialId: pk.dropMaterialId,
        spawnX: safe.x,
        spawnZ: safe.z,
        respawnAt: 0,
        targetPlayerId: null,
        patrolX: safe.x,
        patrolZ: safe.z,
        nextPatrolAt: Date.now() + 2000 + mobIdx * 90,
        atkOverride: pk.atk,
        xpRewardOverride: pk.xp,
        goldRewardOverride: pk.gold,
      });
    }
  }

  // Spawn scaled mobs & bosses inside each of the 10 Instanced 3D Dungeon Arenas
  for (const dng of DUNGEONS) {
    for (let i = 0; i < dng.mobCount; i++) {
      const t = dng.mobCount > 1 ? i / (dng.mobCount - 1) : 0.5;
      const angle = Math.PI * (0.85 + t * 1.3);
      const dist = 10 + (i % 2) * 4.5;
      const mx = dng.x + Math.cos(angle) * dist;
      const mz = dng.z + Math.sin(angle) * dist;
      const tpl = MOB_TEMPLATES[dng.mobKind];
      const mobId = `${dng.id}-mob-${i + 1}`;
      mobs.set(mobId, {
        id: mobId,
        kind: dng.mobKind,
        name: tpl.name,
        level: dng.mobLevel,
        x: mx,
        y: 0,
        z: mz,
        rotY: Math.atan2(dng.x - mx, dng.z + 15 - mz),
        hp: dng.mobHp,
        maxHp: dng.mobHp,
        dead: false,
        lastAttackAt: 0,
        isBoss: false,
        dungeonId: dng.id,
        accentHex: dng.accentHex,
        spawnX: mx,
        spawnZ: mz,
        respawnAt: 0,
        targetPlayerId: null,
        patrolX: mx,
        patrolZ: mz,
        nextPatrolAt: Date.now() + 2500 + i * 350,
        atkOverride: dng.mobAtk,
        xpRewardOverride: dng.mobXp,
        goldRewardOverride: dng.mobGold,
        dropMaterialId: dng.dropMaterialId,
      });
    }

    const bx = dng.x;
    const bz = dng.z - 8;
    const bossId = `${dng.id}-boss`;
    mobs.set(bossId, {
      id: bossId,
      kind: dng.bossKind,
      name: dng.bossName,
      level: dng.bossLevel,
      x: bx,
      y: 0,
      z: bz,
      rotY: 0,
      hp: dng.bossHp,
      maxHp: dng.bossHp,
      dead: false,
      lastAttackAt: 0,
      isBoss: true,
      dungeonId: dng.id,
      accentHex: dng.accentHex,
      visualScale: 1.18,
      spawnX: bx,
      spawnZ: bz,
      respawnAt: 0,
      targetPlayerId: null,
      patrolX: bx,
      patrolZ: bz,
      nextPatrolAt: Date.now() + 4000,
      atkOverride: dng.bossAtk,
      xpRewardOverride: dng.bossXp,
      goldRewardOverride: dng.bossGold,
      dropMaterialId: dng.dropMaterialId,
    });
  }
}

createMobSpawns();

function broadcast(msg: ServerMessage): void {
  const payload = JSON.stringify(msg);
  for (const meta of playerMetas.values()) {
    if (meta.ws.readyState === WebSocket.OPEN) {
      meta.ws.send(payload);
    }
  }
}

function sendTo(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function pushChat(entry: ChatEntry): void {
  chatHistory.push(entry);
  if (chatHistory.length > 40) {
    chatHistory.shift();
  }
  broadcast({ type: 'chat:message', entry });
}

function emitCombatEvent(event: CombatEvent): void {
  broadcast({ type: 'combat:event', event });
}

function clampToPlayable(
  x: number,
  z: number,
  maxRadius = PLAYABLE_RADIUS
): { x: number; z: number } {
  const dist = Math.hypot(x, z);
  if (dist <= maxRadius) {
    return { x, z };
  }
  const scale = maxRadius / dist;
  return { x: x * scale, z: z * scale };
}

function clampToCircle(
  x: number,
  z: number,
  cx: number,
  cz: number,
  radius: number,
  margin = 1.2
): { x: number; z: number } {
  const dx = x - cx;
  const dz = z - cz;
  const maxR = Math.max(2, radius - margin);
  const dist = Math.hypot(dx, dz);
  if (dist <= maxR) {
    return { x, z };
  }
  const scale = maxR / dist;
  return { x: cx + dx * scale, z: cz + dz * scale };
}

function clampToDungeon(
  x: number,
  z: number,
  dng: DungeonDef,
  margin = 1.2
): { x: number; z: number } {
  return clampToCircle(x, z, dng.x, dng.z, dng.radius, margin);
}

function createGearOfRarity(rarity: GearRarity): GearInstance {
  const pool = GEAR_CATALOG.filter((g) => g.rarity === rarity);
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? GEAR_CATALOG[0];
  return {
    uid: `gear-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    templateId: chosen.id,
    enhanceLevel: 0,
  };
}

function getRewardMultipliers(player: NetPlayer) {
  const gearTotals = computeEquippedGearTotals(player.gearInventory, player.equippedGear);
  const tree = computeSkillTreeBonuses(player.skillTreeRanks);
  const houseTierDef = HOUSE_TIERS.find((h) => h.tier === player.housing.houseTier) ?? HOUSE_TIERS[0];
  const trophyLv = player.housing.facilities.trophy_hall || 0;
  const pet = player.activePetId ? PET_BY_ID[player.activePetId] : undefined;

  let xpMult = 1 + tree.xpBonusPct + houseTierDef.xpBonusPct / 100 + trophyLv * 0.05;
  let goldMult = 1 + tree.goldBonusPct + houseTierDef.goldBonusPct / 100 + trophyLv * 0.06;

  if (pet?.passiveBonus.xpPct) xpMult += pet.passiveBonus.xpPct;
  if (pet?.passiveBonus.goldPct) goldMult += pet.passiveBonus.goldPct;
  if (gearTotals.activeAbilities.includes('fortune_aura')) {
    xpMult += 0.25;
    goldMult += 0.3;
  }

  return { xpMult, goldMult };
}

function applyLevelUps(player: NetPlayer): void {
  const meta = playerMetas.get(player.id);
  while (player.level < MAX_PLAYER_LEVEL && player.xp >= player.xpToNext) {
    player.xp -= Math.max(1, player.xpToNext);
    player.level += 1;
    player.xpToNext = player.level >= MAX_PLAYER_LEVEL ? 0 : getXpForNextLevel(player.level);
    recomputePlayerStats(player, false);
    player.hp = player.maxHp;
    player.mp = player.maxMp;
    player.skillPoints += 1;

    emitCombatEvent({
      id: `lvl-${Date.now()}-${player.id}-${player.level}`,
      kind: 'levelup',
      x: player.x,
      y: player.y + 2.8,
      z: player.z,
      text: `SZINTLÉPÉS! (${player.level}. szint · +1 Képességpont)`,
      color: '#FBBF24',
      sourceId: player.id,
    });

    const ms = getMilestoneRewardForLevel(player.level);
    if (ms) {
      player.gold += ms.gold;
      player.gachaTickets += ms.tickets;
      player.hpPotions += ms.potions;
      player.mpPotions += ms.potions;
      player.skillPoints += ms.skillPoints;
      player.lastMilestoneLevel = player.level;

      let gearLabel = '';
      if (player.gearInventory.length < MAX_GEAR_INVENTORY) {
        const msGear = createGearOfRarity(ms.gearRarity);
        player.gearInventory.push(msGear);
        const tpl = GEAR_BY_ID[msGear.templateId];
        if (tpl) {
          gearLabel = ` · ${tpl.name}`;
        }
      }

      const summary = `+${ms.gold} Arany · +${ms.tickets} Éterkristály · +${ms.potions} Gyógy/Mana ital · +${ms.skillPoints} Pont${gearLabel}`;
      emitCombatEvent({
        id: `ms-${Date.now()}-${player.id}-${player.level}`,
        kind: 'loot',
        x: player.x,
        y: player.y + 3.4,
        z: player.z,
        text: `Lv.${player.level} MÉRFÖLDKŐ! ${summary}`,
        color: '#FBBF24',
        sourceId: player.id,
      });

      if (meta) {
        sendTo(meta.ws, {
          type: 'milestone:reward',
          level: player.level,
          summary,
        });
      }

      pushChat({
        id: `sys-ms-${Date.now()}-${player.id}-${player.level}`,
        sender: 'Éterbérc Krónika',
        text: `${player.name} elérte a(z) ${player.level}. mérföldkő szintet! Jutalom: ${summary}`,
        system: true,
        timestamp: Date.now(),
      });
    } else if (player.level % 10 === 0 || player.level <= 10 || player.level === MAX_PLAYER_LEVEL) {
      pushChat({
        id: `sys-lvl-${Date.now()}-${player.id}-${player.level}`,
        sender: 'Éterbérc Krónika',
        text: `${player.name} elérte a(z) ${player.level}. szintet!`,
        system: true,
        timestamp: Date.now(),
      });
    }
  }

  if (player.level >= MAX_PLAYER_LEVEL) {
    player.level = MAX_PLAYER_LEVEL;
    player.xp = 0;
    player.xpToNext = 0;
  }
}

function grantRewards(
  player: NetPlayer,
  baseXpGain: number,
  baseGoldGain: number,
  mobKind?: MobKind,
  guaranteedPotions = false,
  dropMaterialId?: string
): { xpGain: number; goldGain: number } {
  const { xpMult, goldMult } = getRewardMultipliers(player);
  const xpGain = Math.round(baseXpGain * xpMult);
  const goldGain = Math.round(baseGoldGain * goldMult);

  if (player.level < MAX_PLAYER_LEVEL) {
    player.xp += xpGain;
  }
  player.gold += goldGain;

  if (mobKind) {
    player.kills[mobKind] = (player.kills[mobKind] || 0) + 1;
    player.storyProgress.kills += 1;

    if (dropMaterialId && MATERIAL_BY_ID[dropMaterialId]) {
      const chance = guaranteedPotions ? 1.0 : 0.42;
      if (Math.random() < chance) {
        const qty = guaranteedPotions ? 2 : 1;
        player.materials[dropMaterialId] = (player.materials[dropMaterialId] || 0) + qty;
        emitCombatEvent({
          id: `mat-${Date.now()}-${Math.random()}`,
          kind: 'loot',
          x: player.x,
          y: player.y + 2.9,
          z: player.z,
          text: `+${qty} ${MATERIAL_BY_ID[dropMaterialId].name}`,
          color: MATERIAL_BY_ID[dropMaterialId].colorHex,
        });
      }
    }

    if (guaranteedPotions) {
      player.hpPotions += 1;
      player.mpPotions += 1;
      player.gachaTickets += 1;
      emitCombatEvent({
        id: `evt-${Date.now()}-${Math.random()}`,
        kind: 'loot',
        x: player.x,
        y: player.y + 2.5,
        z: player.z,
        text: '+1 Gyógyital · +1 Mana ital · +1 Éterkristály',
        color: '#34C759',
      });
    } else if (Math.random() < 0.35) {
      if (Math.random() < 0.65) {
        player.hpPotions += 1;
        emitCombatEvent({
          id: `evt-${Date.now()}-${Math.random()}`,
          kind: 'loot',
          x: player.x,
          y: player.y + 2.4,
          z: player.z,
          text: '+1 Gyógyital',
          color: '#34C759',
        });
      } else {
        player.mpPotions += 1;
        emitCombatEvent({
          id: `evt-${Date.now()}-${Math.random()}`,
          kind: 'loot',
          x: player.x,
          y: player.y + 2.4,
          z: player.z,
          text: '+1 Mana ital',
          color: '#38BDF8',
        });
      }
    }
  }

  applyLevelUps(player);
  return { xpGain, goldGain };
}

function recomputePlayerStats(player: NetPlayer, healIncrease = true): void {
  const cfg = HERO_CLASSES[player.heroClass];
  const prevMaxHp = player.maxHp;
  const prevMaxMp = player.maxMp;
  const gearTotals = computeEquippedGearTotals(player.gearInventory, player.equippedGear);
  const tree = computeSkillTreeBonuses(player.skillTreeRanks);
  const alchLv = player.housing?.facilities?.alchemy || 0;
  const pet = player.activePetId ? PET_BY_ID[player.activePetId] : undefined;

  const baseHp = cfg.baseHp + (player.level - 1) * 32 + gearTotals.hpBonus + (pet?.passiveBonus.hpFlat || 0);
  const baseMp = cfg.baseMp + (player.level - 1) * 16 + gearTotals.mpBonus;

  player.maxHp = Math.round(baseHp * (1 + tree.hpPct + alchLv * 0.05));
  player.maxMp = Math.round(baseMp * (1 + tree.mpPct + alchLv * 0.05));
  player.weaponTier = Math.max(1, Math.min(5, Math.max(player.weaponTier, gearTotals.weaponTier)));

  if (healIncrease) {
    if (player.maxHp > prevMaxHp) {
      player.hp = Math.min(player.maxHp, player.hp + (player.maxHp - prevMaxHp));
    }
    if (player.maxMp > prevMaxMp) {
      player.mp = Math.min(player.maxMp, player.mp + (player.maxMp - prevMaxMp));
    }
  }
  player.hp = Math.min(player.maxHp, player.hp);
  player.mp = Math.min(player.maxMp, player.mp);
}

function rollGachaGear(player: NetPlayer, forceMinEpic = false): GearInstance {
  player.gachaPity += 1;
  let rarity: GearRarity = 'common';
  if (player.gachaPity >= GACHA_PITY_MYTHIC) {
    rarity = 'mythic';
    player.gachaPity = 0;
  } else {
    const r = Math.random();
    if (r < 0.025) {
      rarity = 'mythic';
      player.gachaPity = 0;
    } else if (r < 0.11 || (player.gachaPity > 0 && player.gachaPity % 25 === 0)) {
      rarity = 'legendary';
    } else if (r < 0.34 || forceMinEpic) {
      rarity = 'epic';
    } else if (r < 0.74) {
      rarity = 'rare';
    } else {
      rarity = 'common';
    }
  }

  return createGearOfRarity(rarity);
}

function getPlayerAtk(player: NetPlayer): number {
  const cls = HERO_CLASSES[player.heroClass];
  const weapon = WEAPON_TIERS.find((w) => w.tier === player.weaponTier) ?? WEAPON_TIERS[0];
  const gearTotals = computeEquippedGearTotals(player.gearInventory, player.equippedGear);
  const tree = computeSkillTreeBonuses(player.skillTreeRanks);
  const smithyLv = player.housing?.facilities?.smithy || 0;
  const pet = player.activePetId ? PET_BY_ID[player.activePetId] : undefined;

  const flatBase =
    cls.baseAtk +
    (player.level - 1) * 6.5 +
    weapon.bonusAtk +
    gearTotals.atkBonus +
    (pet?.passiveBonus.atkFlat || 0) +
    (player.adminPower ? 5000 : 0);

  const mult = (1 + tree.atkPct + smithyLv * 0.04) * (player.shieldUntil && player.shieldUntil > Date.now() ? 1.25 : 1);
  return Math.round(flatBase * mult);
}

function getPlayerCdrPct(player: NetPlayer): number {
  const gearTotals = computeEquippedGearTotals(player.gearInventory, player.equippedGear);
  const tree = computeSkillTreeBonuses(player.skillTreeRanks);
  const wellLv = player.housing?.facilities?.aether_well || 0;
  let cdr = tree.cdrPct + wellLv * 0.025;
  if (gearTotals.activeAbilities.includes('chrono_cdr')) cdr += 0.2;
  return Math.min(0.6, cdr);
}

function processMobDefeat(player: NetPlayer, mob: ServerMob, now: number): void {
  mob.dead = true;
  mob.targetPlayerId = null;
  const tpl = MOB_TEMPLATES[mob.kind];
  const bossMob = Boolean(mob.isBoss || isBossKind(mob.kind));
  const xpReward = mob.xpRewardOverride ?? tpl.xpReward;
  const goldReward = mob.goldRewardOverride ?? tpl.goldReward;
  const granted = grantRewards(player, xpReward, goldReward, mob.kind, bossMob, mob.dropMaterialId);

  // Assist rewards to nearby teammates
  if (bossMob) {
    for (const ally of players.values()) {
      if (ally.id === player.id || ally.dead) continue;
      if ((ally.activeDungeonId ?? null) !== (mob.dungeonId ?? null)) continue;
      if (ally.inHouse) continue;
      if (Math.hypot(ally.x - mob.x, ally.z - mob.z) <= 30) {
        grantRewards(
          ally,
          Math.round(xpReward * 0.65),
          Math.round(goldReward * 0.65),
          mob.kind,
          true,
          mob.dropMaterialId
        );
      }
    }
  }

  emitCombatEvent({
    id: `xp-${now}-${mob.id}`,
    kind: 'loot',
    x: mob.x,
    y: mob.y + 1.8,
    z: mob.z,
    text: `+${granted.xpGain} XP · +${granted.goldGain} Arany`,
    color: '#FBBF24',
  });

  if (mob.dungeonId && bossMob) {
    const dng = DUNGEONS.find((d) => d.id === mob.dungeonId);
    if (dng) {
      player.storyProgress.dungeonClears += 1;
      player.gachaTickets += dng.ticketReward;
      let bonusLootText = `+${dng.ticketReward} Éterkristály`;
      if (player.gearInventory.length < MAX_GEAR_INVENTORY) {
        const droppedGear = createGearOfRarity(dng.dropRarity);
        player.gearInventory.push(droppedGear);
        const dtpl = GEAR_BY_ID[droppedGear.templateId];
        if (dtpl) bonusLootText += ` · ${dtpl.name}`;
      }
      emitCombatEvent({
        id: `dngloot-${now}-${mob.id}`,
        kind: 'loot',
        x: player.x,
        y: player.y + 3.0,
        z: player.z,
        text: `DUNGEON TISZTÍTVA! ${bonusLootText}`,
        color: '#C084FC',
      });
      pushChat({
        id: `sys-dng-${now}-${mob.id}`,
        sender: 'Éterbérc Krónika',
        text: `${player.name} legyőzte a kazamata főellenséget (${mob.name})! Jutalom: ${bonusLootText}`,
        system: true,
        timestamp: now,
      });
    }
  }

  if (mob.summoned && mob.shrineId) {
    player.storyProgress.summonedBossKills += 1;
    const shrine = shrines.get(mob.shrineId);
    const summonOpt = mob.bossOptionId ? SUMMON_BOSS_BY_ID[mob.bossOptionId] : undefined;
    if (shrine) {
      shrine.activeMobId = null;
      shrine.cooldownUntil = now + (summonOpt?.cooldownSec ?? 25) * 1000;
    }
    mobs.delete(mob.id);
    pushChat({
      id: `sys-bosskill-${now}-${mob.id}`,
      sender: 'Éterbérc Krónika',
      text: `${player.name} legyőzte a megidézett főellenséget: ${mob.name}!`,
      system: true,
      timestamp: now,
    });
  } else if (mob.dungeonId) {
    mob.respawnAt = now + (bossMob ? 18000 : 9000);
  } else {
    mob.respawnAt = now + (bossMob ? 24000 : 10000);
  }
}

function handleSkillCast(
  player: NetPlayer,
  meta: PlayerMeta,
  slot: 1 | 2 | 3 | 4,
  targetMobId?: string
): void {
  if (player.dead || player.inHouse) return;
  const cls = HERO_CLASSES[player.heroClass];
  const skillId = player.equippedSkills[slot - 1];
  const skill = SKILL_BY_ID[skillId];
  if (!skill) return;

  const gearTotals = computeEquippedGearTotals(player.gearInventory, player.equippedGear);
  const tree = computeSkillTreeBonuses(player.skillTreeRanks);
  const pet = player.activePetId ? PET_BY_ID[player.activePetId] : undefined;
  const skillLevel = player.skillLevels[skill.id] ?? 1;
  const scaled = getScaledSkillStats(skill, skillLevel, getPlayerCdrPct(player));

  const now = Date.now();
  const readyAt = meta.cooldowns[slot] || 0;
  if (now < readyAt) return;

  const freeManaProc =
    scaled.manaCost > 0 &&
    gearTotals.activeAbilities.includes('starlight_overload') &&
    Math.random() < 0.3;

  if (!player.godMode && !freeManaProc && player.mp < scaled.manaCost) return;

  meta.cooldowns[slot] = now + scaled.cooldownSec * 1000;
  if (!player.godMode) {
    if (freeManaProc) {
      player.mp = Math.min(player.maxMp, player.mp + 15);
      emitCombatEvent({
        id: `sl-${now}-${player.id}`,
        kind: 'heal',
        x: player.x,
        y: player.y + 2.4,
        z: player.z,
        text: 'Csillagkitörés! +15 MP',
        color: '#C084FC',
      });
    } else {
      player.mp = Math.max(0, player.mp - scaled.manaCost);
    }
  }
  player.lastSkillAt = now;
  player.lastSkillSlot = slot;

  if (skill.kind === 'heal') {
    const healAmount = Math.round(player.maxHp * scaled.powerMultiplier);
    player.hp = Math.min(player.maxHp, player.hp + healAmount);
    emitCombatEvent({
      id: `heal-${now}-${player.id}`,
      kind: 'heal',
      x: player.x,
      y: player.y + 2.2,
      z: player.z,
      value: healAmount,
      text: `+${healAmount} ÉP`,
      color: skill.accentHex,
      sourceId: player.id,
      skillSlot: slot,
      skillId: skill.id,
      heroClass: player.heroClass,
    });
    return;
  }

  if (skill.kind === 'buff') {
    player.shieldUntil = now + scaled.buffDurationMs;
    if (skill.id === 'battle_cry') {
      const smallHeal = Math.round(player.maxHp * 0.14);
      player.hp = Math.min(player.maxHp, player.hp + smallHeal);
    }
    emitCombatEvent({
      id: `buff-${now}-${player.id}`,
      kind: 'skill',
      x: player.x,
      y: player.y + 2.3,
      z: player.z,
      text: `${skill.name} (${Math.round(scaled.buffDurationMs / 1000)} mp)`,
      color: skill.accentHex,
      sourceId: player.id,
      skillSlot: slot,
      skillId: skill.id,
      heroClass: player.heroClass,
    });
    return;
  }

  const playerRealmId = player.activeDungeonId ?? null;
  const hitMobs: ServerMob[] = [];

  if (skill.kind === 'aoe' || skill.kind === 'meteor' || skill.kind === 'chain') {
    let centerX = player.x;
    let centerZ = player.z;
    let primaryTarget: ServerMob | null = null;
    if (skill.centeredOnTarget) {
      if (targetMobId) {
        const t = mobs.get(targetMobId);
        if (t && !t.dead && (t.dungeonId ?? null) === playerRealmId && Math.hypot(t.x - player.x, t.z - player.z) <= skill.range + 2.5) {
          primaryTarget = t;
        }
      }
      if (!primaryTarget) {
        let bestDist = Infinity;
        for (const m of mobs.values()) {
          if (m.dead || (m.dungeonId ?? null) !== playerRealmId) continue;
          const d = Math.hypot(m.x - player.x, m.z - player.z);
          if (d <= skill.range + 1.5 && d < bestDist) {
            bestDist = d;
            primaryTarget = m;
          }
        }
      }
      if (primaryTarget) {
        centerX = primaryTarget.x;
        centerZ = primaryTarget.z;
      }
    }
    const aoeRadius = skill.aoeRadius ?? 6.2;
    for (const mob of mobs.values()) {
      if (mob.dead || (mob.dungeonId ?? null) !== playerRealmId) continue;
      if (Math.hypot(mob.x - centerX, mob.z - centerZ) <= aoeRadius) {
        hitMobs.push(mob);
      }
    }
    if (primaryTarget && !hitMobs.includes(primaryTarget)) {
      hitMobs.unshift(primaryTarget);
    }
    if (skill.kind === 'chain' && hitMobs.length > 4) {
      hitMobs.length = 4;
    }
  } else {
    let chosen: ServerMob | null = null;
    if (targetMobId) {
      const m = mobs.get(targetMobId);
      if (m && !m.dead && (m.dungeonId ?? null) === playerRealmId && Math.hypot(m.x - player.x, m.z - player.z) <= skill.range + 1.8) {
        chosen = m;
      }
    }
    if (!chosen) {
      let bestDist = Infinity;
      for (const m of mobs.values()) {
        if (m.dead || (m.dungeonId ?? null) !== playerRealmId) continue;
        const d = Math.hypot(m.x - player.x, m.z - player.z);
        if (d <= skill.range && d < bestDist) {
          bestDist = d;
          chosen = m;
        }
      }
    }
    if (chosen) {
      hitMobs.push(chosen);
    }
  }

  if (hitMobs[0]) {
    meta.lastTargetMobId = hitMobs[0].id;
  }

  emitCombatEvent({
    id: `skl-${now}-${player.id}`,
    kind: 'skill',
    x: player.x,
    y: player.y + 1.4,
    z: player.z,
    text: skill.name,
    color: skill.accentHex,
    sourceId: player.id,
    targetId: hitMobs[0]?.id,
    skillSlot: slot,
    skillId: skill.id,
    heroClass: player.heroClass,
  });

  const baseAtk = getPlayerAtk(player);
  let totalLifesteal = 0;
  let anyCrit = false;

  for (const mob of hitMobs) {
    const variance = 0.92 + Math.random() * 0.2;
    const baseCrit = cls.critBonus + gearTotals.critPct + tree.critPct + (pet?.passiveBonus.critPct || 0);
    const critChance = skill.kind === 'crit_strike' ? Math.min(0.92, baseCrit * 2.0) : Math.min(0.85, baseCrit);
    const isCrit = player.adminPower || Math.random() < critChance;
    if (isCrit) anyCrit = true;

    let critMult = (skill.kind === 'crit_strike' ? 1.8 : 1.55) + tree.critDmgPct;
    if (gearTotals.activeAbilities.includes('executioner_crit')) {
      critMult += 0.25;
    }

    const bossMob = Boolean(mob.isBoss || isBossKind(mob.kind));
    let situationalMult = 1.0;
    if (bossMob) {
      situationalMult += tree.bossDmgPct + (pet?.passiveBonus.bossDmgPct || 0);
      if (gearTotals.activeAbilities.includes('dragon_slayer')) situationalMult += 0.35;
    }
    if (gearTotals.activeAbilities.includes('executioner_crit') && mob.hp < mob.maxHp * 0.4) {
      situationalMult += 0.32;
    }

    let dmg = Math.max(
      1,
      Math.round(baseAtk * scaled.powerMultiplier * variance * (isCrit ? critMult : 1) * situationalMult)
    );

    // Legendary Ether Echo proc
    if (gearTotals.activeAbilities.includes('ether_echo') && Math.random() < 0.28) {
      dmg = Math.round(dmg * 1.6);
      emitCombatEvent({
        id: `echo-${now}-${mob.id}-${Math.random()}`,
        kind: 'skill',
        x: mob.x,
        y: mob.y + 2.8,
        z: mob.z,
        text: 'Éteri Visszhang!',
        color: '#2DD4BF',
      });
    }

    mob.hp = Math.max(0, mob.hp - dmg);
    mob.targetPlayerId = player.id;
    if (mob.summoned) {
      mob.despawnAt = now + 95000;
    }
    if (skill.id === 'frost_lance' || skill.id === 'frost_prison') {
      mob.slowedUntil = now + 4200;
    }
    if (skill.kind === 'lifesteal') {
      totalLifesteal += Math.round(dmg * 0.42);
    }
    if (tree.lifestealPct > 0) {
      totalLifesteal += Math.round(dmg * tree.lifestealPct);
    }
    if (gearTotals.activeAbilities.includes('vampire_drain')) {
      totalLifesteal += Math.round(dmg * 0.1);
    }

    emitCombatEvent({
      id: `dmg-${now}-${mob.id}-${Math.random()}`,
      kind: 'damage',
      x: mob.x,
      y: mob.y + (bossMob ? 4.2 : 2.3),
      z: mob.z,
      value: dmg,
      text: isCrit ? `${dmg}! KRIT` : `-${dmg}`,
      color: isCrit ? '#F59E0B' : '#FFFFFF',
      sourceId: player.id,
      targetId: mob.id,
    });

    if (mob.hp <= 0) {
      processMobDefeat(player, mob, now);
    }
  }

  // Legendary Weapon Procs: Chain Lightning & Ember Blast
  if (hitMobs.length > 0 && gearTotals.activeAbilities.includes('chain_lightning_proc') && Math.random() < 0.35) {
    const anchor = hitMobs[0];
    let arcs = 0;
    for (const m of mobs.values()) {
      if (arcs >= 2) break;
      if (m.dead || (m.dungeonId ?? null) !== playerRealmId || m.id === anchor.id) continue;
      if (Math.hypot(m.x - anchor.x, m.z - anchor.z) <= 10) {
        arcs += 1;
        const procDmg = Math.max(1, Math.round(baseAtk * 0.45));
        m.hp = Math.max(0, m.hp - procDmg);
        m.targetPlayerId = player.id;
        emitCombatEvent({
          id: `clproc-${now}-${m.id}-${Math.random()}`,
          kind: 'damage',
          x: m.x,
          y: m.y + 2.4,
          z: m.z,
          value: procDmg,
          text: `⚡ -${procDmg}`,
          color: '#38BDF8',
          sourceId: player.id,
          targetId: m.id,
        });
        if (m.hp <= 0) processMobDefeat(player, m, now);
      }
    }
  }

  if (anyCrit && hitMobs.length > 0 && gearTotals.activeAbilities.includes('ember_blast_proc')) {
    const anchor = hitMobs[0];
    emitCombatEvent({
      id: `embproc-${now}-${player.id}`,
      kind: 'summon',
      x: anchor.x,
      y: anchor.y + 1.2,
      z: anchor.z,
      text: 'Lángpöröly Robbanás!',
      color: '#F97316',
    });
    for (const m of mobs.values()) {
      if (m.dead || (m.dungeonId ?? null) !== playerRealmId) continue;
      if (Math.hypot(m.x - anchor.x, m.z - anchor.z) <= 5.5) {
        const procDmg = Math.max(1, Math.round(baseAtk * 0.55));
        m.hp = Math.max(0, m.hp - procDmg);
        emitCombatEvent({
          id: `emdm-${now}-${m.id}-${Math.random()}`,
          kind: 'damage',
          x: m.x,
          y: m.y + 2.2,
          z: m.z,
          value: procDmg,
          text: `🔥 -${procDmg}`,
          color: '#F97316',
          sourceId: player.id,
          targetId: m.id,
        });
        if (m.hp <= 0) processMobDefeat(player, m, now);
      }
    }
  }

  if (totalLifesteal > 0) {
    player.hp = Math.min(player.maxHp, player.hp + totalLifesteal);
    emitCombatEvent({
      id: `ls-${now}-${player.id}`,
      kind: 'heal',
      x: player.x,
      y: player.y + 2.3,
      z: player.z,
      value: totalLifesteal,
      text: `+${totalLifesteal} ÉP`,
      color: '#4ADE80',
      sourceId: player.id,
    });
  }
}

// 10 Hz Authoritative Simulation Tick
const TICK_MS = 100;
let lastDiskFlushAt = Date.now();
let tickSeq = 0;
let resourceNodesDirty = true;

function buildTickForPlayer(player: NetPlayer, includeResources: boolean): ServerMessage {
  const inHouse = Boolean(player.inHouse);
  const realmId = player.activeDungeonId ?? null;
  const filteredMobs: NetMob[] = [];

  if (!inHouse) {
    for (const mob of mobs.values()) {
      if ((mob.dungeonId ?? null) !== realmId) continue;
      if (realmId !== null) {
        filteredMobs.push(mob);
        continue;
      }
      if (mob.summoned || Math.hypot(mob.x - player.x, mob.z - player.z) <= 260) {
        filteredMobs.push(mob);
      }
    }
  }

  return {
    type: 'world:tick',
    players: Array.from(players.values()),
    mobs: filteredMobs,
    shrines: Array.from(shrines.values()),
    ...(includeResources ? { resourceNodes: Array.from(resourceNodes.values()) } : {}),
  };
}

setInterval(() => {
  const now = Date.now();
  const dt = TICK_MS / 1000;
  tickSeq += 1;

  // Resource node respawns
  for (const rn of resourceNodes.values()) {
    if (rn.depletedUntil > 0 && now >= rn.depletedUntil) {
      rn.depletedUntil = 0;
      resourceNodesDirty = true;
    }
  }

  // Player passive regeneration & Combat Pet Companion Attacks
  for (const player of players.values()) {
    if (player.dead) continue;
    const meta = playerMetas.get(player.id);
    if (player.godMode) {
      player.hp = player.maxHp;
      player.mp = player.maxMp;
    } else {
      const inTown = !player.activeDungeonId && !player.inHouse && Math.hypot(player.x, player.z) <= 20;
      const inHouse = player.inHouse;
      const outOfCombat = !meta || now - meta.lastHitTakenAt > 4500;
      const gearTotals = computeEquippedGearTotals(player.gearInventory, player.equippedGear);
      const houseTierDef = HOUSE_TIERS.find((h) => h.tier === player.housing.houseTier) ?? HOUSE_TIERS[0];
      const houseMult = 1 + houseTierDef.regenBonusPct / 100;
      const bulwarkMult = gearTotals.activeAbilities.includes('titan_bulwark') ? 2.0 : 1.0;

      if (inTown || inHouse || outOfCombat) {
        const hpRegen = (inTown || inHouse ? player.maxHp * 0.1 * houseMult : player.maxHp * 0.02 * bulwarkMult) * dt;
        const mpRegen = (inTown || inHouse ? player.maxMp * 0.16 * houseMult : player.maxMp * 0.04) * dt;
        player.hp = Math.min(player.maxHp, Math.round((player.hp + hpRegen) * 10) / 10);
        player.mp = Math.min(player.maxMp, Math.round((player.mp + mpRegen) * 10) / 10);
      }
    }

    // Active Combat Pet Auto-Attack
    if (player.activePetId && !player.inHouse && meta && now >= meta.nextPetAttackAt) {
      const pet = PET_BY_ID[player.activePetId];
      const inSafeSanctuary = !player.activeDungeonId && Math.hypot(player.x, player.z) <= 19;
      if (pet && !inSafeSanctuary) {
        const realmId = player.activeDungeonId ?? null;
        let petTarget: ServerMob | undefined;
        if (meta.lastTargetMobId) {
          const cand = mobs.get(meta.lastTargetMobId);
          if (cand && !cand.dead && (cand.dungeonId ?? null) === realmId && Math.hypot(cand.x - player.x, cand.z - player.z) <= 16) {
            petTarget = cand;
          }
        }
        if (!petTarget) {
          let bestDist = 13.5;
          for (const m of mobs.values()) {
            if (m.dead || (m.dungeonId ?? null) !== realmId) continue;
            const d = Math.hypot(m.x - player.x, m.z - player.z);
            if (d < bestDist) {
              bestDist = d;
              petTarget = m;
            }
          }
        }
        if (petTarget) {
          meta.nextPetAttackAt = now + pet.attackCooldownMs;
          const stableLv = player.housing?.facilities?.beast_stable || 0;
          const petDmg = Math.max(2, Math.round(getPlayerAtk(player) * pet.atkRatio * (1 + stableLv * 0.06)));
          petTarget.hp = Math.max(0, petTarget.hp - petDmg);
          if (!petTarget.targetPlayerId) petTarget.targetPlayerId = player.id;
          emitCombatEvent({
            id: `pet-${now}-${player.id}-${Math.random()}`,
            kind: 'damage',
            x: petTarget.x,
            y: petTarget.y + 2.0,
            z: petTarget.z,
            value: petDmg,
            text: `🐾 -${petDmg}`,
            color: pet.accentHex,
            sourceId: player.id,
            targetId: petTarget.id,
          });
          if (petTarget.hp <= 0) {
            processMobDefeat(player, petTarget, now);
          }
        }
      }
    }
  }

  // Mob AI, Summoned Boss Expiration & Respawns
  for (const mob of Array.from(mobs.values())) {
    const tpl = MOB_TEMPLATES[mob.kind];
    const mobDungeon = mob.dungeonId
      ? DUNGEONS.find((d) => d.id === mob.dungeonId) ?? null
      : null;

    if (mob.summoned && mob.despawnAt && now >= mob.despawnAt && !mob.targetPlayerId) {
      if (mob.shrineId) {
        const shrine = shrines.get(mob.shrineId);
        if (shrine && shrine.activeMobId === mob.id) {
          shrine.activeMobId = null;
          shrine.cooldownUntil = now + 8000;
        }
      }
      mobs.delete(mob.id);
      continue;
    }

    if (mob.dead) {
      if (!mob.summoned && now >= mob.respawnAt) {
        mob.dead = false;
        mob.hp = mob.maxHp;
        mob.x = mob.spawnX;
        mob.z = mob.spawnZ;
        mob.y = groundHeightAt(mob.x, mob.z);
        mob.targetPlayerId = null;
      }
      continue;
    }

    let target: NetPlayer | null = null;
    if (mob.targetPlayerId) {
      const candidate = players.get(mob.targetPlayerId);
      const sameRealm = candidate
        ? !candidate.inHouse && (candidate.activeDungeonId ?? null) === (mob.dungeonId ?? null)
        : false;
      const distFromSpawn = candidate
        ? Math.hypot(candidate.x - mob.spawnX, candidate.z - mob.spawnZ)
        : Infinity;
      const inTown = candidate
        ? !candidate.activeDungeonId && Math.hypot(candidate.x, candidate.z) <= 19.5
        : true;
      const leashRange = mobDungeon
        ? DUNGEON_ARENA_RADIUS * 2
        : mob.summoned || isBossKind(mob.kind)
        ? 45
        : 32;
      if (candidate && !candidate.dead && sameRealm && !inTown && distFromSpawn <= leashRange) {
        target = candidate;
      } else {
        mob.targetPlayerId = null;
      }
    }

    if (!target) {
      let bestDist = tpl.aggroRadius;
      for (const p of players.values()) {
        if (p.dead || p.inHouse) continue;
        if ((p.activeDungeonId ?? null) !== (mob.dungeonId ?? null)) continue;
        if (!p.activeDungeonId && Math.hypot(p.x, p.z) <= 19.5) continue;
        const d = Math.hypot(p.x - mob.x, p.z - mob.z);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }
      if (target) {
        mob.targetPlayerId = target.id;
      }
    }

    if (target) {
      const dx = target.x - mob.x;
      const dz = target.z - mob.z;
      const dist = Math.hypot(dx, dz);
      mob.rotY = Math.atan2(dx, dz);
      if (mob.summoned) {
        mob.despawnAt = now + 95000;
      }

      if (dist > tpl.attackRange) {
        const slowFactor = mob.slowedUntil && now < mob.slowedUntil ? 0.5 : 1;
        const step = Math.min(dist - tpl.attackRange * 0.85, tpl.speed * slowFactor * dt);
        const nx = mob.x + (dx / dist) * step;
        const nz = mob.z + (dz / dist) * step;
        const nextPos = mobDungeon
          ? clampToDungeon(nx, nz, mobDungeon, 1.5)
          : clampToPlayable(nx, nz, PLAYABLE_RADIUS - 6);
        mob.x = nextPos.x;
        mob.z = nextPos.z;
        mob.y = groundHeightAt(mob.x, mob.z);
      } else if (now - mob.lastAttackAt >= 1450) {
        mob.lastAttackAt = now;
        if (target.godMode) {
          emitCombatEvent({
            id: `mobhit-god-${now}-${target.id}`,
            kind: 'skill',
            x: target.x,
            y: target.y + 2.2,
            z: target.z,
            text: 'IMMÚNIS',
            color: '#FBBF24',
            sourceId: mob.id,
            targetId: target.id,
          });
        } else {
          const shieldMult = target.shieldUntil && now < target.shieldUntil ? 0.6 : 1;
          const gearTotals = computeEquippedGearTotals(target.gearInventory, target.equippedGear);
          const tree = computeSkillTreeBonuses(target.skillTreeRanks);
          const bulwarkDef = gearTotals.activeAbilities.includes('titan_bulwark') ? 0.1 : 0;
          const totalDef = Math.min(0.8, gearTotals.defPct + tree.defPct + bulwarkDef);
          const defMult = Math.max(0.2, 1 - totalDef);
          const mobAtk = mob.atkOverride ?? tpl.atk;
          const dmg = Math.max(
            2,
            Math.round(mobAtk * (0.88 + Math.random() * 0.24) * shieldMult * defMult)
          );
          target.hp = Math.max(0, Math.round(target.hp - dmg));
          const pMeta = playerMetas.get(target.id);
          if (pMeta) pMeta.lastHitTakenAt = now;

          emitCombatEvent({
            id: `mobhit-${now}-${target.id}`,
            kind: 'damage',
            x: target.x,
            y: target.y + 2.2,
            z: target.z,
            value: dmg,
            text: `-${dmg}`,
            color: '#EF4444',
            sourceId: mob.id,
            targetId: target.id,
          });

          // Legendary Frost Retaliate proc
          if (gearTotals.activeAbilities.includes('frost_retaliate')) {
            mob.slowedUntil = now + 3000;
            const refl = Math.max(1, Math.round(dmg * 0.25));
            mob.hp = Math.max(0, mob.hp - refl);
            if (mob.hp <= 0) {
              processMobDefeat(target, mob, now);
            }
          }

          if (target.hp <= 0) {
            if (
              gearTotals.activeAbilities.includes('phoenix_revive') &&
              pMeta &&
              now >= pMeta.phoenixReadyAt
            ) {
              pMeta.phoenixReadyAt = now + 45000;
              target.hp = Math.round(target.maxHp * 0.45);
              target.shieldUntil = now + 4000;
              emitCombatEvent({
                id: `phx-${now}-${target.id}`,
                kind: 'summon',
                x: target.x,
                y: target.y + 2.6,
                z: target.z,
                text: 'FŐNIX ÚJJÁSZÜLETÉS!',
                color: '#FB7185',
              });
            } else {
              target.dead = true;
              mob.targetPlayerId = null;
              pushChat({
                id: `sys-dead-${now}-${target.id}`,
                sender: 'Éterbérc Krónika',
                text: `${target.name} elesett egy ${mob.name} elleni csatában.`,
                system: true,
                timestamp: now,
              });
            }
          }
        }
      }
    } else {
      if (now >= mob.nextPatrolAt) {
        const angle = Math.random() * Math.PI * 2;
        const rad = Math.random() * (mobDungeon ? 3.2 : 5.4);
        const px = mob.spawnX + Math.cos(angle) * rad;
        const pz = mob.spawnZ + Math.sin(angle) * rad;
        const patrolTarget = mobDungeon
          ? clampToDungeon(px, pz, mobDungeon, 1.8)
          : clampToPlayable(px, pz, PLAYABLE_RADIUS - 6);
        mob.patrolX = patrolTarget.x;
        mob.patrolZ = patrolTarget.z;
        mob.nextPatrolAt = now + 2600 + Math.random() * 3200;
      }
      const dx = mob.patrolX - mob.x;
      const dz = mob.patrolZ - mob.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.25) {
        mob.rotY = Math.atan2(dx, dz);
        const step = Math.min(d, tpl.speed * 0.42 * dt);
        const nx = mob.x + (dx / d) * step;
        const nz = mob.z + (dz / d) * step;
        const nextPos = mobDungeon
          ? clampToDungeon(nx, nz, mobDungeon, 1.5)
          : clampToPlayable(nx, nz, PLAYABLE_RADIUS - 6);
        mob.x = nextPos.x;
        mob.z = nextPos.z;
        mob.y = groundHeightAt(mob.x, mob.z);
      }
    }
  }

  // Periodic automatic persistent save every 10s
  if (now - lastDiskFlushAt >= 10000 && players.size > 0) {
    lastDiskFlushAt = now;
    for (const p of players.values()) {
      extractSaveProfile(p);
    }
    flushSavesToDisk();
  }

  if (playerMetas.size > 0) {
    const includeResources = resourceNodesDirty || tickSeq % 10 === 0;
    resourceNodesDirty = false;
    for (const [pid, meta] of playerMetas.entries()) {
      if (meta.ws.readyState !== WebSocket.OPEN) continue;
      const p = players.get(pid);
      if (!p) continue;
      sendTo(meta.ws, buildTickForPlayer(p, includeResources));
    }
  }
}, TICK_MS);

function buildPlayerFromSaveOrNew(
  playerId: string,
  msg: Extract<ClientMessage, { type: 'player:join' }>
): NetPlayer {
  const existingSave =
    (msg.saveId && savedProfiles.get(msg.saveId)) ||
    (msg.savedProfile && typeof msg.savedProfile.saveId === 'string' ? msg.savedProfile : undefined);

  const heroClass: HeroClassId =
    existingSave && HERO_CLASSES[existingSave.heroClass]
      ? existingSave.heroClass
      : HERO_CLASSES[msg.heroClass]
      ? msg.heroClass
      : 'knight';
  const cfg = HERO_CLASSES[heroClass];
  const cleanName = ((existingSave?.name || msg.name || 'Kalandor').trim().slice(0, 18)) || 'Kalandor';
  const saveId =
    existingSave?.saveId ||
    msg.saveId ||
    `save-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const skillLevels: Record<string, number> = {};
  for (const s of SKILL_LIBRARY) {
    const savedLv = existingSave?.skillLevels?.[s.id];
    skillLevels[s.id] =
      typeof savedLv === 'number' && Number.isFinite(savedLv)
        ? Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.floor(savedLv)))
        : 1;
  }

  const skillTreeRanks: Record<string, number> = {};
  for (const node of SKILL_TREE_NODES) {
    const sr = existingSave?.skillTreeRanks?.[node.id];
    if (typeof sr === 'number' && Number.isFinite(sr) && sr > 0) {
      skillTreeRanks[node.id] = Math.min(node.maxRank, Math.floor(sr));
    }
  }

  const validInitial =
    Array.isArray(existingSave?.equippedSkills) &&
    existingSave.equippedSkills.length === 4 &&
    existingSave.equippedSkills.every((id) => Boolean(SKILL_BY_ID[id]))
      ? (existingSave.equippedSkills as [string, string, string, string])
      : Array.isArray(msg.initialSkills) &&
        msg.initialSkills.length === 4 &&
        new Set(msg.initialSkills).size === 4 &&
        msg.initialSkills.every((id) => Boolean(SKILL_BY_ID[id]))
      ? (msg.initialSkills as [string, string, string, string])
      : ([...cfg.defaultSkills] as [string, string, string, string]);

  let gearInventory: GearInstance[] = [];
  if (Array.isArray(existingSave?.gearInventory)) {
    gearInventory = existingSave.gearInventory
      .filter((g) => g && typeof g.uid === 'string' && GEAR_BY_ID[g.templateId])
      .slice(0, MAX_GEAR_INVENTORY)
      .map((g) => ({
        uid: g.uid,
        templateId: g.templateId,
        enhanceLevel: Math.max(0, Math.min(MAX_GEAR_ENHANCE, Math.floor(g.enhanceLevel || 0))),
      }));
  }
  if (gearInventory.length === 0) {
    gearInventory.push({
      uid: `gear-start-${playerId}`,
      templateId: 'wpn_iron',
      enhanceLevel: 0,
    });
  }

  const equippedGear: NetPlayer['equippedGear'] = {};
  if (existingSave?.equippedGear) {
    for (const slot of ['weapon', 'armor', 'helm', 'relic'] as const) {
      const uid = existingSave.equippedGear[slot];
      if (uid && gearInventory.some((g) => g.uid === uid)) {
        equippedGear[slot] = uid;
      }
    }
  } else {
    equippedGear.weapon = gearInventory[0].uid;
  }

  const materials: Record<string, number> = {};
  if (existingSave?.materials) {
    for (const [mid, val] of Object.entries(existingSave.materials)) {
      if (MATERIAL_BY_ID[mid] && Number.isFinite(val) && val > 0) {
        materials[mid] = Math.floor(val);
      }
    }
  }

  const ownedMounts = Array.isArray(existingSave?.ownedMounts)
    ? existingSave.ownedMounts.filter((id) => Boolean(MOUNT_BY_ID[id]))
    : [];
  const activeMountId =
    existingSave?.activeMountId && ownedMounts.includes(existingSave.activeMountId)
      ? existingSave.activeMountId
      : ownedMounts[0] ?? null;

  const ownedPets = Array.isArray(existingSave?.ownedPets)
    ? existingSave.ownedPets.filter((id) => Boolean(PET_BY_ID[id]))
    : [];
  const activePetId =
    existingSave?.activePetId && ownedPets.includes(existingSave.activePetId)
      ? existingSave.activePetId
      : null;

  const housing = createDefaultHousingState();
  if (existingSave?.housing) {
    housing.houseTier = Math.max(1, Math.min(HOUSE_TIERS.length, Math.floor(existingSave.housing.houseTier || 1)));
    for (const fac of HOUSE_FACILITIES) {
      const lv = existingSave.housing.facilities?.[fac.id];
      if (typeof lv === 'number' && Number.isFinite(lv)) {
        housing.facilities[fac.id] = Math.max(0, Math.min(fac.maxLevel, Math.floor(lv)));
      }
    }
  }

  const level = existingSave
    ? Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(existingSave.level || 1)))
    : 1;

  const spawnAngle = Math.random() * Math.PI * 2;
  const rawX =
    existingSave && typeof existingSave.lastX === 'number' && Number.isFinite(existingSave.lastX)
      ? existingSave.lastX
      : Math.cos(spawnAngle) * 4.5;
  const rawZ =
    existingSave && typeof existingSave.lastZ === 'number' && Number.isFinite(existingSave.lastZ)
      ? existingSave.lastZ
      : Math.sin(spawnAngle) * 4.5;
  const safeSpawn = clampToPlayable(rawX, rawZ, PLAYABLE_RADIUS - 10);

  const player: NetPlayer = {
    id: playerId,
    saveId,
    name: cleanName,
    heroClass,
    x: safeSpawn.x,
    y: groundHeightAt(safeSpawn.x, safeSpawn.z),
    z: safeSpawn.z,
    rotY: 0,
    hp: cfg.baseHp,
    maxHp: cfg.baseHp,
    mp: cfg.baseMp,
    maxMp: cfg.baseMp,
    level,
    xp: existingSave ? Math.max(0, Math.floor(existingSave.xp || 0)) : 0,
    xpToNext: level >= MAX_PLAYER_LEVEL ? 0 : getXpForNextLevel(level),
    gold: existingSave ? Math.max(0, Math.floor(existingSave.gold ?? 160)) : 160,
    gachaTickets: existingSave ? Math.max(0, Math.floor(existingSave.gachaTickets ?? 2)) : 2,
    gachaPity: existingSave ? Math.max(0, Math.floor(existingSave.gachaPity ?? 0)) : 0,
    weaponTier: existingSave ? Math.max(1, Math.min(5, Math.floor(existingSave.weaponTier || 1))) : 1,
    hpPotions: existingSave ? Math.max(0, Math.floor(existingSave.hpPotions ?? 3)) : 3,
    mpPotions: existingSave ? Math.max(0, Math.floor(existingSave.mpPotions ?? 2)) : 2,
    gearInventory,
    equippedGear,
    equippedSkills: validInitial,
    skillLevels,
    skillTreeRanks,
    skillPoints: existingSave ? Math.max(0, Math.floor(existingSave.skillPoints ?? 3)) : 3,
    shieldUntil: 0,
    kills: existingSave?.kills ? { ...existingSave.kills } : {},
    claimedQuests: Array.isArray(existingSave?.claimedQuests) ? [...existingSave.claimedQuests] : [],
    storyChapterIndex: existingSave
      ? Math.max(0, Math.min(STORY_CHAPTERS.length, Math.floor(existingSave.storyChapterIndex || 0)))
      : 0,
    storyProgress: {
      kills: existingSave?.storyProgress?.kills || 0,
      gathers: existingSave?.storyProgress?.gathers || 0,
      crafts: existingSave?.storyProgress?.crafts || 0,
      summonedBossKills: existingSave?.storyProgress?.summonedBossKills || 0,
      dungeonClears: existingSave?.storyProgress?.dungeonClears || 0,
      houseUpgrades: existingSave?.storyProgress?.houseUpgrades || 0,
    },
    materials,
    ownedMounts,
    activeMountId,
    mounted: Boolean(existingSave?.mounted && activeMountId),
    ownedPets,
    activePetId,
    housing,
    inHouse: false,
    discoveredZones: Array.isArray(existingSave?.discoveredZones) && existingSave.discoveredZones.length > 0
      ? [...existingSave.discoveredZones]
      : ['Éterbérc Menedék (Város)'],
    lastSkillAt: 0,
    lastSkillSlot: 1,
    dead: false,
    activeDungeonId: null,
    lastMilestoneLevel: existingSave?.lastMilestoneLevel ?? 0,
    isAdmin: false,
    godMode: false,
    adminPower: false,
  };

  recomputePlayerStats(player, false);
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  return player;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', players: players.size, mobs: mobs.size, saves: savedProfiles.size });
  });

  app.get('/api/saves', (_req, res) => {
    const list = Array.from(savedProfiles.values()).sort((a, b) => b.savedAt - a.savedAt);
    res.json(list);
  });

  app.get('/api/save/:saveId', (req, res) => {
    const prof = savedProfiles.get(req.params.saveId);
    if (!prof) {
      res.status(404).json({ error: 'Mentés nem található' });
      return;
    }
    res.json(prof);
  });

  app.delete('/api/save/:saveId', (req, res) => {
    savedProfiles.delete(req.params.saveId);
    flushSavesToDisk();
    res.json({ ok: true });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const pathname = new URL(
        request.url || '/',
        `http://${request.headers.host || 'localhost'}`
      ).pathname;
      if (pathname !== '/ws') return;
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const playerId = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'player:join') {
        const player = buildPlayerFromSaveOrNew(playerId, msg);
        const cfg = HERO_CLASSES[player.heroClass];
        const isRestored = Boolean(
          (msg.saveId && savedProfiles.has(msg.saveId)) || msg.savedProfile
        );

        players.set(playerId, player);
        playerMetas.set(playerId, {
          ws,
          cooldowns: {},
          lastHitTakenAt: 0,
          lastTargetMobId: null,
          nextPetAttackAt: 0,
          phoenixReadyAt: 0,
          isAdmin: false,
          failedAdminAttempts: 0,
          adminLockUntil: 0,
        });

        const profile = extractSaveProfile(player);
        flushSavesToDisk();

        sendTo(ws, {
          type: 'world:welcome',
          selfId: playerId,
          players: Array.from(players.values()),
          mobs: Array.from(mobs.values()),
          shrines: Array.from(shrines.values()),
          resourceNodes: Array.from(resourceNodes.values()),
          chat: chatHistory,
        });
        sendTo(ws, { type: 'save:confirmed', profile });

        pushChat({
          id: `sys-join-${Date.now()}-${playerId}`,
          sender: 'Éterbérc Krónika',
          text: `${player.name} (${cfg.name} · Lv.${player.level}) ${
            isRestored ? 'visszatért a mentett hősével' : 'belépett a birodalomba'
          }.`,
          system: true,
          timestamp: Date.now(),
        });
        return;
      }

      const player = players.get(playerId);
      const meta = playerMetas.get(playerId);
      if (!player || !meta) return;

      switch (msg.type) {
        case 'player:move': {
          if (player.dead) return;
          if (!Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
          const activeDng = player.activeDungeonId
            ? DUNGEONS.find((d) => d.id === player.activeDungeonId) ?? null
            : null;
          let clamped: { x: number; z: number };
          if (player.inHouse) {
            clamped = clampToCircle(
              msg.x,
              msg.z,
              HOUSING_ARENA_X,
              HOUSING_ARENA_Z,
              HOUSING_ARENA_RADIUS,
              1.0
            );
          } else if (activeDng) {
            clamped = clampToDungeon(msg.x, msg.z, activeDng, 0.8);
          } else {
            clamped = clampToPlayable(msg.x, msg.z);
          }
          player.x = clamped.x;
          player.z = clamped.z;
          player.y = groundHeightAt(clamped.x, clamped.z);
          if (Number.isFinite(msg.rotY)) {
            player.rotY = msg.rotY;
          }

          if (!player.inHouse && !player.activeDungeonId) {
            const zName = zoneNameAt(player.x, player.z, null, false);
            if (!player.discoveredZones.includes(zName)) {
              player.discoveredZones.push(zName);
              const discXp = Math.max(40, player.level * 22);
              grantRewards(player, discXp, 45);
              emitCombatEvent({
                id: `disc-${Date.now()}-${player.id}`,
                kind: 'levelup',
                x: player.x,
                y: player.y + 3.0,
                z: player.z,
                text: `Új zóna felfedezve: ${zName}!`,
                color: '#38BDF8',
                sourceId: player.id,
              });
            }
          }
          break;
        }
        case 'player:skill': {
          handleSkillCast(player, meta, msg.slot, msg.targetMobId);
          break;
        }
        case 'player:equip_skill': {
          if (![1, 2, 3, 4].includes(msg.slot) || !SKILL_BY_ID[msg.skillId]) return;
          const targetIdx = msg.slot - 1;
          const existingIdx = player.equippedSkills.indexOf(msg.skillId);
          if (existingIdx === targetIdx) return;
          if (existingIdx !== -1) {
            const temp = player.equippedSkills[targetIdx];
            player.equippedSkills[targetIdx] = msg.skillId;
            player.equippedSkills[existingIdx] = temp;
          } else {
            player.equippedSkills[targetIdx] = msg.skillId;
          }
          break;
        }
        case 'player:upgrade_skill': {
          const skill = SKILL_BY_ID[msg.skillId];
          if (!skill) return;
          const curLevel = player.skillLevels[skill.id] ?? 1;
          if (curLevel >= MAX_SKILL_LEVEL) return;

          if (player.skillPoints > 0) {
            player.skillPoints -= 1;
          } else {
            const goldCost = getSkillGoldUpgradeCost(curLevel);
            if (player.gold < goldCost) return;
            player.gold -= goldCost;
          }
          const nextLevel = curLevel + 1;
          player.skillLevels[skill.id] = nextLevel;
          emitCombatEvent({
            id: `sklup-${Date.now()}-${player.id}`,
            kind: 'levelup',
            x: player.x,
            y: player.y + 2.5,
            z: player.z,
            text: `${skill.name} Lv.${nextLevel}`,
            color: skill.accentHex,
            sourceId: player.id,
          });
          break;
        }
        case 'player:upgrade_skill_node': {
          const node = SKILL_TREE_BY_ID[msg.nodeId];
          if (!node || player.skillPoints < 1) return;
          const curRank = player.skillTreeRanks[node.id] || 0;
          if (curRank >= node.maxRank) return;
          if (node.requires && (player.skillTreeRanks[node.requires] || 0) < 1) return;

          player.skillPoints -= 1;
          player.skillTreeRanks[node.id] = curRank + 1;
          recomputePlayerStats(player, true);
          emitCombatEvent({
            id: `stree-${Date.now()}-${player.id}`,
            kind: 'levelup',
            x: player.x,
            y: player.y + 2.6,
            z: player.z,
            text: `${node.name} (${curRank + 1}/${node.maxRank})`,
            color: '#A855F7',
            sourceId: player.id,
          });
          break;
        }
        case 'player:reset_skill_tree': {
          let refunded = 0;
          for (const node of SKILL_TREE_NODES) {
            refunded += player.skillTreeRanks[node.id] || 0;
            delete player.skillTreeRanks[node.id];
          }
          if (refunded > 0) {
            player.skillPoints += refunded;
            recomputePlayerStats(player, false);
            emitCombatEvent({
              id: `strst-${Date.now()}-${player.id}`,
              kind: 'skill',
              x: player.x,
              y: player.y + 2.4,
              z: player.z,
              text: `Képességfa visszaállítva (+${refunded} pont)`,
              color: '#38BDF8',
            });
          }
          break;
        }
        case 'player:potion': {
          if (player.dead) return;
          if (msg.kind === 'hp' && player.hpPotions > 0 && player.hp < player.maxHp) {
            player.hpPotions -= 1;
            const gain = Math.round(player.maxHp * 0.5);
            player.hp = Math.min(player.maxHp, player.hp + gain);
            emitCombatEvent({
              id: `pot-hp-${Date.now()}-${player.id}`,
              kind: 'heal',
              x: player.x,
              y: player.y + 2.2,
              z: player.z,
              text: `+${gain} HP`,
              color: '#34C759',
            });
          } else if (msg.kind === 'mp' && player.mpPotions > 0 && player.mp < player.maxMp) {
            player.mpPotions -= 1;
            const gain = Math.round(player.maxMp * 0.55);
            player.mp = Math.min(player.maxMp, player.mp + gain);
            emitCombatEvent({
              id: `pot-mp-${Date.now()}-${player.id}`,
              kind: 'heal',
              x: player.x,
              y: player.y + 2.2,
              z: player.z,
              text: `+${gain} MP`,
              color: '#38BDF8',
            });
          }
          break;
        }
        case 'player:quest_claim': {
          const quest = QUESTS.find((q) => q.id === msg.questId);
          if (!quest) return;
          if (player.claimedQuests.includes(quest.id)) return;
          if ((player.kills[quest.targetKind] || 0) < quest.targetCount) return;
          player.claimedQuests.push(quest.id);
          player.gachaTickets += 1;
          grantRewards(player, quest.xpReward, quest.goldReward);
          emitCombatEvent({
            id: `qst-${Date.now()}-${player.id}`,
            kind: 'loot',
            x: player.x,
            y: player.y + 2.6,
            z: player.z,
            text: `Küldetés teljesítve! +${quest.goldReward} Arany · +1 Éterkristály`,
            color: '#FBBF24',
          });
          break;
        }
        case 'player:story_claim': {
          const chap = STORY_CHAPTERS[player.storyChapterIndex];
          if (!chap) return;
          let currentProg = 0;
          if (chap.kind === 'kill_any') currentProg = player.storyProgress.kills;
          else if (chap.kind === 'gather') currentProg = player.storyProgress.gathers;
          else if (chap.kind === 'craft') currentProg = player.storyProgress.crafts;
          else if (chap.kind === 'upgrade_house') currentProg = player.storyProgress.houseUpgrades;
          else if (chap.kind === 'summon_boss') currentProg = player.storyProgress.summonedBossKills;
          else if (chap.kind === 'clear_dungeon') currentProg = player.storyProgress.dungeonClears;
          else if (chap.kind === 'level') currentProg = player.level;

          if (currentProg < chap.targetCount) return;

          player.storyChapterIndex += 1;
          player.gachaTickets += chap.ticketReward;
          if (chap.materialReward) {
            player.materials[chap.materialReward.id] =
              (player.materials[chap.materialReward.id] || 0) + chap.materialReward.count;
          }
          grantRewards(player, chap.xpReward, chap.goldReward);

          emitCombatEvent({
            id: `stclaim-${Date.now()}-${player.id}`,
            kind: 'levelup',
            x: player.x,
            y: player.y + 3.0,
            z: player.z,
            text: `${chap.chapter}. Fejezet kész! +${chap.ticketReward} Éterkristály`,
            color: '#FBBF24',
            sourceId: player.id,
          });
          break;
        }
        case 'player:upgrade_weapon': {
          const current = WEAPON_TIERS.find((w) => w.tier === player.weaponTier);
          if (!current || current.upgradeCost === 0) return;
          if (player.gold < current.upgradeCost) return;
          player.gold -= current.upgradeCost;
          player.weaponTier += 1;
          const next = WEAPON_TIERS.find((w) => w.tier === player.weaponTier);
          emitCombatEvent({
            id: `upg-${Date.now()}-${player.id}`,
            kind: 'levelup',
            x: player.x,
            y: player.y + 2.6,
            z: player.z,
            text: `Fejlesztve: ${next?.name ?? 'Új fegyver'}`,
            color: '#60A5FA',
          });
          break;
        }
        case 'player:buy_gear': {
          const tpl = GEAR_BY_ID[msg.templateId];
          if (!tpl || tpl.shopPrice <= 0) return;
          if (player.gold < tpl.shopPrice) return;
          if (player.gearInventory.length >= MAX_GEAR_INVENTORY) return;
          player.gold -= tpl.shopPrice;
          const instance: GearInstance = {
            uid: `gear-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
            templateId: tpl.id,
            enhanceLevel: 0,
          };
          player.gearInventory.push(instance);
          if (!player.equippedGear[tpl.slot]) {
            player.equippedGear[tpl.slot] = instance.uid;
            recomputePlayerStats(player, true);
          }
          emitCombatEvent({
            id: `buyg-${Date.now()}-${player.id}`,
            kind: 'loot',
            x: player.x,
            y: player.y + 2.5,
            z: player.z,
            text: `Megvéve: ${tpl.name}`,
            color: RARITY_META[tpl.rarity].colorHex,
          });
          break;
        }
        case 'player:equip_gear': {
          const item = player.gearInventory.find((g) => g.uid === msg.uid);
          if (!item) return;
          const tpl = GEAR_BY_ID[item.templateId];
          if (!tpl) return;
          player.equippedGear[tpl.slot] = item.uid;
          recomputePlayerStats(player, true);
          break;
        }
        case 'player:enhance_gear': {
          const item = player.gearInventory.find((g) => g.uid === msg.uid);
          if (!item || item.enhanceLevel >= MAX_GEAR_ENHANCE) return;
          const tpl = GEAR_BY_ID[item.templateId];
          if (!tpl) return;
          const cost = getGearEnhanceCost(tpl, item.enhanceLevel);
          if (player.gold < cost) return;
          player.gold -= cost;
          item.enhanceLevel += 1;
          recomputePlayerStats(player, true);
          emitCombatEvent({
            id: `enh-${Date.now()}-${player.id}`,
            kind: 'levelup',
            x: player.x,
            y: player.y + 2.5,
            z: player.z,
            text: `${tpl.name} +${item.enhanceLevel}!`,
            color: RARITY_META[tpl.rarity].colorHex,
            sourceId: player.id,
          });
          break;
        }
        case 'player:sell_gear': {
          const idx = player.gearInventory.findIndex((g) => g.uid === msg.uid);
          if (idx === -1) return;
          const item = player.gearInventory[idx];
          const tpl = GEAR_BY_ID[item.templateId];
          if (!tpl) return;
          if (player.equippedGear[tpl.slot] === item.uid) return;
          const val = getGearSellValue(tpl, item.enhanceLevel);
          player.gearInventory.splice(idx, 1);
          player.gold += val;
          emitCombatEvent({
            id: `sellg-${Date.now()}-${player.id}`,
            kind: 'loot',
            x: player.x,
            y: player.y + 2.3,
            z: player.z,
            text: `+${val} Arany`,
            color: '#FBBF24',
          });
          break;
        }
        case 'player:gacha_pull': {
          const count = msg.count === 10 ? 10 : 1;
          if (player.gearInventory.length + count > MAX_GEAR_INVENTORY) return;

          const ticketCost = count === 10 ? 9 : 1;
          const goldCost = count === 10 ? GACHA_TEN_GOLD : GACHA_SINGLE_GOLD;
          if (player.gachaTickets >= ticketCost) {
            player.gachaTickets -= ticketCost;
          } else if (player.gold >= goldCost) {
            player.gold -= goldCost;
          } else {
            return;
          }

          const ownedTemplates = new Set(player.gearInventory.map((g) => g.templateId));
          const entries: GachaPullEntry[] = [];
          let gotEpicPlus = false;

          for (let i = 0; i < count; i++) {
            const forceEpic = count === 10 && i === 9 && !gotEpicPlus;
            const item = rollGachaGear(player, forceEpic);
            const tpl = GEAR_BY_ID[item.templateId];
            if (tpl && ['epic', 'legendary', 'mythic'].includes(tpl.rarity)) {
              gotEpicPlus = true;
            }
            const isNew = !ownedTemplates.has(item.templateId);
            ownedTemplates.add(item.templateId);
            player.gearInventory.push(item);
            entries.push({ gear: item, isNew });

            if (tpl && (tpl.rarity === 'legendary' || tpl.rarity === 'mythic')) {
              pushChat({
                id: `sys-gacha-${Date.now()}-${Math.random()}`,
                sender: 'Éterbérc Krónika',
                text: `${player.name} egy ${RARITY_META[tpl.rarity].label.toUpperCase()} kincset idézett a Gachából: ${tpl.name}!`,
                system: true,
                timestamp: Date.now(),
              });
            }
          }

          sendTo(meta.ws, { type: 'gacha:result', entries });
          emitCombatEvent({
            id: `gacha-${Date.now()}-${player.id}`,
            kind: 'summon',
            x: player.x,
            y: player.y + 2.6,
            z: player.z,
            text: count === 10 ? '10× Éter-Gacha Idézés!' : 'Éter-Gacha Idézés!',
            color: '#C084FC',
            sourceId: player.id,
          });
          break;
        }
        case 'player:buy_potion': {
          const price = msg.kind === 'hp' ? 25 : 20;
          if (player.gold < price) return;
          player.gold -= price;
          if (msg.kind === 'hp') player.hpPotions += 1;
          else player.mpPotions += 1;
          break;
        }
        case 'player:buy_mount': {
          const m = MOUNT_BY_ID[msg.mountId];
          if (!m || m.priceGold <= 0) return;
          if (player.ownedMounts.includes(m.id)) return;
          if (player.gold < m.priceGold) return;
          player.gold -= m.priceGold;
          player.ownedMounts.push(m.id);
          player.activeMountId = m.id;
          player.mounted = true;
          emitCombatEvent({
            id: `bmnt-${Date.now()}-${player.id}`,
            kind: 'summon',
            x: player.x,
            y: player.y + 2.5,
            z: player.z,
            text: `Új hátas: ${m.name}!`,
            color: m.accentHex,
            sourceId: player.id,
          });
          break;
        }
        case 'player:toggle_mount': {
          // Always allow dismounting (even if dead), only guard mounting while dead
          if (!player.mounted && player.dead) return;
          if (msg.mountId) {
            if (!player.ownedMounts.includes(msg.mountId)) return;
            if (player.activeMountId === msg.mountId && player.mounted) {
              player.mounted = false;
            } else {
              player.activeMountId = msg.mountId;
              player.mounted = true;
            }
          } else {
            if (!player.activeMountId) {
              if (player.ownedMounts.length === 0) return;
              player.activeMountId = player.ownedMounts[0];
            }
            player.mounted = !player.mounted;
          }
          const activeMnt = player.activeMountId ? MOUNT_BY_ID[player.activeMountId] : undefined;
          sendTo(meta.ws, buildTickForPlayer(player, false));
          sendTo(meta.ws, {
            type: 'combat:event',
            event: {
              id: `mnt-${Date.now()}-${player.id}`,
              kind: 'loot',
              x: player.x,
              y: player.y + 2.3,
              z: player.z,
              text: player.mounted
                ? `Felszálltál: ${activeMnt?.name ?? 'Hátas'}`
                : 'Leszálltál a hátasról',
              color: player.mounted ? activeMnt?.accentHex ?? '#FBBF24' : '#38BDF8',
              sourceId: player.id,
            },
          });
          break;
        }
        case 'player:buy_pet': {
          const pet = PET_BY_ID[msg.petId];
          if (!pet || pet.priceGold <= 0) return;
          if (player.ownedPets.includes(pet.id)) return;
          if (player.gold < pet.priceGold) return;
          player.gold -= pet.priceGold;
          player.ownedPets.push(pet.id);
          player.activePetId = pet.id;
          recomputePlayerStats(player, true);
          emitCombatEvent({
            id: `bpet-${Date.now()}-${player.id}`,
            kind: 'summon',
            x: player.x,
            y: player.y + 2.5,
            z: player.z,
            text: `Új harci pet: ${pet.name}!`,
            color: pet.accentHex,
            sourceId: player.id,
          });
          break;
        }
        case 'player:equip_pet': {
          if (msg.petId === null) {
            player.activePetId = null;
          } else if (player.ownedPets.includes(msg.petId)) {
            player.activePetId = msg.petId;
          }
          recomputePlayerStats(player, true);
          break;
        }
        case 'player:craft': {
          const rec = CRAFT_BY_ID[msg.recipeId];
          if (!rec || player.level < rec.minLevel) return;
          if (player.gold < rec.goldCost) return;
          if (rec.resultGearId && player.gearInventory.length >= MAX_GEAR_INVENTORY) return;

          for (const [mid, req] of Object.entries(rec.materials)) {
            if ((player.materials[mid] || 0) < req) return;
          }

          player.gold -= rec.goldCost;
          for (const [mid, req] of Object.entries(rec.materials)) {
            player.materials[mid] = Math.max(0, (player.materials[mid] || 0) - req);
          }

          player.storyProgress.crafts += 1;

          if (rec.resultPotions) {
            player.hpPotions += rec.resultPotions.hp || 0;
            player.mpPotions += rec.resultPotions.mp || 0;
          }
          if (rec.resultGearId && GEAR_BY_ID[rec.resultGearId]) {
            player.gearInventory.push({
              uid: `craft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
              templateId: rec.resultGearId,
              enhanceLevel: 0,
            });
          }
          if (rec.resultMountId && MOUNT_BY_ID[rec.resultMountId]) {
            if (!player.ownedMounts.includes(rec.resultMountId)) {
              player.ownedMounts.push(rec.resultMountId);
            }
            player.activeMountId = rec.resultMountId;
            player.mounted = true;
          }
          if (rec.resultPetId && PET_BY_ID[rec.resultPetId]) {
            if (!player.ownedPets.includes(rec.resultPetId)) {
              player.ownedPets.push(rec.resultPetId);
            }
            player.activePetId = rec.resultPetId;
            recomputePlayerStats(player, true);
          }

          emitCombatEvent({
            id: `craft-${Date.now()}-${player.id}`,
            kind: 'levelup',
            x: player.x,
            y: player.y + 2.6,
            z: player.z,
            text: `Elkészítve: ${rec.name}!`,
            color: rec.accentHex,
            sourceId: player.id,
          });
          break;
        }
        case 'player:gather_node': {
          if (player.dead || player.inHouse || player.activeDungeonId) return;
          const node = resourceNodes.get(msg.nodeId);
          if (!node) return;
          const now = Date.now();
          if (now < node.depletedUntil) return;
          if (Math.hypot(player.x - node.x, player.z - node.z) > 10.5) return;

          node.depletedUntil = now + 22000;
          resourceNodesDirty = true;
          const qty = 2 + Math.floor(Math.random() * 2);
          player.materials[node.materialId] = (player.materials[node.materialId] || 0) + qty;
          player.storyProgress.gathers += 1;
          grantRewards(player, Math.max(25, player.level * 12), 18);
          const mat = MATERIAL_BY_ID[node.materialId];
          emitCombatEvent({
            id: `gath-${now}-${player.id}`,
            kind: 'loot',
            x: node.x,
            y: node.y + 2.2,
            z: node.z,
            text: `+${qty} ${mat?.name ?? 'Nyersanyag'}`,
            color: node.colorHex,
            sourceId: player.id,
          });
          break;
        }
        case 'player:enter_house': {
          if (player.dead) return;
          player.activeDungeonId = null;
          player.inHouse = true;
          player.x = HOUSING_ARENA_X;
          player.z = HOUSING_ARENA_Z + 12;
          player.y = 0;
          player.rotY = Math.PI;
          emitCombatEvent({
            id: `hin-${Date.now()}-${player.id}`,
            kind: 'summon',
            x: player.x,
            y: 2.4,
            z: player.z,
            text: 'Belépés a Saját Birtokra!',
            color: '#FBBF24',
            sourceId: player.id,
          });
          break;
        }
        case 'player:exit_house': {
          if (!player.inHouse) return;
          player.inHouse = false;
          player.x = -5;
          player.z = -5;
          player.y = groundHeightAt(-5, -5);
          player.rotY = 0;
          emitCombatEvent({
            id: `hout-${Date.now()}-${player.id}`,
            kind: 'summon',
            x: player.x,
            y: player.y + 2.2,
            z: player.z,
            text: 'Kilépés a Menedékbe',
            color: '#38BDF8',
          });
          break;
        }
        case 'player:upgrade_house': {
          const nextTierNum = player.housing.houseTier + 1;
          const nextTier = HOUSE_TIERS.find((h) => h.tier === nextTierNum);
          if (!nextTier) return;
          if (player.gold < nextTier.upgradeCostGold) return;
          if (nextTier.upgradeMaterials) {
            for (const [mid, req] of Object.entries(nextTier.upgradeMaterials)) {
              if ((player.materials[mid] || 0) < req) return;
            }
            for (const [mid, req] of Object.entries(nextTier.upgradeMaterials)) {
              player.materials[mid] = Math.max(0, (player.materials[mid] || 0) - req);
            }
          }
          player.gold -= nextTier.upgradeCostGold;
          player.housing.houseTier = nextTierNum;
          player.storyProgress.houseUpgrades += 1;
          recomputePlayerStats(player, true);
          emitCombatEvent({
            id: `hupg-${Date.now()}-${player.id}`,
            kind: 'levelup',
            x: player.x,
            y: player.y + 2.8,
            z: player.z,
            text: `Birtok fejlesztve: ${nextTier.name}!`,
            color: '#FBBF24',
          });
          break;
        }
        case 'player:upgrade_facility': {
          const fac = HOUSE_FACILITIES.find((f) => f.id === msg.facilityId);
          if (!fac) return;
          const curLv = player.housing.facilities[msg.facilityId as FacilityId] || 0;
          if (curLv >= fac.maxLevel) return;
          const cost = fac.baseCostGold * (curLv + 1);
          if (player.gold < cost) return;
          player.gold -= cost;
          player.housing.facilities[msg.facilityId as FacilityId] = curLv + 1;
          player.storyProgress.houseUpgrades += 1;
          recomputePlayerStats(player, true);
          emitCombatEvent({
            id: `fupg-${Date.now()}-${player.id}`,
            kind: 'levelup',
            x: player.x,
            y: player.y + 2.6,
            z: player.z,
            text: `${fac.name} Lv.${curLv + 1}!`,
            color: fac.colorHex,
          });
          break;
        }
        case 'player:save_now': {
          const prof = extractSaveProfile(player);
          flushSavesToDisk();
          sendTo(meta.ws, { type: 'save:confirmed', profile: prof });
          emitCombatEvent({
            id: `save-${Date.now()}-${player.id}`,
            kind: 'loot',
            x: player.x,
            y: player.y + 2.4,
            z: player.z,
            text: 'Haladás elmentve!',
            color: '#34D399',
          });
          break;
        }
        case 'player:summon_boss': {
          if (player.dead || player.inHouse) return;
          const shrineDef = BOSS_SHRINES.find((s) => s.id === msg.shrineId);
          const shrineState = shrines.get(msg.shrineId);
          const bossOpt = SUMMON_BOSS_BY_ID[msg.bossId];
          if (!shrineDef || !shrineState || !bossOpt) return;
          if (Math.hypot(player.x - shrineDef.x, player.z - shrineDef.z) > 18) return;

          const now = Date.now();
          if (shrineState.activeMobId && mobs.has(shrineState.activeMobId)) return;
          if (now < shrineState.cooldownUntil) return;
          if (player.gold < bossOpt.summonCost) return;

          player.gold -= bossOpt.summonCost;

          const safeSummon = clampToPlayable(
            shrineDef.x + 5.5,
            shrineDef.z + 5.5,
            PLAYABLE_RADIUS - 12
          );
          const spawnX = safeSummon.x;
          const spawnZ = safeSummon.z;
          const mobId = `sboss-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

          const spawned: ServerMob = {
            id: mobId,
            kind: bossOpt.kind,
            name: bossOpt.title,
            level: bossOpt.level,
            x: spawnX,
            y: groundHeightAt(spawnX, spawnZ),
            z: spawnZ,
            rotY: Math.atan2(player.x - spawnX, player.z - spawnZ),
            hp: bossOpt.maxHp,
            maxHp: bossOpt.maxHp,
            dead: false,
            lastAttackAt: 0,
            isBoss: true,
            summonedBy: player.name,
            shrineId: shrineDef.id,
            bossOptionId: bossOpt.id,
            bodyTintHex: bossOpt.bodyTintHex,
            accentHex: bossOpt.accentHex,
            visualScale: bossOpt.visualScale,
            dropMaterialId: bossOpt.dropMaterialId,
            spawnX,
            spawnZ,
            respawnAt: 0,
            targetPlayerId: player.id,
            patrolX: spawnX,
            patrolZ: spawnZ,
            nextPatrolAt: now + 3000,
            summoned: true,
            despawnAt: now + 95000,
            atkOverride: bossOpt.atk,
            xpRewardOverride: bossOpt.xpReward,
            goldRewardOverride: bossOpt.goldReward,
          };

          mobs.set(mobId, spawned);
          shrineState.activeMobId = mobId;
          shrineState.lastSummoner = player.name;

          emitCombatEvent({
            id: `sum-${now}-${mobId}`,
            kind: 'summon',
            x: spawnX,
            y: spawned.y + 3.2,
            z: spawnZ,
            text: `MEGIDEZVE: ${bossOpt.title} (Lv.${bossOpt.level})!`,
            color: bossOpt.accentHex,
            sourceId: player.id,
            targetId: mobId,
          });

          pushChat({
            id: `sys-sum-${now}-${mobId}`,
            sender: 'Éterbérc Krónika',
            text: `${player.name} megidézte a(z) ${bossOpt.title} (Lv.${bossOpt.level}) főellenséget (${shrineDef.name})!`,
            system: true,
            timestamp: now,
          });
          break;
        }
        case 'player:teleport': {
          if (player.dead) return;
          const now = Date.now();
          if (msg.destinationId === 'town') {
            if (!player.activeDungeonId && !player.inHouse && now - meta.lastHitTakenAt < 2500) return;
            player.activeDungeonId = null;
            player.inHouse = false;
            player.x = 0;
            player.z = 4;
            player.y = groundHeightAt(0, 4);
            emitCombatEvent({
              id: `tp-${now}-${player.id}`,
              kind: 'summon',
              x: player.x,
              y: player.y + 2.2,
              z: player.z,
              text: 'Hazatérés a Menedékbe',
              color: '#38BDF8',
            });
            return;
          }

          if (player.activeDungeonId || player.inHouse || Math.hypot(player.x, player.z) > 24) return;
          const dest = WAYSTONE_DESTINATIONS.find((d) => d.id === msg.destinationId);
          if (!dest) return;
          player.x = dest.x;
          player.z = dest.z;
          player.y = groundHeightAt(dest.x, dest.z);
          if (!player.discoveredZones.includes(dest.zone)) {
            player.discoveredZones.push(dest.zone);
          }
          emitCombatEvent({
            id: `tp-${now}-${player.id}`,
            kind: 'summon',
            x: player.x,
            y: player.y + 2.4,
            z: player.z,
            text: `Átutazás: ${dest.zone}`,
            color: '#38BDF8',
          });
          break;
        }
        case 'player:enter_dungeon': {
          if (player.dead) return;
          const dng = DUNGEONS.find((d) => d.id === msg.dungeonId);
          if (!dng) return;
          player.inHouse = false;
          player.activeDungeonId = dng.id;
          player.x = dng.x;
          player.z = dng.z + 15;
          player.y = 0;
          player.rotY = Math.PI;
          emitCombatEvent({
            id: `dng-in-${Date.now()}-${player.id}`,
            kind: 'summon',
            x: player.x,
            y: 2.4,
            z: player.z,
            text: `Dungeon: ${dng.name}`,
            color: dng.accentHex,
            sourceId: player.id,
          });
          break;
        }
        case 'player:exit_dungeon': {
          if (!player.activeDungeonId) return;
          player.activeDungeonId = null;
          player.x = 0;
          player.z = 4;
          player.y = groundHeightAt(0, 4);
          player.rotY = 0;
          emitCombatEvent({
            id: `dng-out-${Date.now()}-${player.id}`,
            kind: 'summon',
            x: player.x,
            y: player.y + 2.2,
            z: player.z,
            text: 'Kilépés a Menedékbe',
            color: '#38BDF8',
            sourceId: player.id,
          });
          break;
        }
        case 'player:respawn': {
          if (!player.dead) return;
          player.dead = false;
          player.activeDungeonId = null;
          player.inHouse = false;
          player.x = 0;
          player.z = 5;
          player.y = groundHeightAt(0, 5);
          player.hp = player.maxHp;
          player.mp = player.maxMp;
          break;
        }
        case 'admin:auth': {
          const now = Date.now();
          if (now < meta.adminLockUntil) {
            sendTo(meta.ws, {
              type: 'admin:result',
              ok: false,
              message: 'Túl sok hibás próbálkozás! Várj 5 másodpercet.',
            });
            return;
          }
          const supplied = typeof msg.code === 'string' ? msg.code.trim() : '';
          if (supplied === ADMIN_CODE) {
            meta.isAdmin = true;
            meta.failedAdminAttempts = 0;
            player.isAdmin = true;
            sendTo(meta.ws, {
              type: 'admin:result',
              ok: true,
              message: 'Admin hozzáférés feloldva!',
            });
          } else {
            meta.failedAdminAttempts += 1;
            if (meta.failedAdminAttempts >= 5) {
              meta.adminLockUntil = now + 5000;
              meta.failedAdminAttempts = 0;
            }
            sendTo(meta.ws, {
              type: 'admin:result',
              ok: false,
              message: 'Hibás admin kód!',
            });
          }
          break;
        }
        case 'admin:command': {
          if (!meta.isAdmin) {
            sendTo(meta.ws, {
              type: 'admin:result',
              ok: false,
              message: 'Nincs admin jogosultság!',
            });
            return;
          }
          const cmd = msg.cmd as AdminCommand;
          if (!cmd || typeof cmd !== 'object' || typeof cmd.action !== 'string') return;
          const now = Date.now();

          switch (cmd.action) {
            case 'add_levels': {
              const amount = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(cmd.amount) || 0)));
              let added = 0;
              while (added < amount && player.level < MAX_PLAYER_LEVEL) {
                player.xp += Math.max(1, player.xpToNext);
                applyLevelUps(player);
                added += 1;
              }
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: `Szint beállítva: Lv.${player.level}/${MAX_PLAYER_LEVEL}` });
              break;
            }
            case 'set_level': {
              const targetLevel = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(cmd.level) || 1)));
              if (targetLevel > player.level) {
                while (player.level < targetLevel) {
                  player.xp += Math.max(1, player.xpToNext);
                  applyLevelUps(player);
                }
              } else {
                player.level = targetLevel;
                player.xp = 0;
                player.xpToNext = targetLevel >= MAX_PLAYER_LEVEL ? 0 : getXpForNextLevel(targetLevel);
                recomputePlayerStats(player, false);
                player.hp = player.maxHp;
                player.mp = player.maxMp;
              }
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: `Szint módosítva: Lv.${player.level}/${MAX_PLAYER_LEVEL}` });
              break;
            }
            case 'add_gold': {
              const amt = Math.max(1, Math.min(1000000, Math.floor(Number(cmd.amount) || 0)));
              player.gold += amt;
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: `+${amt} Arany jóváírva.` });
              break;
            }
            case 'add_tickets': {
              const amt = Math.max(1, Math.min(1000, Math.floor(Number(cmd.amount) || 0)));
              player.gachaTickets += amt;
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: `+${amt} Éterkristály jóváírva.` });
              break;
            }
            case 'add_potions': {
              const amt = Math.max(1, Math.min(500, Math.floor(Number(cmd.amount) || 0)));
              player.hpPotions += amt;
              player.mpPotions += amt;
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: `+${amt} Gyógyital és Mana ital jóváírva.` });
              break;
            }
            case 'add_materials': {
              const amt = Math.max(1, Math.min(500, Math.floor(Number(cmd.amount) || 10)));
              for (const mid of Object.keys(MATERIAL_BY_ID)) {
                player.materials[mid] = (player.materials[mid] || 0) + amt;
              }
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: `+${amt} minden nyersanyagból jóváírva!` });
              break;
            }
            case 'heal_full': {
              player.dead = false;
              player.hp = player.maxHp;
              player.mp = player.maxMp;
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: 'Életerő és Mana teljesen feltöltve!' });
              break;
            }
            case 'toggle_god': {
              player.godMode = !player.godMode;
              if (player.godMode) {
                player.dead = false;
                player.hp = player.maxHp;
                player.mp = player.maxMp;
              }
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: `Isten mód: ${player.godMode ? 'BEKAPCSOLVA' : 'KIKAPCSOLVA'}` });
              break;
            }
            case 'toggle_power': {
              player.adminPower = !player.adminPower;
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: `Admin Szuper Erő (+5000 ATK): ${player.adminPower ? 'BEKAPCSOLVA' : 'KIKAPCSOLVA'}` });
              break;
            }
            case 'give_mythic': {
              if (player.gearInventory.length >= MAX_GEAR_INVENTORY) {
                sendTo(meta.ws, { type: 'admin:result', ok: false, message: 'A hátizsák tele van!' });
                return;
              }
              const item = createGearOfRarity('mythic');
              player.gearInventory.push(item);
              const tpl = GEAR_BY_ID[item.templateId];
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: `Mitikus tárgy megkapva: ${tpl?.name ?? item.templateId}` });
              break;
            }
            case 'kill_nearby': {
              const realmId = player.activeDungeonId ?? null;
              let killedCount = 0;
              for (const mob of Array.from(mobs.values())) {
                if (mob.dead || (mob.dungeonId ?? null) !== realmId) continue;
                if (Math.hypot(mob.x - player.x, mob.z - player.z) <= 38) {
                  mob.hp = 0;
                  killedCount += 1;
                  processMobDefeat(player, mob, now);
                }
              }
              sendTo(meta.ws, { type: 'admin:result', ok: true, message: `${killedCount} közeli ellenség legyőzve.` });
              break;
            }
            case 'teleport_zone': {
              if (cmd.destinationId === 'town') {
                player.activeDungeonId = null;
                player.inHouse = false;
                player.x = 0;
                player.z = 4;
                player.y = groundHeightAt(0, 4);
                sendTo(meta.ws, { type: 'admin:result', ok: true, message: 'Teleportálva: Menedék' });
                return;
              }
              const dng = DUNGEONS.find((d) => d.id === cmd.destinationId);
              if (dng) {
                player.inHouse = false;
                player.activeDungeonId = dng.id;
                player.x = dng.x;
                player.z = dng.z + 15;
                player.y = 0;
                player.rotY = Math.PI;
                sendTo(meta.ws, { type: 'admin:result', ok: true, message: `Teleportálva: ${dng.name}` });
                return;
              }
              const way = WAYSTONE_DESTINATIONS.find((w) => w.id === cmd.destinationId);
              if (way) {
                player.inHouse = false;
                player.activeDungeonId = null;
                player.x = way.x;
                player.z = way.z;
                player.y = groundHeightAt(way.x, way.z);
                if (!player.discoveredZones.includes(way.zone)) {
                  player.discoveredZones.push(way.zone);
                }
                sendTo(meta.ws, { type: 'admin:result', ok: true, message: `Teleportálva: ${way.zone}` });
              }
              break;
            }
          }
          break;
        }
        case 'chat:send': {
          const clean = (msg.text || '').trim().slice(0, 140);
          if (!clean) return;
          pushChat({
            id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: player.name,
            heroClass: player.heroClass,
            text: clean,
            timestamp: Date.now(),
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      const existing = players.get(playerId);
      if (existing) {
        extractSaveProfile(existing);
        flushSavesToDisk();
      }
      players.delete(playerId);
      playerMetas.delete(playerId);
      if (existing) {
        pushChat({
          id: `sys-leave-${Date.now()}-${playerId}`,
          sender: 'Éterbérc Krónika',
          text: `${existing.name} elhagyta a birodalmat (haladás mentve).`,
          system: true,
          timestamp: Date.now(),
        });
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Éterbérc Online server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
