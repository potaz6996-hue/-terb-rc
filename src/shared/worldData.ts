import {
  CRAFTING_MATERIALS,
  CRAFT_BY_ID,
  CRAFT_RECIPES,
  HOUSE_FACILITIES,
  HOUSE_TIERS,
  MATERIAL_BY_ID,
  MOUNT_BY_ID,
  MOUNT_CATALOG,
  PET_BY_ID,
  PET_CATALOG,
  SKILL_TREE_BRANCH_META,
  SKILL_TREE_BY_ID,
  SKILL_TREE_NODES,
  STORY_CHAPTERS,
  SUMMONABLE_BOSSES,
  SUMMON_BOSS_BY_ID,
  UNIQUE_ABILITIES,
  computeSkillTreeBonuses,
  createDefaultHousingState,
} from './rpgCatalog';
import type {
  ComputedSkillTreeBonuses,
  CraftRecipeDef,
  CraftingMaterialDef,
  FacilityId,
  HouseFacilityDef,
  HouseTierDef,
  HousingState,
  MountDef,
  NetResourceNode,
  PetDef,
  ResourceNodeSpec,
  SkillTreeBranch,
  SkillTreeNodeDef,
  StoryChapterDef,
  SummonBossOption,
  UniqueAbilityDef,
} from './rpgCatalog';

export {
  CRAFTING_MATERIALS,
  CRAFT_BY_ID,
  CRAFT_RECIPES,
  HOUSE_FACILITIES,
  HOUSE_TIERS,
  MATERIAL_BY_ID,
  MOUNT_BY_ID,
  MOUNT_CATALOG,
  PET_BY_ID,
  PET_CATALOG,
  SKILL_TREE_BRANCH_META,
  SKILL_TREE_BY_ID,
  SKILL_TREE_NODES,
  STORY_CHAPTERS,
  SUMMONABLE_BOSSES,
  SUMMON_BOSS_BY_ID,
  UNIQUE_ABILITIES,
  computeSkillTreeBonuses,
  createDefaultHousingState,
};
export type {
  ComputedSkillTreeBonuses,
  CraftRecipeDef,
  CraftingMaterialDef,
  FacilityId,
  HouseFacilityDef,
  HouseTierDef,
  HousingState,
  MountDef,
  NetResourceNode,
  PetDef,
  ResourceNodeSpec,
  SkillTreeBranch,
  SkillTreeNodeDef,
  StoryChapterDef,
  SummonBossOption,
  UniqueAbilityDef,
};

export type HeroClassId =
  | 'knight'
  | 'archer'
  | 'mage'
  | 'berserker'
  | 'assassin'
  | 'paladin';

export type MobKind =
  | 'goblin'
  | 'shroom'
  | 'golem'
  | 'wolf'
  | 'boss'
  | 'warlord'
  | 'sporemother'
  | 'titan'
  | 'dragonlord'
  | 'crypt_guard'
  | 'void_stalker'
  | 'dungeon_overlord';

export type SummonBossKind = MobKind;

export type SkillKind =
  | 'melee'
  | 'projectile'
  | 'aoe'
  | 'heal'
  | 'lifesteal'
  | 'crit_strike'
  | 'buff'
  | 'meteor'
  | 'chain'
  | 'beam';

export interface SkillDefinition {
  id: string;
  name: string;
  categoryLabel: string;
  description: string;
  manaCost: number;
  cooldownSec: number;
  range: number;
  powerMultiplier: number;
  kind: SkillKind;
  accentHex: string;
  aoeRadius?: number;
  centeredOnTarget?: boolean;
}

export const MAX_SKILL_LEVEL = 5;
export const MAX_PLAYER_LEVEL = 200;

export function getXpForNextLevel(level: number): number {
  if (level >= MAX_PLAYER_LEVEL) return 0;
  return Math.round(90 + level * 62 + Math.pow(level, 1.62) * 10);
}

export interface MilestoneRewardInfo {
  level: number;
  gold: number;
  tickets: number;
  potions: number;
  skillPoints: number;
  gearRarity: 'rare' | 'epic' | 'legendary' | 'mythic';
  gearLabel: string;
}

export function getMilestoneRewardForLevel(level: number): MilestoneRewardInfo | null {
  if (level <= 0 || level % 5 !== 0) return null;
  const tickets = level % 25 === 0 ? 3 : level % 10 === 0 ? 2 : 1;
  let gearRarity: MilestoneRewardInfo['gearRarity'] = 'rare';
  let gearLabel = 'Ritka felszerelés';
  if (level % 50 === 0) {
    gearRarity = 'mythic';
    gearLabel = 'Mitikus kincs';
  } else if (level % 25 === 0) {
    gearRarity = 'legendary';
    gearLabel = 'Legendás felszerelés';
  } else if (level % 10 === 0) {
    gearRarity = 'epic';
    gearLabel = 'Epikus felszerelés';
  }
  return {
    level,
    gold: level * 55,
    tickets,
    potions: 2,
    skillPoints: 2,
    gearRarity,
    gearLabel,
  };
}

export function getNextMilestoneLevel(currentLevel: number): number | null {
  if (currentLevel >= MAX_PLAYER_LEVEL) return null;
  const next = Math.floor(currentLevel / 5) * 5 + 5;
  return next <= MAX_PLAYER_LEVEL ? next : MAX_PLAYER_LEVEL;
}

export const SKILL_LIBRARY: SkillDefinition[] = [
  {
    id: 'basic_strike',
    name: 'Pengecsapás',
    categoryLabel: 'Közelharci',
    description: 'Gyors, manaköltség nélküli közelharci vágás a célpontra.',
    manaCost: 0,
    cooldownSec: 0.65,
    range: 4.8,
    powerMultiplier: 1.0,
    kind: 'melee',
    accentHex: '#60A5FA',
  },
  {
    id: 'ether_bolt',
    name: 'Éterlövedék',
    categoryLabel: 'Távolsági',
    description: 'Manaköltség nélküli, gyors mágikus vagy íjász lövedék távolról.',
    manaCost: 0,
    cooldownSec: 0.68,
    range: 15.5,
    powerMultiplier: 0.98,
    kind: 'projectile',
    accentHex: '#34D399',
  },
  {
    id: 'whirlwind',
    name: 'Forgócsapás',
    categoryLabel: 'Területi',
    description: 'Körkörös pusztító csapás a hős körüli összes közeli szörnyre.',
    manaCost: 16,
    cooldownSec: 4.2,
    range: 6.5,
    powerMultiplier: 1.82,
    kind: 'aoe',
    accentHex: '#F59E0B',
    aoeRadius: 6.5,
    centeredOnTarget: false,
  },
  {
    id: 'fire_nova',
    name: 'Tűznova',
    categoryLabel: 'Területi',
    description: 'Robbanó tűzgömb, amely a célpontot és a környező ellenségeket is sebzi.',
    manaCost: 22,
    cooldownSec: 4.0,
    range: 15.0,
    powerMultiplier: 2.02,
    kind: 'aoe',
    accentHex: '#FB7185',
    aoeRadius: 6.2,
    centeredOnTarget: true,
  },
  {
    id: 'blood_cleave',
    name: 'Vérszívó Csapás',
    categoryLabel: 'Életelszívó',
    description: 'Brutális közelharci vágás, amely a sebzés 40%-át életerőként visszatölti.',
    manaCost: 18,
    cooldownSec: 4.8,
    range: 5.4,
    powerMultiplier: 1.72,
    kind: 'lifesteal',
    accentHex: '#EF4444',
  },
  {
    id: 'shadow_ambush',
    name: 'Árnyékszúrás',
    categoryLabel: 'Kritikus',
    description: 'Villámgyors lesből támadás dupla kritikus eséllyel.',
    manaCost: 20,
    cooldownSec: 4.8,
    range: 8.4,
    powerMultiplier: 1.92,
    kind: 'crit_strike',
    accentHex: '#2DD4BF',
  },
  {
    id: 'frost_lance',
    name: 'Fagygerely',
    categoryLabel: 'Távolsági',
    description: 'Jeges dárdalövedék, amely nagyot sebez és 3,5 mp-re lelassítja az ellenfelet.',
    manaCost: 18,
    cooldownSec: 3.6,
    range: 16.5,
    powerMultiplier: 1.9,
    kind: 'projectile',
    accentHex: '#38BDF8',
  },
  {
    id: 'holy_mend',
    name: 'Szent Gyógyítás',
    categoryLabel: 'Gyógyító',
    description: 'Azonnali fényhullám, amely visszaállítja a maximális életerőd jelentős részét.',
    manaCost: 20,
    cooldownSec: 7.0,
    range: 0,
    powerMultiplier: 0.44,
    kind: 'heal',
    accentHex: '#4ADE80',
  },
  {
    id: 'aether_shield',
    name: 'Éterpajzs',
    categoryLabel: 'Védelmi aura',
    description: '6 másodpercre 40%-kal csökkenti a kapott sebzést és +25% támadóerőt ad.',
    manaCost: 24,
    cooldownSec: 10.5,
    range: 0,
    powerMultiplier: 1.0,
    kind: 'buff',
    accentHex: '#FBBF24',
  },
  {
    id: 'meteor_judgement',
    name: 'Égbolt Ítélete',
    categoryLabel: 'Végső',
    description: 'Pusztító égi meteor-becsapódás a célponton és a mellette álló szörnyeken.',
    manaCost: 32,
    cooldownSec: 7.0,
    range: 16.5,
    powerMultiplier: 2.65,
    kind: 'meteor',
    accentHex: '#A855F7',
    aoeRadius: 5.2,
    centeredOnTarget: true,
  },
  // 12 New Unique Skills & Spells
  {
    id: 'chain_lightning',
    name: 'Láncvillám',
    categoryLabel: 'Lánc-mágia',
    description: 'Viharcikázás, amely akár 4 közeli célpontra is átugrik távolról.',
    manaCost: 24,
    cooldownSec: 4.5,
    range: 16.5,
    powerMultiplier: 1.95,
    kind: 'chain',
    accentHex: '#38BDF8',
    aoeRadius: 9.0,
    centeredOnTarget: true,
  },
  {
    id: 'frost_prison',
    name: 'Jégbörtön',
    categoryLabel: 'Fagyasztó AoE',
    description: 'Fagyrobbanás, amely megdermeszti és 4.5 mp-re lelassítja a környék összes szörnyét.',
    manaCost: 24,
    cooldownSec: 5.5,
    range: 14.5,
    powerMultiplier: 1.88,
    kind: 'aoe',
    accentHex: '#7DD3FC',
    aoeRadius: 6.8,
    centeredOnTarget: true,
  },
  {
    id: 'void_nova',
    name: 'Üresség-robbanás',
    categoryLabel: 'Sötét Mágia',
    description: 'Káosz-hullám a hős körül, amely nagy területen tépi szét az ellenségeket.',
    manaCost: 28,
    cooldownSec: 5.8,
    range: 7.5,
    powerMultiplier: 2.25,
    kind: 'aoe',
    accentHex: '#C084FC',
    aoeRadius: 7.5,
    centeredOnTarget: false,
  },
  {
    id: 'dragon_breath',
    name: 'Sárkánylehelet',
    categoryLabel: 'Tűz-varázs',
    description: 'Tűzoszlop és robbanó lángcsóva hatalmas pusztítással.',
    manaCost: 30,
    cooldownSec: 6.2,
    range: 14.0,
    powerMultiplier: 2.42,
    kind: 'aoe',
    accentHex: '#F97316',
    aoeRadius: 6.5,
    centeredOnTarget: true,
  },
  {
    id: 'holy_smite',
    name: 'Szent Villámcsapás',
    categoryLabel: 'Égi Csapás',
    description: 'Fénypöröly csap le az égből, extra sebzéssel és villámgyors találattal.',
    manaCost: 22,
    cooldownSec: 4.6,
    range: 12.0,
    powerMultiplier: 2.15,
    kind: 'meteor',
    accentHex: '#FDE047',
    aoeRadius: 4.0,
    centeredOnTarget: true,
  },
  {
    id: 'shadow_step',
    name: 'Árnyéktánc',
    categoryLabel: 'Kritikus',
    description: 'Árnyéksújtás garantáltan magas kritikus eséllyel és életelszívással.',
    manaCost: 24,
    cooldownSec: 5.4,
    range: 9.5,
    powerMultiplier: 2.1,
    kind: 'crit_strike',
    accentHex: '#14B8A6',
  },
  {
    id: 'battle_cry',
    name: 'Hadúr Csatakiáltása',
    categoryLabel: 'Csata-aura',
    description: 'Megnöveli a támadóerőt (+25%) és védelmet ad 7 mp-re, kisebb gyógyítással.',
    manaCost: 22,
    cooldownSec: 9.5,
    range: 0,
    powerMultiplier: 1.1,
    kind: 'buff',
    accentHex: '#EF4444',
  },
  {
    id: 'arcana_beam',
    name: 'Étersugár',
    categoryLabel: 'Sugár-mágia',
    description: 'Koncentrált lézerszerű éter-nyaláb extrém távolságra.',
    manaCost: 26,
    cooldownSec: 4.9,
    range: 18.0,
    powerMultiplier: 2.3,
    kind: 'beam',
    accentHex: '#818CF8',
  },
  {
    id: 'soul_drain',
    name: 'Lélekszívás',
    categoryLabel: 'Életelszívó',
    description: 'Sötét sugár, amely elszívja az ellenség életerejét és a sebzés 45%-ával gyógyít.',
    manaCost: 24,
    cooldownSec: 5.6,
    range: 13.0,
    powerMultiplier: 1.98,
    kind: 'lifesteal',
    accentHex: '#E11D48',
  },
  {
    id: 'earth_shatter',
    name: 'Földrengetés',
    categoryLabel: 'Területi',
    description: 'Hatalmas becsapódás a hős körül, amely szétzúzza a közeli hordákat.',
    manaCost: 26,
    cooldownSec: 5.8,
    range: 7.2,
    powerMultiplier: 2.3,
    kind: 'aoe',
    accentHex: '#D97706',
    aoeRadius: 7.2,
    centeredOnTarget: false,
  },
  {
    id: 'phoenix_wave',
    name: 'Főnix Szárnya',
    categoryLabel: 'Tűz & Gyógyítás',
    description: 'Tűzgyűrűvel perzseli a közeli ellenségeket és visszatölti az életerődet.',
    manaCost: 28,
    cooldownSec: 6.8,
    range: 8.5,
    powerMultiplier: 2.05,
    kind: 'lifesteal',
    accentHex: '#FB923C',
  },
  {
    id: 'celestial_judgment',
    name: 'Kozmikus Végső Ítélet',
    categoryLabel: 'Mitikus Végső',
    description: 'Csillagok pusztító csapása gigantikus sebzéssel a főellenségekre!',
    manaCost: 38,
    cooldownSec: 8.2,
    range: 17.0,
    powerMultiplier: 3.1,
    kind: 'meteor',
    accentHex: '#FBBF24',
    aoeRadius: 6.4,
    centeredOnTarget: true,
  },
];

export const SKILL_BY_ID: Record<string, SkillDefinition> = Object.fromEntries(
  SKILL_LIBRARY.map((s) => [s.id, s])
);

export function getSkillGoldUpgradeCost(currentLevel: number): number {
  return 65 * Math.max(1, currentLevel);
}

export function getScaledSkillStats(skill: SkillDefinition, level = 1, cdrPct = 0) {
  const clampedLevel = Math.max(1, Math.min(MAX_SKILL_LEVEL, level));
  const powerScale = 1 + (clampedLevel - 1) * 0.22;
  const cdScale = Math.pow(0.92, clampedLevel - 1) * Math.max(0.5, 1 - cdrPct);
  return {
    level: clampedLevel,
    powerMultiplier:
      skill.kind === 'heal'
        ? Math.min(0.95, skill.powerMultiplier + (clampedLevel - 1) * 0.08)
        : Number((skill.powerMultiplier * powerScale).toFixed(2)),
    cooldownSec: Number((skill.cooldownSec * cdScale).toFixed(2)),
    manaCost: skill.manaCost,
    buffDurationMs: 6000 + (clampedLevel - 1) * 1000,
  };
}

export interface HeroClassConfig {
  id: HeroClassId;
  name: string;
  title: string;
  description: string;
  baseHp: number;
  baseMp: number;
  baseAtk: number;
  moveSpeed: number;
  critBonus: number;
  accentHex: string;
  defaultSkills: [string, string, string, string];
}

export const HERO_CLASS_ORDER: HeroClassId[] = [
  'knight',
  'archer',
  'mage',
  'berserker',
  'assassin',
  'paladin',
];

export const HERO_CLASSES: Record<HeroClassId, HeroClassConfig> = {
  knight: {
    id: 'knight',
    name: 'Lovag',
    title: 'Éterpajzs Bajnok',
    description: 'Páncélozott frontvonalas karddal és pajzzsal, kiemelkedő túléléssel.',
    baseHp: 190,
    baseMp: 75,
    baseAtk: 22,
    moveSpeed: 10.6,
    critBonus: 0.14,
    accentHex: '#3B82F6',
    defaultSkills: ['basic_strike', 'whirlwind', 'holy_mend', 'aether_shield'],
  },
  archer: {
    id: 'archer',
    name: 'Íjász',
    title: 'Smaragd Vadász',
    description: 'Fürge távolsági harcos gyors nyilakkal és fagyasztó lövésekkel.',
    baseHp: 140,
    baseMp: 95,
    baseAtk: 25,
    moveSpeed: 12.0,
    critBonus: 0.22,
    accentHex: '#10B981',
    defaultSkills: ['ether_bolt', 'frost_lance', 'holy_mend', 'chain_lightning'],
  },
  mage: {
    id: 'mage',
    name: 'Mágus',
    title: 'Csillagláng Mester',
    description: 'Elemi varázsló pusztító tűznovával és hatalmas égi meteorral.',
    baseHp: 125,
    baseMp: 145,
    baseAtk: 28,
    moveSpeed: 11.0,
    critBonus: 0.18,
    accentHex: '#8B5CF6',
    defaultSkills: ['ether_bolt', 'fire_nova', 'arcana_beam', 'meteor_judgement'],
  },
  berserker: {
    id: 'berserker',
    name: 'Berserker',
    title: 'Vérvas Harcos',
    description: 'Kétkezes harci bárdos pusztító hatalmas alapsebzéssel és életelszívással.',
    baseHp: 175,
    baseMp: 70,
    baseAtk: 30,
    moveSpeed: 11.2,
    critBonus: 0.2,
    accentHex: '#EF4444',
    defaultSkills: ['basic_strike', 'earth_shatter', 'blood_cleave', 'dragon_breath'],
  },
  assassin: {
    id: 'assassin',
    name: 'Orgyilkos',
    title: 'Árnypenge Mester',
    description: 'Villámgyors kettős tőrös vadász rendkívüli mozgási és kritikus eséllyel.',
    baseHp: 145,
    baseMp: 90,
    baseAtk: 26,
    moveSpeed: 12.8,
    critBonus: 0.34,
    accentHex: '#06B6D4',
    defaultSkills: ['basic_strike', 'shadow_ambush', 'shadow_step', 'soul_drain'],
  },
  paladin: {
    id: 'paladin',
    name: 'Paplovag',
    title: 'Fénypöröly Őrző',
    description: 'Szent harci pörölyös hős erős védelmi aurával, gyógyítással és égi ítélettel.',
    baseHp: 185,
    baseMp: 115,
    baseAtk: 23,
    moveSpeed: 10.8,
    critBonus: 0.16,
    accentHex: '#F59E0B',
    defaultSkills: ['basic_strike', 'holy_smite', 'holy_mend', 'celestial_judgment'],
  },
};

export interface MobTemplate {
  kind: MobKind;
  name: string;
  level: number;
  maxHp: number;
  atk: number;
  xpReward: number;
  goldReward: number;
  aggroRadius: number;
  attackRange: number;
  speed: number;
  zoneName: string;
  isBoss?: boolean;
}

export const MOB_TEMPLATES: Record<MobKind, MobTemplate> = {
  goblin: {
    kind: 'goblin',
    name: 'Goblin Fosztogató',
    level: 2,
    maxHp: 75,
    atk: 9,
    xpReward: 42,
    goldReward: 16,
    aggroRadius: 10.5,
    attackRange: 2.5,
    speed: 4.9,
    zoneName: 'Zöldellő Rét',
  },
  shroom: {
    kind: 'shroom',
    name: 'Gombaszellem',
    level: 6,
    maxHp: 140,
    atk: 15,
    xpReward: 78,
    goldReward: 28,
    aggroRadius: 9.5,
    attackRange: 2.6,
    speed: 4.1,
    zoneName: 'Smaragd Berek',
  },
  golem: {
    kind: 'golem',
    name: 'Kristály Gólem',
    level: 14,
    maxHp: 320,
    atk: 24,
    xpReward: 185,
    goldReward: 65,
    aggroRadius: 11.0,
    attackRange: 3.1,
    speed: 3.7,
    zoneName: 'Kristály-kanyon',
  },
  wolf: {
    kind: 'wolf',
    name: 'Árnyékfarkas',
    level: 24,
    maxHp: 560,
    atk: 34,
    xpReward: 340,
    goldReward: 110,
    aggroRadius: 13.0,
    attackRange: 2.8,
    speed: 6.5,
    zoneName: 'Árnyék-liget',
  },
  boss: {
    kind: 'boss',
    name: 'Ősi Sárkányőrző',
    level: 45,
    maxHp: 2200,
    atk: 62,
    xpReward: 1450,
    goldReward: 520,
    aggroRadius: 16.0,
    attackRange: 4.4,
    speed: 4.8,
    zoneName: 'Sárkánybérc',
    isBoss: true,
  },
  warlord: {
    kind: 'warlord',
    name: 'Goblin Hadúr',
    level: 6,
    maxHp: 460,
    atk: 22,
    xpReward: 260,
    goldReward: 135,
    aggroRadius: 16.0,
    attackRange: 3.4,
    speed: 5.1,
    zoneName: 'Idéző Oltár',
    isBoss: true,
  },
  sporemother: {
    kind: 'sporemother',
    name: 'Spórakirálynő',
    level: 10,
    maxHp: 740,
    atk: 30,
    xpReward: 420,
    goldReward: 230,
    aggroRadius: 16.0,
    attackRange: 3.6,
    speed: 4.3,
    zoneName: 'Idéző Oltár',
    isBoss: true,
  },
  titan: {
    kind: 'titan',
    name: 'Éter-titán',
    level: 22,
    maxHp: 1650,
    atk: 48,
    xpReward: 1100,
    goldReward: 480,
    aggroRadius: 17.0,
    attackRange: 4.0,
    speed: 4.2,
    zoneName: 'Idéző Oltár',
    isBoss: true,
  },
  dragonlord: {
    kind: 'dragonlord',
    name: 'Lángoló Sárkányúr',
    level: 28,
    maxHp: 2350,
    atk: 60,
    xpReward: 1750,
    goldReward: 720,
    aggroRadius: 18.0,
    attackRange: 4.8,
    speed: 5.0,
    zoneName: 'Idéző Oltár',
    isBoss: true,
  },
  crypt_guard: {
    kind: 'crypt_guard',
    name: 'Kripta Csontőr',
    level: 32,
    maxHp: 780,
    atk: 40,
    xpReward: 520,
    goldReward: 160,
    aggroRadius: 20.0,
    attackRange: 2.9,
    speed: 5.0,
    zoneName: 'Dungeon',
  },
  void_stalker: {
    kind: 'void_stalker',
    name: 'Mélységi Árnydémon',
    level: 75,
    maxHp: 2900,
    atk: 78,
    xpReward: 2400,
    goldReward: 620,
    aggroRadius: 22.0,
    attackRange: 3.1,
    speed: 5.8,
    zoneName: 'Dungeon',
  },
  dungeon_overlord: {
    kind: 'dungeon_overlord',
    name: 'Káosz Sárkányúr',
    level: 140,
    maxHp: 14000,
    atk: 145,
    xpReward: 14000,
    goldReward: 4200,
    aggroRadius: 24.0,
    attackRange: 4.6,
    speed: 5.2,
    zoneName: 'Dungeon',
    isBoss: true,
  },
};

export interface DungeonDef {
  id: string;
  name: string;
  subtitle: string;
  recommendedLevel: number;
  x: number;
  z: number;
  radius: number;
  accentHex: string;
  floorHex: number;
  mobKind: MobKind;
  mobCount: number;
  mobLevel: number;
  mobHp: number;
  mobAtk: number;
  mobXp: number;
  mobGold: number;
  bossKind: MobKind;
  bossName: string;
  bossLevel: number;
  bossHp: number;
  bossAtk: number;
  bossXp: number;
  bossGold: number;
  ticketReward: number;
  dropRarity: GearRarity;
  dropMaterialId: string;
}

export const DUNGEON_ARENA_RADIUS = 25;
export const HOUSING_ARENA_X = 12000;
export const HOUSING_ARENA_Z = 0;
export const HOUSING_ARENA_RADIUS = 30;

// 10 Instanced Dungeons at x = 8000 spaced cleanly along Z
export const DUNGEONS: DungeonDef[] = [
  {
    id: 'dungeon-crypt',
    name: 'Ősi Kripta-katakomba',
    subtitle: 'Fáklyafényes kőkamra élőhalott őrökkel kezdőknek.',
    recommendedLevel: 5,
    x: 8000,
    z: -1800,
    radius: DUNGEON_ARENA_RADIUS,
    accentHex: '#34D399',
    floorHex: 0x1e293b,
    mobKind: 'crypt_guard',
    mobCount: 5,
    mobLevel: 8,
    mobHp: 260,
    mobAtk: 18,
    mobXp: 240,
    mobGold: 85,
    bossKind: 'warlord',
    bossName: 'Malakor, a Kripta Őre',
    bossLevel: 14,
    bossHp: 1100,
    bossAtk: 34,
    bossXp: 1100,
    bossGold: 420,
    ticketReward: 1,
    dropRarity: 'rare',
    dropMaterialId: 'mat_iron',
  },
  {
    id: 'dungeon-spore',
    name: 'Mérgező Spórabarlang',
    subtitle: 'Smaragd berek alatti izzó gomba-katakomba.',
    recommendedLevel: 18,
    x: 8000,
    z: -1400,
    radius: DUNGEON_ARENA_RADIUS,
    accentHex: '#10B981',
    floorHex: 0x064e3b,
    mobKind: 'shroom',
    mobCount: 5,
    mobLevel: 20,
    mobHp: 620,
    mobAtk: 32,
    mobXp: 580,
    mobGold: 165,
    bossKind: 'sporemother',
    bossName: 'Zöldpenész Királynő',
    bossLevel: 28,
    bossHp: 2650,
    bossAtk: 52,
    bossXp: 2600,
    bossGold: 880,
    ticketReward: 1,
    dropRarity: 'epic',
    dropMaterialId: 'mat_timber',
  },
  {
    id: 'dungeon-crystal',
    name: 'Kristály-labirintus Mélysége',
    subtitle: 'Rúnázott csarnok Éter-gólemekkel és a Kristály-titánnal.',
    recommendedLevel: 35,
    x: 8000,
    z: -1000,
    radius: DUNGEON_ARENA_RADIUS,
    accentHex: '#38BDF8',
    floorHex: 0x172554,
    mobKind: 'golem',
    mobCount: 5,
    mobLevel: 38,
    mobHp: 1450,
    mobAtk: 50,
    mobXp: 1350,
    mobGold: 340,
    bossKind: 'titan',
    bossName: 'Kaelen, a Mélységi Titán',
    bossLevel: 50,
    bossHp: 5600,
    bossAtk: 82,
    bossXp: 5800,
    bossGold: 1850,
    ticketReward: 2,
    dropRarity: 'epic',
    dropMaterialId: 'mat_shard',
  },
  {
    id: 'dungeon-shadow',
    name: 'Árnyék-kolostor Romjai',
    subtitle: 'Sötét szellemliget démoni őrséggel.',
    recommendedLevel: 55,
    x: 8000,
    z: -600,
    radius: DUNGEON_ARENA_RADIUS,
    accentHex: '#A855F7',
    floorHex: 0x2e1065,
    mobKind: 'void_stalker',
    mobCount: 5,
    mobLevel: 58,
    mobHp: 2800,
    mobAtk: 74,
    mobXp: 2800,
    mobGold: 620,
    bossKind: 'crypt_guard',
    bossName: 'Vespera, az Árnyékapát',
    bossLevel: 72,
    bossHp: 11200,
    bossAtk: 118,
    bossXp: 12000,
    bossGold: 3200,
    ticketReward: 2,
    dropRarity: 'legendary',
    dropMaterialId: 'mat_shadowcloth',
  },
  {
    id: 'dungeon-frost',
    name: 'Öröktél Jégcsarnoka',
    subtitle: 'Fagyott királyság mélyén rejlő jégkripta.',
    recommendedLevel: 75,
    x: 8000,
    z: -200,
    radius: DUNGEON_ARENA_RADIUS,
    accentHex: '#7DD3FC',
    floorHex: 0x0c4a6e,
    mobKind: 'golem',
    mobCount: 6,
    mobLevel: 80,
    mobHp: 5400,
    mobAtk: 105,
    mobXp: 5400,
    mobGold: 1050,
    bossKind: 'titan',
    bossName: 'Borealis, a Fagyott Titán',
    bossLevel: 94,
    bossHp: 22000,
    bossAtk: 162,
    bossXp: 23500,
    bossGold: 5200,
    ticketReward: 2,
    dropRarity: 'legendary',
    dropMaterialId: 'mat_rune',
  },
  {
    id: 'dungeon-ember',
    name: 'Tűzkovács Kohója',
    subtitle: 'Izzó láva által ölelt kohó-kazamata.',
    recommendedLevel: 98,
    x: 8000,
    z: 200,
    radius: DUNGEON_ARENA_RADIUS,
    accentHex: '#F97316',
    floorHex: 0x431407,
    mobKind: 'void_stalker',
    mobCount: 6,
    mobLevel: 102,
    mobHp: 9600,
    mobAtk: 142,
    mobXp: 9800,
    mobGold: 1800,
    bossKind: 'dragonlord',
    bossName: 'Vulcan, a Kohó Sárkányura',
    bossLevel: 118,
    bossHp: 39000,
    bossAtk: 215,
    bossXp: 42000,
    bossGold: 8200,
    ticketReward: 3,
    dropRarity: 'legendary',
    dropMaterialId: 'mat_firecore',
  },
  {
    id: 'dungeon-sand',
    name: 'Arany Fáraó Síremléke',
    subtitle: 'Napfény-sivatag alatti elfeledett királysír.',
    recommendedLevel: 122,
    x: 8000,
    z: 600,
    radius: DUNGEON_ARENA_RADIUS,
    accentHex: '#FBBF24',
    floorHex: 0x451a03,
    mobKind: 'crypt_guard',
    mobCount: 6,
    mobLevel: 126,
    mobHp: 16500,
    mobAtk: 185,
    mobXp: 17000,
    mobGold: 2900,
    bossKind: 'titan',
    bossName: 'Amun-Kor, a Napisten',
    bossLevel: 142,
    bossHp: 64000,
    bossAtk: 275,
    bossXp: 72000,
    bossGold: 12500,
    ticketReward: 3,
    dropRarity: 'mythic',
    dropMaterialId: 'mat_dragonscale',
  },
  {
    id: 'dungeon-dragonvault',
    name: 'Sárkánykirály Kincstára',
    subtitle: 'Sárkánybérc szívében megbújó ősi barlang.',
    recommendedLevel: 148,
    x: 8000,
    z: 1000,
    radius: DUNGEON_ARENA_RADIUS,
    accentHex: '#EF4444',
    floorHex: 0x3b0764,
    mobKind: 'void_stalker',
    mobCount: 6,
    mobLevel: 152,
    mobHp: 28000,
    mobAtk: 245,
    mobXp: 29000,
    mobGold: 4600,
    bossKind: 'dragonlord',
    bossName: 'Drakoth, az Ezerszárnyú',
    bossLevel: 168,
    bossHp: 98000,
    bossAtk: 360,
    bossXp: 118000,
    bossGold: 19000,
    ticketReward: 4,
    dropRarity: 'mythic',
    dropMaterialId: 'mat_dragonscale',
  },
  {
    id: 'dungeon-abyss',
    name: 'Káosz-citadella Szentélye',
    subtitle: 'Végjáték kazamata Lv.170+ hősöknek Morvath Sárkányúrral!',
    recommendedLevel: 175,
    x: 8000,
    z: 1400,
    radius: DUNGEON_ARENA_RADIUS,
    accentHex: '#F43F5E',
    floorHex: 0x2a121b,
    mobKind: 'void_stalker',
    mobCount: 6,
    mobLevel: 178,
    mobHp: 46000,
    mobAtk: 315,
    mobXp: 48000,
    mobGold: 7200,
    bossKind: 'dungeon_overlord',
    bossName: 'Morvath, a Káosz Sárkányúr',
    bossLevel: 190,
    bossHp: 150000,
    bossAtk: 460,
    bossXp: 195000,
    bossGold: 29000,
    ticketReward: 5,
    dropRarity: 'mythic',
    dropMaterialId: 'mat_mythic_essence',
  },
  {
    id: 'dungeon-omega',
    name: 'Öröklét Végzete (Lv.200)',
    subtitle: 'A legerősebb kozmikus próba Éterbérc legyőzhetetlen bajnokainak!',
    recommendedLevel: 195,
    x: 8000,
    z: 1800,
    radius: DUNGEON_ARENA_RADIUS,
    accentHex: '#FDE047',
    floorHex: 0x090d16,
    mobKind: 'void_stalker',
    mobCount: 6,
    mobLevel: 198,
    mobHp: 72000,
    mobAtk: 390,
    mobXp: 82000,
    mobGold: 11500,
    bossKind: 'dungeon_overlord',
    bossName: 'Omega Aeterion, az Univerzum Őre',
    bossLevel: 200,
    bossHp: 240000,
    bossAtk: 580,
    bossXp: 350000,
    bossGold: 52000,
    ticketReward: 8,
    dropRarity: 'mythic',
    dropMaterialId: 'mat_mythic_essence',
  },
];

// 14 Zones across 10000x10000 Open World (-5000..+5000)
export interface WorldZoneDef {
  id: string;
  name: string;
  levelRange: string;
  recommendedLevel: number;
  centerX: number;
  centerZ: number;
  colorHex: string;
  description: string;
}

export const WORLD_ZONES: WorldZoneDef[] = [
  { id: 'z_town', name: 'Éterbérc Menedék (Város)', levelRange: 'Biztonságos', recommendedLevel: 1, centerX: 0, centerZ: 0, colorHex: '#38BDF8', description: 'Központi főtér NPC-kkel, Birtokkapuval és Világkapuval.' },
  { id: 'z_meadow', name: 'Zöldellő Rét', levelRange: 'Lv.1–12', recommendedLevel: 1, centerX: 120, centerZ: -40, colorHex: '#4ADE80', description: 'Kezdő füves lankák goblinokkal és erdei gombákkal.' },
  { id: 'z_emerald', name: 'Smaragd Berek', levelRange: 'Lv.12–25', recommendedLevel: 12, centerX: 460, centerZ: 120, colorHex: '#10B981', description: 'Sűrű keleti tölgyesek ritka alapanyagokkal.' },
  { id: 'z_crystal', name: 'Kristály-kanyon', levelRange: 'Lv.25–40', recommendedLevel: 25, centerX: 40, centerZ: 520, colorHex: '#22D3EE', description: 'Izzó éterkristályokkal teli déli szurdok.' },
  { id: 'z_shadow', name: 'Árnyék-liget', levelRange: 'Lv.40–55', recommendedLevel: 40, centerX: -480, centerZ: 160, colorHex: '#A855F7', description: 'Sötét nyugati erdőség gyors árnyékfarkasokkal.' },
  { id: 'z_ruins', name: 'Északi Rúnaromok', levelRange: 'Lv.55–72', recommendedLevel: 55, centerX: 20, centerZ: -640, colorHex: '#818CF8', description: 'Ősi rúnakövek és elfeledett templomok.' },
  { id: 'z_mire', name: 'Ködös Lápvidék', levelRange: 'Lv.72–90', recommendedLevel: 72, centerX: -1350, centerZ: 1250, colorHex: '#2DD4BF', description: 'Mérgező lápok és sűrű ködben rejlő kincsek.' },
  { id: 'z_frost', name: 'Örök Tél Felföldje', levelRange: 'Lv.90–108', recommendedLevel: 90, centerX: -120, centerZ: -2650, colorHex: '#BAE6FD', description: 'Havas északi hegységek jégsárkányokkal és óriásokkal.' },
  { id: 'z_ember', name: 'Keleti Tűzmező', levelRange: 'Lv.108–126', recommendedLevel: 108, centerX: 1680, centerZ: 140, colorHex: '#F97316', description: 'Lávafolyamok és obszidián sziklák vidéke.' },
  { id: 'z_desert', name: 'Napfény-sivatag', levelRange: 'Lv.126–144', recommendedLevel: 126, centerX: 2550, centerZ: 2500, colorHex: '#FBBF24', description: 'Végtelen aranyhomok és fáraó-romok.' },
  { id: 'z_dragon', name: 'Sárkánybérc', levelRange: 'Lv.144–162', recommendedLevel: 144, centerX: -2450, centerZ: -2450, colorHex: '#EF4444', description: 'Meredek hegygerincek ősi sárkányokkal.' },
  { id: 'z_obsidian', name: 'Obszidián Kráter', levelRange: 'Lv.162–178', recommendedLevel: 162, centerX: 3650, centerZ: -650, colorHex: '#F43F5E', description: 'Vulkanikus kráter hatalmas tűzgólemekkel.' },
  { id: 'z_starlight', name: 'Csillagfény-fennsík', levelRange: 'Lv.178–190', recommendedLevel: 178, centerX: -250, centerZ: 3450, colorHex: '#E879F9', description: 'Kozmikus energiákban fürdő déli magaslat.' },
  { id: 'z_chaos', name: 'Káosz-hasadék (Végső Orom)', levelRange: 'Lv.190–200', recommendedLevel: 190, centerX: -3600, centerZ: 1100, colorHex: '#FB7185', description: 'A 10000×10000 világ legszélső, halálos végjátéka.' },
];

export interface BossShrineDef {
  id: string;
  name: string;
  zone: string;
  x: number;
  z: number;
  colorHex: string;
}

export const BOSS_SHRINES: BossShrineDef[] = [
  { id: 'shrine-meadow', name: 'Keleti Rúnakör Oltár', zone: 'Zöldellő Rét', x: 92, z: -26, colorHex: '#34D399' },
  { id: 'shrine-emerald', name: 'Smaragd Oltár', zone: 'Smaragd Berek', x: 460, z: 120, colorHex: '#10B981' },
  { id: 'shrine-crystal', name: 'Kristály-szentély Oltár', zone: 'Kristály-kanyon', x: 40, z: 520, colorHex: '#38BDF8' },
  { id: 'shrine-forest', name: 'Ősi Liget Oltár', zone: 'Árnyék-liget', x: -480, z: 160, colorHex: '#A78BFA' },
  { id: 'shrine-ruins', name: 'Rúnaromok Oltára', zone: 'Északi Rúnaromok', x: 20, z: -640, colorHex: '#818CF8' },
  { id: 'shrine-mire', name: 'Ködös Láp Oltár', zone: 'Ködös Lápvidék', x: -1350, z: 1250, colorHex: '#2DD4BF' },
  { id: 'shrine-frost', name: 'Öröktél Fagyoltár', zone: 'Örök Tél Felföldje', x: -120, z: -2650, colorHex: '#7DD3FC' },
  { id: 'shrine-ember', name: 'Tűzmező Oltár', zone: 'Keleti Tűzmező', x: 1680, z: 140, colorHex: '#FB7185' },
  { id: 'shrine-desert', name: 'Napfény Oltár', zone: 'Napfény-sivatag', x: 2550, z: 2500, colorHex: '#FBBF24' },
  { id: 'shrine-dragon', name: 'Sárkány-oltár', zone: 'Sárkánybérc', x: -2450, z: -2450, colorHex: '#F97316' },
  { id: 'shrine-obsidian', name: 'Obszidián Oltár', zone: 'Obszidián Kráter', x: 3650, z: -650, colorHex: '#F43F5E' },
  { id: 'shrine-chaos', name: 'Káosz-hasadék Oltár', zone: 'Káosz-hasadék (Végső Orom)', x: -3600, z: 1100, colorHex: '#E879F9' },
];

export interface NetShrineState {
  id: string;
  activeMobId: string | null;
  cooldownUntil: number;
  lastSummoner?: string;
}

export interface WaystoneTarget {
  id: string;
  name: string;
  zone: string;
  recommendedLevel: number;
  x: number;
  z: number;
}

export const WAYSTONE_DESTINATIONS: WaystoneTarget[] = [
  { id: 'wp-meadow', name: 'Zöldellő Rét (Lv.1+)', zone: 'Zöldellő Rét', recommendedLevel: 1, x: 74, z: -20 },
  { id: 'wp-emerald', name: 'Smaragd Berek (Lv.12+)', zone: 'Smaragd Berek', recommendedLevel: 12, x: 438, z: 112 },
  { id: 'wp-crystal', name: 'Kristály-kanyon (Lv.25+)', zone: 'Kristály-kanyon', recommendedLevel: 25, x: 32, z: 496 },
  { id: 'wp-forest', name: 'Árnyék-liget (Lv.40+)', zone: 'Árnyék-liget', recommendedLevel: 40, x: -456, z: 148 },
  { id: 'wp-ruins', name: 'Északi Rúnaromok (Lv.55+)', zone: 'Északi Rúnaromok', recommendedLevel: 55, x: 16, z: -616 },
  { id: 'wp-mire', name: 'Ködös Lápvidék (Lv.72+)', zone: 'Ködös Lápvidék', recommendedLevel: 72, x: -1324, z: 1236 },
  { id: 'wp-frost', name: 'Örök Tél Felföldje (Lv.90+)', zone: 'Örök Tél Felföldje', recommendedLevel: 90, x: -110, z: -2624 },
  { id: 'wp-ember', name: 'Keleti Tűzmező (Lv.108+)', zone: 'Keleti Tűzmező', recommendedLevel: 108, x: 1656, z: 132 },
  { id: 'wp-desert', name: 'Napfény-sivatag (Lv.126+)', zone: 'Napfény-sivatag', recommendedLevel: 126, x: 2524, z: 2480 },
  { id: 'wp-dragon', name: 'Sárkánybérc (Lv.144+)', zone: 'Sárkánybérc', recommendedLevel: 144, x: -2424, z: -2432 },
  { id: 'wp-obsidian', name: 'Obszidián Kráter (Lv.162+)', zone: 'Obszidián Kráter', recommendedLevel: 162, x: 3624, z: -640 },
  { id: 'wp-starlight', name: 'Csillagfény-fennsík (Lv.178+)', zone: 'Csillagfény-fennsík', recommendedLevel: 178, x: -240, z: 3430 },
  { id: 'wp-chaos', name: 'Káosz-hasadék (Lv.190+)', zone: 'Káosz-hasadék (Végső Orom)', recommendedLevel: 190, x: -3572, z: 1084 },
];

export const RESOURCE_NODE_SPECS: ResourceNodeSpec[] = [
  { id: 'res-1', name: 'Vasérc-telér', materialId: 'mat_iron', x: 52, z: -36, colorHex: '#94A3B8' },
  { id: 'res-2', name: 'Ősfa Rönk', materialId: 'mat_timber', x: 86, z: 32, colorHex: '#A16207' },
  { id: 'res-3', name: 'Vasérc-telér', materialId: 'mat_iron', x: 420, z: 85, colorHex: '#94A3B8' },
  { id: 'res-4', name: 'Ősfa Liget', materialId: 'mat_timber', x: 495, z: 160, colorHex: '#A16207' },
  { id: 'res-5', name: 'Éterkristály-telér', materialId: 'mat_shard', x: 16, z: 485, colorHex: '#38BDF8' },
  { id: 'res-6', name: 'Éterkristály-telér', materialId: 'mat_shard', x: 84, z: 548, colorHex: '#38BDF8' },
  { id: 'res-7', name: 'Árnyékszövet-csomó', materialId: 'mat_shadowcloth', x: -450, z: 195, colorHex: '#2DD4BF' },
  { id: 'res-8', name: 'Rúnakő-oszlop', materialId: 'mat_rune', x: -12, z: -600, colorHex: '#A855F7' },
  { id: 'res-9', name: 'Árnyékszövet-csomó', materialId: 'mat_shadowcloth', x: -1310, z: 1210, colorHex: '#2DD4BF' },
  { id: 'res-10', name: 'Rúnakő-telér', materialId: 'mat_rune', x: -85, z: -2610, colorHex: '#A855F7' },
  { id: 'res-11', name: 'Tűzmag-gejzír', materialId: 'mat_firecore', x: 1635, z: 105, colorHex: '#F97316' },
  { id: 'res-12', name: 'Sárkánypikkely-lelőhely', materialId: 'mat_dragonscale', x: -2410, z: -2415, colorHex: '#F59E0B' },
  { id: 'res-13', name: 'Tűzmag-telér', materialId: 'mat_firecore', x: 3600, z: -610, colorHex: '#F97316' },
  { id: 'res-14', name: 'Mitikus Esszencia-forrás', materialId: 'mat_mythic_essence', x: -3560, z: 1070, colorHex: '#FB7185' },
  { id: 'res-15', name: 'Éterkristály-telér', materialId: 'mat_shard', x: -215, z: 3420, colorHex: '#38BDF8' },
  { id: 'res-16', name: 'Rúnakő-telér', materialId: 'mat_rune', x: 2515, z: 2460, colorHex: '#A855F7' },
];

export interface QuestDefinition {
  id: string;
  title: string;
  giver: string;
  description: string;
  targetKind: MobKind;
  targetCount: number;
  xpReward: number;
  goldReward: number;
}

export const QUESTS: QuestDefinition[] = [
  { id: 'q-goblin', title: 'A Zöldellő Rét megtisztítása', giver: 'Aldric Főstrázsa', description: 'Győzz le 3 Goblin Fosztogatót a réten.', targetKind: 'goblin', targetCount: 3, xpReward: 140, goldReward: 85 },
  { id: 'q-shroom', title: 'Spóraveszély', giver: 'Lyra Gyógyfüves', description: 'Semmisíts meg 4 Gombaszellemet a berekben.', targetKind: 'shroom', targetCount: 4, xpReward: 320, goldReward: 160 },
  { id: 'q-golem', title: 'Élő kristályok', giver: 'Torin Kovács', description: 'Zúzz szét 4 Kristály Gólemet a kanyonban.', targetKind: 'golem', targetCount: 4, xpReward: 740, goldReward: 310 },
  { id: 'q-wolf', title: 'Árnyékfalka vadászata', giver: 'Kaelen Vadász', description: 'Győzz le 5 Árnyékfarkast a sötét ligetben.', targetKind: 'wolf', targetCount: 5, xpReward: 1650, goldReward: 540 },
  { id: 'q-warlord', title: 'Az Idéző Oltár próbája', giver: 'Aldric Főstrázsa', description: 'Győzz le 1 Goblin Hadúr főellenséget!', targetKind: 'warlord', targetCount: 1, xpReward: 680, goldReward: 360 },
  { id: 'q-sporemother', title: 'Spórakirálynő legyőzése', giver: 'Lyra Gyógyfüves', description: 'Idézz meg és győzz le 1 Spórakirálynőt!', targetKind: 'sporemother', targetCount: 1, xpReward: 1200, goldReward: 520 },
  { id: 'q-titan', title: 'Az Éter-titánok bukása', giver: 'Torin Kovács', description: 'Győzz le 2 Éter-titánt oltárokon vagy kazamatákban.', targetKind: 'titan', targetCount: 2, xpReward: 4200, goldReward: 1450 },
  { id: 'q-boss', title: 'A Sárkányőrző legendája', giver: 'Aldric Főstrázsa', description: 'Győzd le az Ősi Sárkányőrzőt!', targetKind: 'boss', targetCount: 1, xpReward: 6500, goldReward: 1900 },
  { id: 'q-dragonlord', title: 'Sárkányurak végzete', giver: 'Torin Kovács', description: 'Győzz le 2 Lángoló Sárkányurat az oltárokon vagy kazamatákban.', targetKind: 'dragonlord', targetCount: 2, xpReward: 14000, goldReward: 4200 },
  { id: 'q-overlord', title: 'Káosz-urak elpusztítása', giver: 'Éterbérc Tanácsa', description: 'Győzz le 1 Káosz Sárkányúr főellenséget!', targetKind: 'dungeon_overlord', targetCount: 1, xpReward: 42000, goldReward: 9500 },
];

export const WEAPON_TIERS = [
  { tier: 1, name: 'Kezdő Vasfegyver', bonusAtk: 0, upgradeCost: 80 },
  { tier: 2, name: 'Edzett Acélfegyver', bonusAtk: 14, upgradeCost: 180 },
  { tier: 3, name: 'Rúnázott Holdpenge', bonusAtk: 34, upgradeCost: 340 },
  { tier: 4, name: 'Éteri Csillagereklye', bonusAtk: 66, upgradeCost: 620 },
  { tier: 5, name: 'Sárkányláng Istenpenge', bonusAtk: 112, upgradeCost: 0 },
];

export const PLAYABLE_RADIUS = 5000; // 10000 x 10000 open world (-5000 .. +5000)

function rawTerrainHills(x: number, z: number): number {
  return (
    Math.sin(x * 0.022) * Math.cos(z * 0.022) * 3.1 +
    Math.sin((x + z) * 0.011) * 2.2 +
    Math.cos(x * 0.048 - z * 0.04) * 0.9
  );
}

export function groundHeightAt(x: number, z: number): number {
  // Instanced Dungeons (x=8000) & Personal Housing Estates (x=12000) sit on flat terrain y=0
  if (x > 6500) return 0;

  const dist = Math.hypot(x, z);
  // Flat Sanctuary Town plaza around origin
  if (dist <= 20) return 0;

  // Smooth flattenings around Boss Shrines
  for (const shrine of BOSS_SHRINES) {
    const sd = Math.hypot(x - shrine.x, z - shrine.z);
    if (sd < 12) {
      const baseH = rawTerrainHills(shrine.x, shrine.z);
      const blend = Math.max(0, Math.min(1, (sd - 6.0) / 6.0));
      const rawH = rawTerrainHills(x, z);
      return baseH * (1 - blend) + rawH * blend;
    }
  }

  // Smooth flattenings around Waystones
  for (const wp of WAYSTONE_DESTINATIONS) {
    const wd = Math.hypot(x - wp.x, z - wp.z);
    if (wd < 8) {
      const baseH = rawTerrainHills(wp.x, wp.z);
      const blend = Math.max(0, Math.min(1, (wd - 3.5) / 4.5));
      const rawH = rawTerrainHills(x, z);
      return baseH * (1 - blend) + rawH * blend;
    }
  }

  const valleyBlend = Math.min(1, Math.max(0, (dist - 20) / 20));
  const gentleHills = rawTerrainHills(x, z) * valleyBlend;

  // Massive outer mountain ring beyond playable 5000m radius
  if (dist > 4980) {
    const ridgeT = Math.min(1, (dist - 4980) / 140);
    const angle = Math.atan2(z, x);
    const ridge =
      ridgeT * ridgeT * 75 +
      Math.sin(angle * 15) * ridgeT * 10 +
      Math.cos(angle * 29) * ridgeT * 4.5;
    return gentleHills + ridge;
  }

  return gentleHills;
}

export function zoneNameAt(
  x: number,
  z: number,
  activeDungeonId?: string | null,
  inHouse?: boolean
): string {
  if (inHouse || x >= 10500) {
    return 'Saját Birtok & Otthon';
  }
  if (activeDungeonId) {
    const d = DUNGEONS.find((dn) => dn.id === activeDungeonId);
    if (d) return `Dungeon: ${d.name}`;
  }
  if (x > 6500 && x < 10500) {
    const nearDungeon = DUNGEONS.find((dn) => Math.hypot(x - dn.x, z - dn.z) <= dn.radius + 12);
    if (nearDungeon) return `Dungeon: ${nearDungeon.name}`;
  }
  const dist = Math.hypot(x, z);
  if (dist <= 26) return 'Éterbérc Menedék (Város)';
  if (x < -2150 && z > -900) return 'Káosz-hasadék (Végső Orom)';
  if (x < -900 && z <= -900) return 'Sárkánybérc';
  if (x > 2550 && z < 1500) return 'Obszidián Kráter';
  if (x > 850 && z >= 1350) return 'Napfény-sivatag';
  if (z < -1180) return 'Örök Tél Felföldje';
  if (z > 2050 && x >= -1600 && x <= 1400) return 'Csillagfény-fennsík';
  if (x < -550 && z >= 580) return 'Ködös Lápvidék';
  if (x > 740) return 'Keleti Tűzmező';
  if (z < -140 && Math.abs(x) <= 720) return 'Északi Rúnaromok';
  if (x < -80 && z >= -420 && z < 650) return 'Árnyék-liget';
  if (z > 140 && x >= -400 && x <= 440) return 'Kristály-kanyon';
  if (x > 220) return 'Smaragd Berek';
  return 'Zöldellő Rét';
}

export function isBossKind(kind: MobKind): boolean {
  return Boolean(MOB_TEMPLATES[kind]?.isBoss);
}

export type EquipSlot = 'weapon' | 'armor' | 'helm' | 'relic';
export type GearRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export const EQUIP_SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: 'Fegyver',
  armor: 'Páncél',
  helm: 'Sisak',
  relic: 'Ereklye',
};

export const RARITY_META: Record<
  GearRarity,
  { label: string; colorHex: string; tier: number; enhanceMult: number; sellBase: number }
> = {
  common: { label: 'Közönséges', colorHex: '#94A3B8', tier: 1, enhanceMult: 1.0, sellBase: 25 },
  rare: { label: 'Ritka', colorHex: '#38BDF8', tier: 2, enhanceMult: 1.35, sellBase: 65 },
  epic: { label: 'Epikus', colorHex: '#A855F7', tier: 3, enhanceMult: 1.8, sellBase: 160 },
  legendary: { label: 'Legendás', colorHex: '#F59E0B', tier: 4, enhanceMult: 2.5, sellBase: 360 },
  mythic: { label: 'Mitikus', colorHex: '#FB7185', tier: 5, enhanceMult: 3.4, sellBase: 780 },
};

export interface GearTemplate {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: GearRarity;
  atkBonus: number;
  hpBonus: number;
  mpBonus: number;
  defPct: number;
  critPct: number;
  shopPrice: number; // 0 = Gacha/Craft/Drop exclusive
  uniqueAbilityId?: string;
}

export interface GearInstance {
  uid: string;
  templateId: string;
  enhanceLevel: number; // 0..10
}

export interface GachaPullEntry {
  gear: GearInstance;
  isNew: boolean;
}

export const MAX_GEAR_ENHANCE = 10;
export const MAX_GEAR_INVENTORY = 80;
export const GACHA_SINGLE_GOLD = 100;
export const GACHA_TEN_GOLD = 900;
export const GACHA_PITY_MYTHIC = 50;

export const GEAR_CATALOG: GearTemplate[] = [
  // Weapons
  { id: 'wpn_iron', name: 'Kezdő Vaspenge', slot: 'weapon', rarity: 'common', atkBonus: 8, hpBonus: 0, mpBonus: 0, defPct: 0, critPct: 0.01, shopPrice: 70 },
  { id: 'wpn_steel', name: 'Edzett Acélkard', slot: 'weapon', rarity: 'rare', atkBonus: 18, hpBonus: 12, mpBonus: 0, defPct: 0, critPct: 0.03, shopPrice: 185 },
  { id: 'wpn_rune', name: 'Rúnázott Holdpenge', slot: 'weapon', rarity: 'epic', atkBonus: 36, hpBonus: 25, mpBonus: 12, defPct: 0, critPct: 0.06, shopPrice: 430 },
  { id: 'wpn_star', name: 'Égi Csillagkard', slot: 'weapon', rarity: 'legendary', atkBonus: 68, hpBonus: 48, mpBonus: 26, defPct: 0, critPct: 0.1, shopPrice: 0, uniqueAbilityId: 'ether_echo' },
  { id: 'wpn_stormblade', name: 'Viharlánc Penge', slot: 'weapon', rarity: 'legendary', atkBonus: 74, hpBonus: 40, mpBonus: 30, defPct: 0, critPct: 0.11, shopPrice: 0, uniqueAbilityId: 'chain_lightning_proc' },
  { id: 'wpn_emberhammer', name: 'Lángpöröly Csatafejsze', slot: 'weapon', rarity: 'legendary', atkBonus: 80, hpBonus: 60, mpBonus: 15, defPct: 0.02, critPct: 0.12, shopPrice: 0, uniqueAbilityId: 'ember_blast_proc' },
  { id: 'wpn_ignis', name: 'Ignis Istenpengéje', slot: 'weapon', rarity: 'mythic', atkBonus: 118, hpBonus: 95, mpBonus: 40, defPct: 0.05, critPct: 0.16, shopPrice: 0, uniqueAbilityId: 'ember_blast_proc' },
  { id: 'wpn_vampire', name: 'Vérhold Kasza', slot: 'weapon', rarity: 'mythic', atkBonus: 126, hpBonus: 110, mpBonus: 35, defPct: 0.04, critPct: 0.18, shopPrice: 0, uniqueAbilityId: 'vampire_drain' },

  // Armors
  { id: 'arm_leather', name: 'Vadász Bőrvért', slot: 'armor', rarity: 'common', atkBonus: 0, hpBonus: 36, mpBonus: 0, defPct: 0.04, critPct: 0, shopPrice: 65 },
  { id: 'arm_steel', name: 'Éterbérc Acélvért', slot: 'armor', rarity: 'rare', atkBonus: 3, hpBonus: 84, mpBonus: 12, defPct: 0.09, critPct: 0, shopPrice: 180 },
  { id: 'arm_dragon', name: 'Sárkánypikkely Vért', slot: 'armor', rarity: 'epic', atkBonus: 8, hpBonus: 165, mpBonus: 24, defPct: 0.15, critPct: 0.02, shopPrice: 420 },
  { id: 'arm_aegis', name: 'Örök Étervért', slot: 'armor', rarity: 'legendary', atkBonus: 14, hpBonus: 280, mpBonus: 45, defPct: 0.21, critPct: 0.03, shopPrice: 0, uniqueAbilityId: 'frost_retaliate' },
  { id: 'arm_titan', name: 'Titánok Örök Páncélja', slot: 'armor', rarity: 'mythic', atkBonus: 26, hpBonus: 460, mpBonus: 75, defPct: 0.28, critPct: 0.05, shopPrice: 0, uniqueAbilityId: 'titan_bulwark' },
  { id: 'arm_phoenix', name: 'Főnix Újjászületés Vértje', slot: 'armor', rarity: 'mythic', atkBonus: 24, hpBonus: 490, mpBonus: 70, defPct: 0.25, critPct: 0.06, shopPrice: 0, uniqueAbilityId: 'phoenix_revive' },

  // Helms
  { id: 'hlm_scout', name: 'Felderítő Csuklya', slot: 'helm', rarity: 'common', atkBonus: 2, hpBonus: 22, mpBonus: 18, defPct: 0.02, critPct: 0.01, shopPrice: 55 },
  { id: 'hlm_knight', name: 'Ezüst Sisakrostély', slot: 'helm', rarity: 'rare', atkBonus: 6, hpBonus: 54, mpBonus: 38, defPct: 0.05, critPct: 0.03, shopPrice: 165 },
  { id: 'hlm_mage', name: 'Csillagmágus Korona', slot: 'helm', rarity: 'epic', atkBonus: 14, hpBonus: 98, mpBonus: 70, defPct: 0.08, critPct: 0.05, shopPrice: 390 },
  { id: 'hlm_oracle', name: 'Orákulum Diadém', slot: 'helm', rarity: 'legendary', atkBonus: 22, hpBonus: 165, mpBonus: 110, defPct: 0.11, critPct: 0.09, shopPrice: 0, uniqueAbilityId: 'fortune_aura' },
  { id: 'hlm_chrono', name: 'Időmágus Diadém', slot: 'helm', rarity: 'legendary', atkBonus: 24, hpBonus: 155, mpBonus: 120, defPct: 0.1, critPct: 0.1, shopPrice: 0, uniqueAbilityId: 'chrono_cdr' },
  { id: 'hlm_seraph', name: 'Szeráf Fénykorona', slot: 'helm', rarity: 'mythic', atkBonus: 36, hpBonus: 260, mpBonus: 165, defPct: 0.15, critPct: 0.13, shopPrice: 0, uniqueAbilityId: 'executioner_crit' },

  // Relics
  { id: 'rel_amber', name: 'Borostyán Gyűrű', slot: 'relic', rarity: 'common', atkBonus: 6, hpBonus: 16, mpBonus: 16, defPct: 0.01, critPct: 0.02, shopPrice: 60 },
  { id: 'rel_frost', name: 'Fagykő Amulett', slot: 'relic', rarity: 'rare', atkBonus: 14, hpBonus: 36, mpBonus: 34, defPct: 0.03, critPct: 0.05, shopPrice: 175 },
  { id: 'rel_ember', name: 'Lángszív Talizmán', slot: 'relic', rarity: 'epic', atkBonus: 28, hpBonus: 68, mpBonus: 54, defPct: 0.05, critPct: 0.08, shopPrice: 410 },
  { id: 'rel_void', name: 'Üresség Pecsétgyűrű', slot: 'relic', rarity: 'legendary', atkBonus: 48, hpBonus: 110, mpBonus: 88, defPct: 0.07, critPct: 0.12, shopPrice: 0, uniqueAbilityId: 'executioner_crit' },
  { id: 'rel_slayer', name: 'Sárkányölő Talizmán', slot: 'relic', rarity: 'legendary', atkBonus: 52, hpBonus: 120, mpBonus: 72, defPct: 0.08, critPct: 0.11, shopPrice: 0, uniqueAbilityId: 'dragon_slayer' },
  { id: 'rel_eternity', name: 'Végtelen Csillagszív', slot: 'relic', rarity: 'mythic', atkBonus: 82, hpBonus: 185, mpBonus: 120, defPct: 0.1, critPct: 0.17, shopPrice: 0, uniqueAbilityId: 'dragon_slayer' },
  { id: 'rel_starlight', name: 'Csillagkitörés Pecsét', slot: 'relic', rarity: 'mythic', atkBonus: 86, hpBonus: 170, mpBonus: 145, defPct: 0.09, critPct: 0.18, shopPrice: 0, uniqueAbilityId: 'starlight_overload' },
];

export const GEAR_BY_ID: Record<string, GearTemplate> = Object.fromEntries(
  GEAR_CATALOG.map((g) => [g.id, g])
);

export function getGearScaledStats(template: GearTemplate, enhanceLevel = 0) {
  const mult = 1 + Math.max(0, Math.min(MAX_GEAR_ENHANCE, enhanceLevel)) * 0.18;
  return {
    atkBonus: Math.round(template.atkBonus * mult),
    hpBonus: Math.round(template.hpBonus * mult),
    mpBonus: Math.round(template.mpBonus * mult),
    defPct: Number((template.defPct * (1 + enhanceLevel * 0.06)).toFixed(3)),
    critPct: Number((template.critPct * (1 + enhanceLevel * 0.05)).toFixed(3)),
  };
}

export function getGearEnhanceCost(template: GearTemplate, enhanceLevel: number): number {
  const meta = RARITY_META[template.rarity];
  return Math.round(40 * (enhanceLevel + 1) * meta.enhanceMult);
}

export function getGearSellValue(template: GearTemplate, enhanceLevel: number): number {
  const meta = RARITY_META[template.rarity];
  return Math.round(meta.sellBase + enhanceLevel * 20 * meta.enhanceMult);
}

export function computeEquippedGearTotals(
  inventory: GearInstance[],
  equipped: Partial<Record<EquipSlot, string>>
) {
  let atkBonus = 0;
  let hpBonus = 0;
  let mpBonus = 0;
  let defPct = 0;
  let critPct = 0;
  let weaponTier = 1;
  const activeAbilities = new Set<string>();

  for (const slot of ['weapon', 'armor', 'helm', 'relic'] as EquipSlot[]) {
    const uid = equipped[slot];
    if (!uid) continue;
    const item = inventory.find((g) => g.uid === uid);
    if (!item) continue;
    const tpl = GEAR_BY_ID[item.templateId];
    if (!tpl) continue;
    const st = getGearScaledStats(tpl, item.enhanceLevel);
    atkBonus += st.atkBonus;
    hpBonus += st.hpBonus;
    mpBonus += st.mpBonus;
    defPct += st.defPct;
    critPct += st.critPct;
    if (tpl.uniqueAbilityId) {
      activeAbilities.add(tpl.uniqueAbilityId);
    }
    if (slot === 'weapon') {
      weaponTier = Math.max(1, Math.min(5, RARITY_META[tpl.rarity].tier));
    }
  }

  return {
    atkBonus,
    hpBonus,
    mpBonus,
    defPct: Math.min(0.68, defPct),
    critPct: Math.min(0.55, critPct),
    weaponTier,
    activeAbilities: Array.from(activeAbilities),
  };
}

export interface NetPlayer {
  id: string;
  saveId: string;
  name: string;
  heroClass: HeroClassId;
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  level: number;
  xp: number;
  xpToNext: number;
  gold: number;
  gachaTickets: number;
  gachaPity: number;
  weaponTier: number;
  hpPotions: number;
  mpPotions: number;
  gearInventory: GearInstance[];
  equippedGear: Partial<Record<EquipSlot, string>>;
  equippedSkills: [string, string, string, string];
  skillLevels: Record<string, number>;
  skillTreeRanks: Record<string, number>;
  skillPoints: number;
  shieldUntil?: number;
  kills: Record<string, number>;
  claimedQuests: string[];
  storyChapterIndex: number;
  storyProgress: {
    kills: number;
    gathers: number;
    crafts: number;
    summonedBossKills: number;
    dungeonClears: number;
    houseUpgrades: number;
  };
  materials: Record<string, number>;
  ownedMounts: string[];
  activeMountId: string | null;
  mounted: boolean;
  ownedPets: string[];
  activePetId: string | null;
  housing: HousingState;
  inHouse: boolean;
  discoveredZones: string[];
  lastSkillAt: number;
  lastSkillSlot: number;
  dead: boolean;
  activeDungeonId?: string | null;
  lastMilestoneLevel?: number;
  isAdmin?: boolean;
  godMode?: boolean;
  adminPower?: boolean;
  savedAt?: number;
}

export interface SavedHeroProfile {
  saveId: string;
  name: string;
  heroClass: HeroClassId;
  level: number;
  xp: number;
  gold: number;
  gachaTickets: number;
  gachaPity: number;
  weaponTier: number;
  hpPotions: number;
  mpPotions: number;
  gearInventory: GearInstance[];
  equippedGear: Partial<Record<EquipSlot, string>>;
  equippedSkills: [string, string, string, string];
  skillLevels: Record<string, number>;
  skillTreeRanks: Record<string, number>;
  skillPoints: number;
  kills: Record<string, number>;
  claimedQuests: string[];
  storyChapterIndex: number;
  storyProgress: NetPlayer['storyProgress'];
  materials: Record<string, number>;
  ownedMounts: string[];
  activeMountId: string | null;
  mounted: boolean;
  ownedPets: string[];
  activePetId: string | null;
  housing: HousingState;
  discoveredZones: string[];
  lastMilestoneLevel: number;
  lastX?: number;
  lastZ?: number;
  savedAt: number;
}

export interface NetMob {
  id: string;
  kind: MobKind;
  name: string;
  level: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  dead: boolean;
  lastAttackAt: number;
  isBoss?: boolean;
  summonedBy?: string;
  shrineId?: string;
  dungeonId?: string;
  bossOptionId?: string;
  bodyTintHex?: string;
  accentHex?: string;
  visualScale?: number;
}

export interface ChatEntry {
  id: string;
  sender: string;
  heroClass?: HeroClassId;
  text: string;
  system?: boolean;
  timestamp: number;
}

export interface CombatEvent {
  id: string;
  kind: 'damage' | 'heal' | 'levelup' | 'loot' | 'skill' | 'summon';
  x: number;
  y: number;
  z: number;
  value?: number;
  text: string;
  color: string;
  sourceId?: string;
  targetId?: string;
  skillSlot?: number;
  skillId?: string;
  heroClass?: HeroClassId;
}

export type AdminCommand =
  | { action: 'add_levels'; amount: number }
  | { action: 'set_level'; level: number }
  | { action: 'add_gold'; amount: number }
  | { action: 'add_tickets'; amount: number }
  | { action: 'add_potions'; amount: number }
  | { action: 'add_materials'; amount: number }
  | { action: 'heal_full' }
  | { action: 'toggle_god' }
  | { action: 'toggle_power' }
  | { action: 'give_mythic' }
  | { action: 'kill_nearby' }
  | { action: 'teleport_zone'; destinationId: string };

export type ClientMessage =
  | {
      type: 'player:join';
      name: string;
      heroClass: HeroClassId;
      initialSkills?: [string, string, string, string];
      saveId?: string;
      savedProfile?: SavedHeroProfile;
    }
  | { type: 'player:move'; x: number; z: number; rotY: number }
  | { type: 'player:skill'; slot: 1 | 2 | 3 | 4; targetMobId?: string }
  | { type: 'player:equip_skill'; slot: 1 | 2 | 3 | 4; skillId: string }
  | { type: 'player:upgrade_skill'; skillId: string }
  | { type: 'player:upgrade_skill_node'; nodeId: string }
  | { type: 'player:reset_skill_tree' }
  | { type: 'player:potion'; kind: 'hp' | 'mp' }
  | { type: 'player:quest_claim'; questId: string }
  | { type: 'player:story_claim' }
  | { type: 'player:upgrade_weapon' }
  | { type: 'player:buy_gear'; templateId: string }
  | { type: 'player:equip_gear'; uid: string }
  | { type: 'player:enhance_gear'; uid: string }
  | { type: 'player:sell_gear'; uid: string }
  | { type: 'player:gacha_pull'; count: 1 | 10 }
  | { type: 'player:buy_potion'; kind: 'hp' | 'mp' }
  | { type: 'player:respawn' }
  | { type: 'player:summon_boss'; shrineId: string; bossId: string }
  | { type: 'player:teleport'; destinationId: string }
  | { type: 'player:enter_dungeon'; dungeonId: string }
  | { type: 'player:exit_dungeon' }
  | { type: 'player:buy_mount'; mountId: string }
  | { type: 'player:toggle_mount'; mountId?: string }
  | { type: 'player:buy_pet'; petId: string }
  | { type: 'player:equip_pet'; petId: string | null }
  | { type: 'player:craft'; recipeId: string }
  | { type: 'player:gather_node'; nodeId: string }
  | { type: 'player:enter_house' }
  | { type: 'player:exit_house' }
  | { type: 'player:upgrade_house' }
  | { type: 'player:upgrade_facility'; facilityId: FacilityId }
  | { type: 'player:save_now' }
  | { type: 'admin:auth'; code: string }
  | { type: 'admin:command'; cmd: AdminCommand }
  | { type: 'chat:send'; text: string };

export type ServerMessage =
  | {
      type: 'world:welcome';
      selfId: string;
      players: NetPlayer[];
      mobs: NetMob[];
      shrines: NetShrineState[];
      resourceNodes: NetResourceNode[];
      chat: ChatEntry[];
    }
  | {
      type: 'world:tick';
      players: NetPlayer[];
      mobs: NetMob[];
      shrines: NetShrineState[];
      resourceNodes?: NetResourceNode[];
    }
  | { type: 'combat:event'; event: CombatEvent }
  | { type: 'chat:message'; entry: ChatEntry }
  | { type: 'gacha:result'; entries: GachaPullEntry[] }
  | { type: 'milestone:reward'; level: number; summary: string }
  | { type: 'save:confirmed'; profile: SavedHeroProfile }
  | { type: 'admin:result'; ok: boolean; message: string };
