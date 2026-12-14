import type { MobKind } from './worldData';

export type SkillTreeBranch = 'vanguard' | 'arcana' | 'shadow' | 'warden';

export interface SkillTreeNodeDef {
  id: string;
  branch: SkillTreeBranch;
  name: string;
  description: string;
  maxRank: number;
  tier: 1 | 2 | 3 | 4 | 5;
  requires?: string;
  effectPerRank: {
    atkPct?: number;
    hpPct?: number;
    mpPct?: number;
    critPct?: number;
    critDmgPct?: number;
    cdrPct?: number;
    lifestealPct?: number;
    moveSpeedPct?: number;
    bossDmgPct?: number;
    xpBonusPct?: number;
    goldBonusPct?: number;
    defPct?: number;
  };
}

export const SKILL_TREE_BRANCH_META: Record<
  SkillTreeBranch,
  { name: string; subtitle: string; colorHex: string }
> = {
  vanguard: {
    name: 'Hadi Ösvény',
    subtitle: 'Nyers erő, boss-sebzes és pusztító támadás',
    colorHex: '#EF4444',
  },
  arcana: {
    name: 'Éteri Mágia',
    subtitle: 'Mana, töltési idő csökkentés és kritikus varázslatok',
    colorHex: '#A855F7',
  },
  shadow: {
    name: 'Árnyék-vadász',
    subtitle: 'Mozgási sebesség, kritikus csapás és életelszívás',
    colorHex: '#2DD4BF',
  },
  warden: {
    name: 'Őrző Bástya',
    subtitle: 'Életerő, védelem, arany és tapasztalat bónusz',
    colorHex: '#F59E0B',
  },
};

export const SKILL_TREE_NODES: SkillTreeNodeDef[] = [
  // Vanguard
  {
    id: 'van_1',
    branch: 'vanguard',
    name: 'Acélizom',
    description: '+6% Alaptámadás (ATK) szintenként.',
    maxRank: 5,
    tier: 1,
    effectPerRank: { atkPct: 0.06 },
  },
  {
    id: 'van_2',
    branch: 'vanguard',
    name: 'Zúzó Csataüvöltés',
    description: '+10% Kritikus sebzés szintenként.',
    maxRank: 4,
    tier: 2,
    requires: 'van_1',
    effectPerRank: { critDmgPct: 0.1 },
  },
  {
    id: 'van_3',
    branch: 'vanguard',
    name: 'Vérszomj',
    description: '+2.5% Életelszívás minden támadásból.',
    maxRank: 4,
    tier: 3,
    requires: 'van_2',
    effectPerRank: { lifestealPct: 0.025 },
  },
  {
    id: 'van_4',
    branch: 'vanguard',
    name: 'Óriásölő',
    description: '+12% Sebzés Bossok és Kazamata-főellenségek ellen.',
    maxRank: 4,
    tier: 4,
    requires: 'van_3',
    effectPerRank: { bossDmgPct: 0.12 },
  },
  {
    id: 'van_5',
    branch: 'vanguard',
    name: 'Hadúr Áldása',
    description: '+14% ATK és +6% Boss sebzés végső csúcspont.',
    maxRank: 3,
    tier: 5,
    requires: 'van_4',
    effectPerRank: { atkPct: 0.14, bossDmgPct: 0.06 },
  },

  // Arcana
  {
    id: 'arc_1',
    branch: 'arcana',
    name: 'Éterforrás',
    description: '+9% Maximális Mana (MP) szintenként.',
    maxRank: 5,
    tier: 1,
    effectPerRank: { mpPct: 0.09 },
  },
  {
    id: 'arc_2',
    branch: 'arcana',
    name: 'Gyors Varázslás',
    description: '-4% Képesség töltési idő (CDR) szintenként.',
    maxRank: 5,
    tier: 2,
    requires: 'arc_1',
    effectPerRank: { cdrPct: 0.04 },
  },
  {
    id: 'arc_3',
    branch: 'arcana',
    name: 'Csillag-fókusz',
    description: '+3% Kritikus esély és +5% ATK szintenként.',
    maxRank: 4,
    tier: 3,
    requires: 'arc_2',
    effectPerRank: { critPct: 0.03, atkPct: 0.05 },
  },
  {
    id: 'arc_4',
    branch: 'arcana',
    name: 'Bölcsesség Rúnája',
    description: '+10% XP szerzés harcból és küldetésből.',
    maxRank: 4,
    tier: 4,
    requires: 'arc_3',
    effectPerRank: { xpBonusPct: 0.1 },
  },
  {
    id: 'arc_5',
    branch: 'arcana',
    name: 'Éter-főmágus',
    description: '+12% ATK és -5% Töltési idő csúcsképesség.',
    maxRank: 3,
    tier: 5,
    requires: 'arc_4',
    effectPerRank: { atkPct: 0.12, cdrPct: 0.05 },
  },

  // Shadow
  {
    id: 'shd_1',
    branch: 'shadow',
    name: 'Szélvész Léptek',
    description: '+5% Mozgási sebesség szintenként.',
    maxRank: 5,
    tier: 1,
    effectPerRank: { moveSpeedPct: 0.05 },
  },
  {
    id: 'shd_2',
    branch: 'shadow',
    name: 'Halálos Pontosság',
    description: '+3.5% Kritikus esély szintenként.',
    maxRank: 5,
    tier: 2,
    requires: 'shd_1',
    effectPerRank: { critPct: 0.035 },
  },
  {
    id: 'shd_3',
    branch: 'shadow',
    name: 'Árnyék-szifon',
    description: '+3% Életelszívás és +8% Kritikus sebzés.',
    maxRank: 4,
    tier: 3,
    requires: 'shd_2',
    effectPerRank: { lifestealPct: 0.03, critDmgPct: 0.08 },
  },
  {
    id: 'shd_4',
    branch: 'shadow',
    name: 'Kincsvadász',
    description: '+12% Arany zsákmány és +6% Mozgási sebesség.',
    maxRank: 4,
    tier: 4,
    requires: 'shd_3',
    effectPerRank: { goldBonusPct: 0.12, moveSpeedPct: 0.06 },
  },
  {
    id: 'shd_5',
    branch: 'shadow',
    name: 'Fantom Mester',
    description: '+5% Kritikus esély és +15% Kritikus sebzés.',
    maxRank: 3,
    tier: 5,
    requires: 'shd_4',
    effectPerRank: { critPct: 0.05, critDmgPct: 0.15 },
  },

  // Warden
  {
    id: 'wrd_1',
    branch: 'warden',
    name: 'Életerő Gyökere',
    description: '+8% Maximális Életerő (ÉP) szintenként.',
    maxRank: 5,
    tier: 1,
    effectPerRank: { hpPct: 0.08 },
  },
  {
    id: 'wrd_2',
    branch: 'warden',
    name: 'Vasakarat Pajzs',
    description: '+3% Sebzés-csökkentés (Védelem) szintenként.',
    maxRank: 5,
    tier: 2,
    requires: 'wrd_1',
    effectPerRank: { defPct: 0.03 },
  },
  {
    id: 'wrd_3',
    branch: 'warden',
    name: 'Birtok-áldás',
    description: '+8% Arany és +8% XP bónusz szintenként.',
    maxRank: 4,
    tier: 3,
    requires: 'wrd_2',
    effectPerRank: { goldBonusPct: 0.08, xpBonusPct: 0.08 },
  },
  {
    id: 'wrd_4',
    branch: 'warden',
    name: 'Titán Szíve',
    description: '+10% Maximális ÉP és +6% ATK szintenként.',
    maxRank: 4,
    tier: 4,
    requires: 'wrd_3',
    effectPerRank: { hpPct: 0.1, atkPct: 0.06 },
  },
  {
    id: 'wrd_5',
    branch: 'warden',
    name: 'Halhatatlan Bástya',
    description: '+5% Védelem, +12% ÉP és +8% Boss sebzés.',
    maxRank: 3,
    tier: 5,
    requires: 'wrd_4',
    effectPerRank: { defPct: 0.05, hpPct: 0.12, bossDmgPct: 0.08 },
  },
];

export const SKILL_TREE_BY_ID: Record<string, SkillTreeNodeDef> = Object.fromEntries(
  SKILL_TREE_NODES.map((n) => [n.id, n])
);

export interface ComputedSkillTreeBonuses {
  atkPct: number;
  hpPct: number;
  mpPct: number;
  critPct: number;
  critDmgPct: number;
  cdrPct: number;
  lifestealPct: number;
  moveSpeedPct: number;
  bossDmgPct: number;
  xpBonusPct: number;
  goldBonusPct: number;
  defPct: number;
}

export function computeSkillTreeBonuses(ranks: Record<string, number> = {}): ComputedSkillTreeBonuses {
  const tot: ComputedSkillTreeBonuses = {
    atkPct: 0,
    hpPct: 0,
    mpPct: 0,
    critPct: 0,
    critDmgPct: 0,
    cdrPct: 0,
    lifestealPct: 0,
    moveSpeedPct: 0,
    bossDmgPct: 0,
    xpBonusPct: 0,
    goldBonusPct: 0,
    defPct: 0,
  };
  for (const node of SKILL_TREE_NODES) {
    const r = Math.max(0, Math.min(node.maxRank, ranks[node.id] || 0));
    if (r <= 0) continue;
    const e = node.effectPerRank;
    if (e.atkPct) tot.atkPct += e.atkPct * r;
    if (e.hpPct) tot.hpPct += e.hpPct * r;
    if (e.mpPct) tot.mpPct += e.mpPct * r;
    if (e.critPct) tot.critPct += e.critPct * r;
    if (e.critDmgPct) tot.critDmgPct += e.critDmgPct * r;
    if (e.cdrPct) tot.cdrPct += e.cdrPct * r;
    if (e.lifestealPct) tot.lifestealPct += e.lifestealPct * r;
    if (e.moveSpeedPct) tot.moveSpeedPct += e.moveSpeedPct * r;
    if (e.bossDmgPct) tot.bossDmgPct += e.bossDmgPct * r;
    if (e.xpBonusPct) tot.xpBonusPct += e.xpBonusPct * r;
    if (e.goldBonusPct) tot.goldBonusPct += e.goldBonusPct * r;
    if (e.defPct) tot.defPct += e.defPct * r;
  }
  tot.cdrPct = Math.min(0.45, tot.cdrPct);
  tot.lifestealPct = Math.min(0.35, tot.lifestealPct);
  tot.defPct = Math.min(0.4, tot.defPct);
  return tot;
}

// Legendary & Mythic Unique Gear Abilities
export interface UniqueAbilityDef {
  id: string;
  name: string;
  description: string;
  colorHex: string;
}

export const UNIQUE_ABILITIES: Record<string, UniqueAbilityDef> = {
  chain_lightning_proc: {
    id: 'chain_lightning_proc',
    name: 'Viharlánc Penge',
    description: 'Támadáskor 35% eséllyel láncvillám csap át akár 2 közeli ellenségre (+45% ATK).',
    colorHex: '#38BDF8',
  },
  ember_blast_proc: {
    id: 'ember_blast_proc',
    name: 'Lángpöröly Robbanás',
    description: 'Minden kritikus találat tűzhullámot robbant 5m körzetben (+55% ATK AoE).',
    colorHex: '#F97316',
  },
  vampire_drain: {
    id: 'vampire_drain',
    name: 'Vérhold Szívóerő',
    description: 'Minden találat +10% Életelszívást biztosít a sebzésből.',
    colorHex: '#EF4444',
  },
  chrono_cdr: {
    id: 'chrono_cdr',
    name: 'Időmágus Folyam',
    description: '20%-kal csökkenti minden aktív képesség töltési idejét.',
    colorHex: '#A855F7',
  },
  phoenix_revive: {
    id: 'phoenix_revive',
    name: 'Főnix Újjászületés',
    description: 'Halálos csapáskor 45 mp-enként 45% ÉP-vel megment és 4 mp-re Éterpajzsot ad!',
    colorHex: '#FB7185',
  },
  dragon_slayer: {
    id: 'dragon_slayer',
    name: 'Sárkányölő Eskü',
    description: '+35% bónusz sebzés Bossok és Dungeon főellenségek ellen.',
    colorHex: '#F59E0B',
  },
  ether_echo: {
    id: 'ether_echo',
    name: 'Éteri Visszhang',
    description: '28% eséllyel a támadás visszhangzik és +60% extra Étersebzést okoz.',
    colorHex: '#2DD4BF',
  },
  frost_retaliate: {
    id: 'frost_retaliate',
    name: 'Fagypáncél Visszacsapás',
    description: 'Ha megütnek, a támadó 3 mp-re lelassul és visszakapja a sebzés 25%-át.',
    colorHex: '#60A5FA',
  },
  executioner_crit: {
    id: 'executioner_crit',
    name: 'Kivégző Csillagfény',
    description: '40% alatti életerejű ellenségek ellen +32% sebzés és +25% Kritikus sebzés.',
    colorHex: '#EAB308',
  },
  fortune_aura: {
    id: 'fortune_aura',
    name: 'Aranycsászár Aurája',
    description: '+30% Arany és +25% XP minden legyőzött szörnyből.',
    colorHex: '#FBBF24',
  },
  titan_bulwark: {
    id: 'titan_bulwark',
    name: 'Titánok Bástyája',
    description: '+10% állandó sebzéscsökkentés és harcon kívül dupla ÉP regeneráció.',
    colorHex: '#34D399',
  },
  starlight_overload: {
    id: 'starlight_overload',
    name: 'Csillagkitörés',
    description: 'Minden varázslat 30% eséllyel 0 MP-be kerül és feltölt +15 Manát.',
    colorHex: '#C084FC',
  },
};

// Mounts
export type MountSpecies = 'horse' | 'wolf' | 'elk' | 'griffin' | 'wyvern' | 'dragon';

export interface MountDef {
  id: string;
  name: string;
  species: MountSpecies;
  description: string;
  speedBonusPct: number;
  priceGold: number;
  craftRecipeId?: string;
  primaryHex: string;
  accentHex: string;
  wingColorHex?: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
}

export const MOUNT_CATALOG: MountDef[] = [
  {
    id: 'mnt_horse',
    name: 'Menedék Paripa',
    species: 'horse',
    description: 'Hűséges pej csatamén, amely gyorsan átvisz a hatalmas pusztákon.',
    speedBonusPct: 40,
    priceGold: 180,
    primaryHex: '#92400E',
    accentHex: '#F59E0B',
    rarity: 'common',
  },
  {
    id: 'mnt_charger',
    name: 'Rúnázott Csataló',
    species: 'horse',
    description: 'Ezüstpáncélos lovagi hátas izzó kék rúnákkal.',
    speedBonusPct: 58,
    priceGold: 480,
    primaryHex: '#334155',
    accentHex: '#38BDF8',
    rarity: 'rare',
  },
  {
    id: 'mnt_direwolf',
    name: 'Árnyék-farkas',
    species: 'wolf',
    description: 'Hatalmas fekete-lila rémfarkas, amely az erdők leggyorsabb vadásza.',
    speedBonusPct: 72,
    priceGold: 850,
    primaryHex: '#1E1B4B',
    accentHex: '#A855F7',
    rarity: 'epic',
  },
  {
    id: 'mnt_frostelk',
    name: 'Öröktél Jávorszarvas',
    species: 'elk',
    description: 'Kristályagancsos északi szarvas jeges ösvényeket húzva maga után.',
    speedBonusPct: 86,
    priceGold: 1350,
    primaryHex: '#CBD5E1',
    accentHex: '#38BDF8',
    rarity: 'epic',
  },
  {
    id: 'mnt_embersteed',
    name: 'Lángsörényű Mén',
    species: 'horse',
    description: 'Tűzből és bazaltból kovácsolt pokoli paripa.',
    speedBonusPct: 100,
    priceGold: 0,
    craftRecipeId: 'craft_mnt_ember',
    primaryHex: '#450A0A',
    accentHex: '#F97316',
    rarity: 'legendary',
  },
  {
    id: 'mnt_griffin',
    name: 'Smaragd Griff',
    species: 'griffin',
    description: 'Szárnyas oroszlán-sas hibrid, amely lebegve száguld a széllel.',
    speedBonusPct: 112,
    priceGold: 2600,
    primaryHex: '#047857',
    accentHex: '#FBBF24',
    wingColorHex: '#34D399',
    rarity: 'legendary',
  },
  {
    id: 'mnt_wyvern',
    name: 'Obszidián Wyvern',
    species: 'wyvern',
    description: 'Sötét szárnyas sárkánygyík tűz- és káoszerővel.',
    speedBonusPct: 124,
    priceGold: 0,
    craftRecipeId: 'craft_mnt_wyvern',
    primaryHex: '#18181B',
    accentHex: '#F43F5E',
    wingColorHex: '#9F1239',
    rarity: 'mythic',
  },
  {
    id: 'mnt_celestial_dragon',
    name: 'Égi Arany Sárkány',
    species: 'dragon',
    description: 'A legfenségesebb legendás hátas Éterbérc ege alatt.',
    speedBonusPct: 140,
    priceGold: 5500,
    primaryHex: '#D97706',
    accentHex: '#7DD3FC',
    wingColorHex: '#FDE047',
    rarity: 'mythic',
  },
];

export const MOUNT_BY_ID: Record<string, MountDef> = Object.fromEntries(
  MOUNT_CATALOG.map((m) => [m.id, m])
);

// Pets (Companion & Combat Pets)
export type PetSpecies = 'wisp' | 'pup' | 'fox' | 'owl' | 'drake' | 'seraph';

export interface PetDef {
  id: string;
  name: string;
  species: PetSpecies;
  description: string;
  atkRatio: number; // fraction of hero ATK dealt per pet strike
  attackCooldownMs: number;
  passiveLabel: string;
  passiveBonus: {
    xpPct?: number;
    goldPct?: number;
    critPct?: number;
    hpFlat?: number;
    atkFlat?: number;
    bossDmgPct?: number;
  };
  priceGold: number;
  primaryHex: string;
  accentHex: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
}

export const PET_CATALOG: PetDef[] = [
  {
    id: 'pet_wisp',
    name: 'Fénytündér',
    species: 'wisp',
    description: 'Lelkes éteri fénygömb, amely mágikus szikrákkal segíti gazdáját.',
    atkRatio: 0.25,
    attackCooldownMs: 2000,
    passiveLabel: '+8% XP · +40 ÉP',
    passiveBonus: { xpPct: 0.08, hpFlat: 40 },
    priceGold: 160,
    primaryHex: '#38BDF8',
    accentHex: '#BAE6FD',
    rarity: 'common',
  },
  {
    id: 'pet_stonepup',
    name: 'Kőgólem-kölyök',
    species: 'pup',
    description: 'Apró, de kemény rúnakő társ, aki elvonja a bajt és visszavág.',
    atkRatio: 0.34,
    attackCooldownMs: 1900,
    passiveLabel: '+120 ÉP · +8 ATK',
    passiveBonus: { hpFlat: 120, atkFlat: 8 },
    priceGold: 420,
    primaryHex: '#64748B',
    accentHex: '#22D3EE',
    rarity: 'rare',
  },
  {
    id: 'pet_emberfox',
    name: 'Parázsróka',
    species: 'fox',
    description: 'Tűzfarkú fürge róka, amely aranyat szimatol és égető csapást mér.',
    atkRatio: 0.42,
    attackCooldownMs: 1700,
    passiveLabel: '+15% Arany · +4% Krit',
    passiveBonus: { goldPct: 0.15, critPct: 0.04 },
    priceGold: 820,
    primaryHex: '#EA580C',
    accentHex: '#FDE047',
    rarity: 'epic',
  },
  {
    id: 'pet_frostowl',
    name: 'Kristálybagoly',
    species: 'owl',
    description: 'Bölcs éjszakai őrző jégtüskékkel és gyorsabb fejlődéssel.',
    atkRatio: 0.48,
    attackCooldownMs: 1650,
    passiveLabel: '+18% XP · +5% Krit',
    passiveBonus: { xpPct: 0.18, critPct: 0.05 },
    priceGold: 1250,
    primaryHex: '#E0F2FE',
    accentHex: '#38BDF8',
    rarity: 'epic',
  },
  {
    id: 'pet_shadowdrake',
    name: 'Árnyéksárkány-fióka',
    species: 'drake',
    description: 'Kicsi, de halálos sárkánytárs sötét lángokkal.',
    atkRatio: 0.62,
    attackCooldownMs: 1500,
    passiveLabel: '+26 ATK · +15% Boss sebzés',
    passiveBonus: { atkFlat: 26, bossDmgPct: 0.15 },
    priceGold: 0,
    primaryHex: '#312E81',
    accentHex: '#C084FC',
    rarity: 'legendary',
  },
  {
    id: 'pet_aetherphoenix',
    name: 'Éterfőnix',
    species: 'seraph',
    description: 'Ragyogó tűzmadár, amely minden csapással perzseli a főellenségeket.',
    atkRatio: 0.78,
    attackCooldownMs: 1400,
    passiveLabel: '+22% XP & Arany · +35 ATK · +20% Boss',
    passiveBonus: { xpPct: 0.22, goldPct: 0.22, atkFlat: 35, bossDmgPct: 0.2 },
    priceGold: 3600,
    primaryHex: '#F59E0B',
    accentHex: '#FB7185',
    rarity: 'mythic',
  },
];

export const PET_BY_ID: Record<string, PetDef> = Object.fromEntries(
  PET_CATALOG.map((p) => [p.id, p])
);

// Crafting Materials & Resource Nodes
export interface CraftingMaterialDef {
  id: string;
  name: string;
  description: string;
  colorHex: string;
}

export const CRAFTING_MATERIALS: CraftingMaterialDef[] = [
  { id: 'mat_iron', name: 'Vasérc', description: 'Alap fémérc bányákból és sziklákból.', colorHex: '#94A3B8' },
  { id: 'mat_timber', name: 'Ősfa Rönk', description: 'Mágikus erdők kemény fája.', colorHex: '#A16207' },
  { id: 'mat_shard', name: 'Éter-szilánk', description: 'Kék kristály-telérek szikrázó darabja.', colorHex: '#38BDF8' },
  { id: 'mat_rune', name: 'Rúnakő', description: 'Ősi romokból kinyert rúnázott kő.', colorHex: '#A855F7' },
  { id: 'mat_shadowcloth', name: 'Árnyékszövet', description: 'Sötét ligetek és kripták szőtt energiája.', colorHex: '#2DD4BF' },
  { id: 'mat_firecore', name: 'Tűzmag', description: 'Vulkáni hasadékok izzó magja.', colorHex: '#F97316' },
  { id: 'mat_dragonscale', name: 'Sárkánypikkely', description: 'Erős sárkányoktól és bossoktól eső pikkely.', colorHex: '#F59E0B' },
  { id: 'mat_mythic_essence', name: 'Mitikus Esszencia', description: 'Kazamata és végjáték bossok ritka esszenciája.', colorHex: '#FB7185' },
];

export const MATERIAL_BY_ID: Record<string, CraftingMaterialDef> = Object.fromEntries(
  CRAFTING_MATERIALS.map((m) => [m.id, m])
);

export interface CraftRecipeDef {
  id: string;
  name: string;
  category: 'gear' | 'mount' | 'pet' | 'consumable';
  description: string;
  goldCost: number;
  materials: Record<string, number>;
  resultGearId?: string;
  resultMountId?: string;
  resultPetId?: string;
  resultPotions?: { hp?: number; mp?: number };
  minLevel: number;
  accentHex: string;
}

export const CRAFT_RECIPES: CraftRecipeDef[] = [
  {
    id: 'craft_potions_bundle',
    name: 'Alkímista Csomag (3+3 Ital)',
    category: 'consumable',
    description: '3 Gyógyital és 3 Mana ital készítése gyűjtött alapanyagból.',
    goldCost: 40,
    materials: { mat_timber: 2, mat_shard: 1 },
    resultPotions: { hp: 3, mp: 3 },
    minLevel: 1,
    accentHex: '#34D399',
  },
  {
    id: 'craft_wpn_steel',
    name: 'Edzett Acélkard Kovácsolás',
    category: 'gear',
    description: 'Ritka fegyver kezdő harcosoknak.',
    goldCost: 90,
    materials: { mat_iron: 4, mat_timber: 2 },
    resultGearId: 'wpn_steel',
    minLevel: 3,
    accentHex: '#38BDF8',
  },
  {
    id: 'craft_arm_steel',
    name: 'Éterbérc Acélvért',
    category: 'gear',
    description: 'Strapabíró acélpáncél vasércből és éter-szilánkból.',
    goldCost: 110,
    materials: { mat_iron: 5, mat_shard: 2 },
    resultGearId: 'arm_steel',
    minLevel: 5,
    accentHex: '#38BDF8',
  },
  {
    id: 'craft_wpn_storm',
    name: 'Viharlánc Penge (Legendás)',
    category: 'gear',
    description: 'Egyedi képesség: Láncvillám támadáskor!',
    goldCost: 420,
    materials: { mat_iron: 8, mat_shard: 6, mat_rune: 4 },
    resultGearId: 'wpn_stormblade',
    minLevel: 25,
    accentHex: '#F59E0B',
  },
  {
    id: 'craft_arm_dragon',
    name: 'Sárkánypikkely Vért (Epikus)',
    category: 'gear',
    description: 'Masszív páncélzat Sárkánypikkelyből.',
    goldCost: 280,
    materials: { mat_iron: 6, mat_dragonscale: 3, mat_firecore: 2 },
    resultGearId: 'arm_dragon',
    minLevel: 18,
    accentHex: '#A855F7',
  },
  {
    id: 'craft_hlm_chrono',
    name: 'Időmágus Diadém (Legendás)',
    category: 'gear',
    description: 'Egyedi képesség: -20% Képesség Töltési Idő!',
    goldCost: 560,
    materials: { mat_rune: 7, mat_shard: 8, mat_shadowcloth: 4 },
    resultGearId: 'hlm_chrono',
    minLevel: 35,
    accentHex: '#F59E0B',
  },
  {
    id: 'craft_rel_slayer',
    name: 'Sárkányölő Talizmán (Legendás)',
    category: 'gear',
    description: 'Egyedi képesség: +35% Boss sebzés!',
    goldCost: 620,
    materials: { mat_dragonscale: 6, mat_firecore: 5, mat_rune: 4 },
    resultGearId: 'rel_slayer',
    minLevel: 45,
    accentHex: '#F59E0B',
  },
  {
    id: 'craft_wpn_vampire',
    name: 'Vérhold Kasza (Mitikus)',
    category: 'gear',
    description: 'Mitikus fegyver +10% Életelszívás egyedi képességgel!',
    goldCost: 1450,
    materials: { mat_shadowcloth: 10, mat_firecore: 6, mat_mythic_essence: 4 },
    resultGearId: 'wpn_vampire',
    minLevel: 80,
    accentHex: '#FB7185',
  },
  {
    id: 'craft_arm_phoenix',
    name: 'Főnix Újjászületés Vértje (Mitikus)',
    category: 'gear',
    description: 'Mitikus vért: megment a halálos csapástól 45 mp-enként!',
    goldCost: 1650,
    materials: { mat_dragonscale: 10, mat_firecore: 8, mat_mythic_essence: 5 },
    resultGearId: 'arm_phoenix',
    minLevel: 100,
    accentHex: '#FB7185',
  },
  {
    id: 'craft_rel_celestial',
    name: 'Csillagkitörés Pecsét (Mitikus)',
    category: 'gear',
    description: 'Mitikus ereklye: 30% eséllyel 0 MP költségű varázslat +15 MP!',
    goldCost: 1800,
    materials: { mat_rune: 12, mat_shard: 12, mat_mythic_essence: 6 },
    resultGearId: 'rel_starlight',
    minLevel: 120,
    accentHex: '#FB7185',
  },
  {
    id: 'craft_mnt_ember',
    name: 'Lángsörényű Mén Idézőpecsét',
    category: 'mount',
    description: 'Kovácsolj +100% sebességű tüzes hátast!',
    goldCost: 900,
    materials: { mat_firecore: 6, mat_iron: 8, mat_dragonscale: 3 },
    resultMountId: 'mnt_embersteed',
    minLevel: 20,
    accentHex: '#F97316',
  },
  {
    id: 'craft_mnt_wyvern',
    name: 'Obszidián Wyvern Pecsét',
    category: 'mount',
    description: 'Mitikus szárnyas hátas +124% sebességgel!',
    goldCost: 2200,
    materials: { mat_dragonscale: 10, mat_shadowcloth: 8, mat_mythic_essence: 4 },
    resultMountId: 'mnt_wyvern',
    minLevel: 70,
    accentHex: '#F43F5E',
  },
  {
    id: 'craft_pet_drake',
    name: 'Árnyéksárkány Tojás (Harci Pet)',
    category: 'pet',
    description: 'Kelts ki egy erős Árnyéksárkány harci társat (+15% Boss sebzés)!',
    goldCost: 850,
    materials: { mat_dragonscale: 5, mat_shadowcloth: 6, mat_rune: 4 },
    resultPetId: 'pet_shadowdrake',
    minLevel: 25,
    accentHex: '#C084FC',
  },
];

export const CRAFT_BY_ID: Record<string, CraftRecipeDef> = Object.fromEntries(
  CRAFT_RECIPES.map((r) => [r.id, r])
);

export interface ResourceNodeSpec {
  id: string;
  name: string;
  materialId: string;
  x: number;
  z: number;
  colorHex: string;
}

export interface NetResourceNode {
  id: string;
  name: string;
  materialId: string;
  x: number;
  y: number;
  z: number;
  colorHex: string;
  depletedUntil: number;
}

// Main Story Chapters (10 Chapters spanning Lv.1 -> Lv.200)
export interface StoryChapterDef {
  id: string;
  chapter: number;
  title: string;
  speaker: string;
  loreText: string;
  objectiveLabel: string;
  kind: 'kill_any' | 'gather' | 'craft' | 'summon_boss' | 'clear_dungeon' | 'level' | 'upgrade_house';
  targetCount: number;
  xpReward: number;
  goldReward: number;
  ticketReward: number;
  materialReward?: { id: string; count: number };
}

export const STORY_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'st_1',
    chapter: 1,
    title: 'Az Ébredés Völgye',
    speaker: 'Aldric Főstrázsa',
    loreText: 'Éterbérc ősi védőpajzsa meggyengült. Bizonyítsd be bátorságodat a réteken!',
    objectiveLabel: 'Győzz le 5 szörnyet bárhol a nyílt világban',
    kind: 'kill_any',
    targetCount: 5,
    xpReward: 220,
    goldReward: 150,
    ticketReward: 1,
    materialReward: { id: 'mat_iron', count: 4 },
  },
  {
    id: 'st_2',
    chapter: 2,
    title: 'Nyersanyagok és Kovácsműhely',
    speaker: 'Torin Kovács',
    loreText: 'Egy valódi hős a természet erőforrásaiból is építkezik. Gyűjts nyersanyagot a zónákban!',
    objectiveLabel: 'Gyűjts 3 nyersanyag-telért a világban',
    kind: 'gather',
    targetCount: 3,
    xpReward: 420,
    goldReward: 240,
    ticketReward: 1,
    materialReward: { id: 'mat_shard', count: 4 },
  },
  {
    id: 'st_3',
    chapter: 3,
    title: 'Az Első Alkotás',
    speaker: 'Torin Kovács',
    loreText: 'Használd a kovácsolás művészetét és készíts egy felszerelést vagy italt!',
    objectiveLabel: 'Készíts (Craft) 1 tárgyat a Kovácsolás menüben',
    kind: 'craft',
    targetCount: 1,
    xpReward: 680,
    goldReward: 340,
    ticketReward: 2,
    materialReward: { id: 'mat_rune', count: 3 },
  },
  {
    id: 'st_4',
    chapter: 4,
    title: 'Saját Otthon Éterbércen',
    speaker: 'Lyra Építész',
    loreText: 'Minden nagy bajnoknak kell egy saját Birtok, ahol pihenhet és fejlesztéseket építhet.',
    objectiveLabel: 'Lépj be a Házadba és fejlessz 1 épületet vagy a Házat',
    kind: 'upgrade_house',
    targetCount: 1,
    xpReward: 1100,
    goldReward: 480,
    ticketReward: 2,
    materialReward: { id: 'mat_timber', count: 6 },
  },
  {
    id: 'st_5',
    chapter: 5,
    title: 'Az Oltár Végső Próbája',
    speaker: 'Aldric Főstrázsa',
    loreText: 'Az Idéző Oltárok a leghatalmasabb fenevadakat vonzzák. Győzz le egy megidézett bosst!',
    objectiveLabel: 'Győzz le 1 Idézett Boss-t egy Oltárnál',
    kind: 'summon_boss',
    targetCount: 1,
    xpReward: 2200,
    goldReward: 750,
    ticketReward: 3,
    materialReward: { id: 'mat_dragonscale', count: 4 },
  },
  {
    id: 'st_6',
    chapter: 6,
    title: 'Kazamaták Mélyén',
    speaker: 'Vaelen Őrző',
    loreText: 'A föld alatti kazamatákban sötét erők gyülekeznek. Tisztíts meg egy dungeont!',
    objectiveLabel: 'Győzz le 1 Kazamata (Dungeon) Főellenséget',
    kind: 'clear_dungeon',
    targetCount: 1,
    xpReward: 4600,
    goldReward: 1200,
    ticketReward: 3,
    materialReward: { id: 'mat_shadowcloth', count: 5 },
  },
  {
    id: 'st_7',
    chapter: 7,
    title: 'A 10000×10000 Határvidék',
    speaker: 'Aldric Főstrázsa',
    loreText: 'A távoli Örök Tél és Tűzmező is lángokban áll. Érd el a 40. szintet!',
    objectiveLabel: 'Érd el a 40. hős-szintet (Lv.40)',
    kind: 'level',
    targetCount: 40,
    xpReward: 9500,
    goldReward: 2100,
    ticketReward: 4,
    materialReward: { id: 'mat_firecore', count: 6 },
  },
  {
    id: 'st_8',
    chapter: 8,
    title: 'Sárkányvér és Obszidián',
    speaker: 'Ignis Krónikás',
    loreText: 'Csak a legerősebb hősök bírják ki a Sárkánybérc és Obszidián Kráter pusztítását.',
    objectiveLabel: 'Győzz le összesen 60 szörnyet vagy bosst',
    kind: 'kill_any',
    targetCount: 60,
    xpReward: 22000,
    goldReward: 4200,
    ticketReward: 5,
    materialReward: { id: 'mat_mythic_essence', count: 3 },
  },
  {
    id: 'st_9',
    chapter: 9,
    title: 'A Káosz Hasadéka',
    speaker: 'Vaelen Őrző',
    loreText: 'Lépj be a magasabb szintű kazamatákba és törd meg a Káosz uralmát!',
    objectiveLabel: 'Tisztíts meg 4 Kazamatát (Dungeon Boss)',
    kind: 'clear_dungeon',
    targetCount: 4,
    xpReward: 48000,
    goldReward: 7500,
    ticketReward: 6,
    materialReward: { id: 'mat_mythic_essence', count: 5 },
  },
  {
    id: 'st_10',
    chapter: 10,
    title: 'Éterbérc Halhatatlan Legendája',
    speaker: 'Éterbérc Tanácsa',
    loreText: 'Emelkedj fel Éterbérc legnagyobb bajnokává a végső határokon túl!',
    objectiveLabel: 'Érd el a 150. szintet',
    kind: 'level',
    targetCount: 150,
    xpReward: 120000,
    goldReward: 18000,
    ticketReward: 12,
    materialReward: { id: 'mat_mythic_essence', count: 10 },
  },
];

// Housing System
export interface HouseTierDef {
  tier: number;
  name: string;
  description: string;
  upgradeCostGold: number;
  upgradeMaterials?: Record<string, number>;
  xpBonusPct: number;
  goldBonusPct: number;
  regenBonusPct: number;
}

export const HOUSE_TIERS: HouseTierDef[] = [
  {
    tier: 1,
    name: 'Kalandor Kunyhó',
    description: 'Hangulatos fa-kő otthon saját udvarral és alap bútorokkal.',
    upgradeCostGold: 0,
    xpBonusPct: 5,
    goldBonusPct: 5,
    regenBonusPct: 20,
  },
  {
    tier: 2,
    name: 'Kő-Udvarház',
    description: 'Tágas kétszintes kőház lámpásokkal és gazdag birtokbónusszal.',
    upgradeCostGold: 450,
    upgradeMaterials: { mat_timber: 4, mat_iron: 4 },
    xpBonusPct: 12,
    goldBonusPct: 12,
    regenBonusPct: 45,
  },
  {
    tier: 3,
    name: 'Éter-Kastély',
    description: 'Rúnatornyos nemesi rezidencia izzó éterkristályokkal.',
    upgradeCostGold: 1400,
    upgradeMaterials: { mat_shard: 6, mat_rune: 4, mat_timber: 6 },
    xpBonusPct: 22,
    goldBonusPct: 22,
    regenBonusPct: 75,
  },
  {
    tier: 4,
    name: 'Mennyei Citadella',
    description: 'Aranykupolás legendás palota maximális birodalmi áldással.',
    upgradeCostGold: 3800,
    upgradeMaterials: { mat_dragonscale: 6, mat_mythic_essence: 3, mat_rune: 8 },
    xpBonusPct: 35,
    goldBonusPct: 35,
    regenBonusPct: 120,
  },
];

export type FacilityId = 'smithy' | 'alchemy' | 'trophy_hall' | 'aether_well' | 'beast_stable';

export interface HouseFacilityDef {
  id: FacilityId;
  name: string;
  description: string;
  maxLevel: number;
  baseCostGold: number;
  effectPerLevelLabel: string;
  colorHex: string;
}

export const HOUSE_FACILITIES: HouseFacilityDef[] = [
  {
    id: 'smithy',
    name: 'Birtok Kovácsműhely',
    description: 'Élesíti a fegyvereidet minden kaland előtt.',
    maxLevel: 5,
    baseCostGold: 220,
    effectPerLevelLabel: '+4% ATK szintenként',
    colorHex: '#F97316',
  },
  {
    id: 'alchemy',
    name: 'Alkímia Laboratórium',
    description: 'Növeli az italok és életerő tartalékok erejét.',
    maxLevel: 5,
    baseCostGold: 200,
    effectPerLevelLabel: '+5% Max ÉP & +5% MP',
    colorHex: '#34D399',
  },
  {
    id: 'trophy_hall',
    name: 'Trófeacsarnok',
    description: 'Legyőzött szörnyek dicsősége, növeli a zsákmányt.',
    maxLevel: 5,
    baseCostGold: 260,
    effectPerLevelLabel: '+6% Arany & +5% XP',
    colorHex: '#FBBF24',
  },
  {
    id: 'aether_well',
    name: 'Birtok Éterkútja',
    description: 'Mágikus kristályforrás gyorsabb képesség-töltéssel.',
    maxLevel: 5,
    baseCostGold: 300,
    effectPerLevelLabel: '-2.5% Töltési idő (CDR)',
    colorHex: '#38BDF8',
  },
  {
    id: 'beast_stable',
    name: 'Hátas- & Pet Karám',
    description: 'Megerősíti a hátasaidat és harci petjeidet.',
    maxLevel: 5,
    baseCostGold: 280,
    effectPerLevelLabel: '+6% Pet sebzés & +5% Hátas sebesség',
    colorHex: '#C084FC',
  },
];

export interface HousingState {
  houseTier: number;
  facilities: Record<FacilityId, number>;
}

export function createDefaultHousingState(): HousingState {
  return {
    houseTier: 1,
    facilities: {
      smithy: 0,
      alchemy: 0,
      trophy_hall: 0,
      aether_well: 0,
      beast_stable: 0,
    },
  };
}

// 28 Summonable Bosses at Boss Shrines (Lv.6 -> Lv.200)
export interface SummonBossOption {
  id: string;
  kind: MobKind;
  title: string;
  subtitle: string;
  level: number;
  maxHp: number;
  atk: number;
  xpReward: number;
  goldReward: number;
  summonCost: number;
  cooldownSec: number;
  accentHex: string;
  bodyTintHex: string;
  visualScale: number;
  dropMaterialId: string;
}

export const SUMMONABLE_BOSSES: SummonBossOption[] = [
  { id: 'sb_kragor', kind: 'warlord', title: 'Kragor, a Goblin Hadúr', subtitle: 'Kezdő idézett főellenség.', level: 6, maxHp: 460, atk: 22, xpReward: 260, goldReward: 135, summonCost: 0, cooldownSec: 18, accentHex: '#84CC16', bodyTintHex: '#4D7C0F', visualScale: 1.0, dropMaterialId: 'mat_iron' },
  { id: 'sb_mycelia', kind: 'sporemother', title: 'Mycelia, a Spórakirálynő', subtitle: 'Mérgező erdei ősszellem.', level: 10, maxHp: 740, atk: 30, xpReward: 420, goldReward: 230, summonCost: 50, cooldownSec: 22, accentHex: '#F43F5E', bodyTintHex: '#BE123C', visualScale: 1.05, dropMaterialId: 'mat_timber' },
  { id: 'sb_grimmfang', kind: 'wolf', title: 'Grimmfang, a Vérfarkas-vezér', subtitle: 'Vad falka-vezér villámgyors harapással.', level: 16, maxHp: 1120, atk: 38, xpReward: 700, goldReward: 340, summonCost: 75, cooldownSec: 24, accentHex: '#A855F7', bodyTintHex: '#312E81', visualScale: 1.55, dropMaterialId: 'mat_shadowcloth' },
  { id: 'sb_aurelius', kind: 'titan', title: 'Aurelius, az Éter-titán', subtitle: 'Rúnákkal páncélozott őrző.', level: 22, maxHp: 1650, atk: 48, xpReward: 1100, goldReward: 480, summonCost: 110, cooldownSec: 26, accentHex: '#06B6D4', bodyTintHex: '#0E7490', visualScale: 1.15, dropMaterialId: 'mat_shard' },
  { id: 'sb_ignis', kind: 'dragonlord', title: 'Ignis, a Lángoló Sárkányúr', subtitle: 'A völgy rettegett tűzsárkánya.', level: 28, maxHp: 2350, atk: 60, xpReward: 1750, goldReward: 720, summonCost: 150, cooldownSec: 28, accentHex: '#F97316', bodyTintHex: '#9A3412', visualScale: 1.1, dropMaterialId: 'mat_firecore' },
  { id: 'sb_malakor', kind: 'crypt_guard', title: 'Malakor, a Kriptabajnok', subtitle: 'Fekete acélba zárt élőhalott bajnok.', level: 36, maxHp: 3200, atk: 72, xpReward: 2500, goldReward: 950, summonCost: 200, cooldownSec: 28, accentHex: '#34D399', bodyTintHex: '#065F46', visualScale: 1.65, dropMaterialId: 'mat_shadowcloth' },
  { id: 'sb_prismata', kind: 'golem', title: 'Prismata, a Kristálykolosszus', subtitle: 'Tiszta éterkristályból álló óriás.', level: 44, maxHp: 4400, atk: 84, xpReward: 3600, goldReward: 1250, summonCost: 250, cooldownSec: 30, accentHex: '#38BDF8', bodyTintHex: '#0284C7', visualScale: 1.85, dropMaterialId: 'mat_shard' },
  { id: 'sb_skarn', kind: 'warlord', title: 'Skarn, a Vasököl Kán', subtitle: 'Páncélozott ork-goblin törzsfő.', level: 52, maxHp: 5800, atk: 98, xpReward: 5100, goldReward: 1600, summonCost: 300, cooldownSec: 30, accentHex: '#FB923C', bodyTintHex: '#7C2D12', visualScale: 1.25, dropMaterialId: 'mat_iron' },
  { id: 'sb_sylvara', kind: 'sporemother', title: 'Sylvara, a Berek Úrnője', subtitle: 'Mérgező smaragd spórák királynője.', level: 60, maxHp: 7400, atk: 112, xpReward: 6900, goldReward: 1950, summonCost: 360, cooldownSec: 32, accentHex: '#10B981', bodyTintHex: '#047857', visualScale: 1.25, dropMaterialId: 'mat_timber' },
  { id: 'sb_kalyx', kind: 'void_stalker', title: 'Kalyx, az Árnyék-orgyilkos', subtitle: 'Káosz-hasadékok hangtalan vadásza.', level: 68, maxHp: 9400, atk: 126, xpReward: 9200, goldReward: 2400, summonCost: 420, cooldownSec: 32, accentHex: '#C084FC', bodyTintHex: '#4C1D95', visualScale: 1.65, dropMaterialId: 'mat_shadowcloth' },
  { id: 'sb_runeforged', kind: 'titan', title: 'Thulgar, a Rúnakovács Titán', subtitle: 'Ősi romok őrző istenszobra.', level: 76, maxHp: 11800, atk: 142, xpReward: 12000, goldReward: 2900, summonCost: 480, cooldownSec: 35, accentHex: '#818CF8', bodyTintHex: '#3730A3', visualScale: 1.32, dropMaterialId: 'mat_rune' },
  { id: 'sb_bogmother', kind: 'sporemother', title: 'Mirella, a Lápvidék Boszorkánya', subtitle: 'Sötét mocsári átkok úrnője.', level: 84, maxHp: 14500, atk: 158, xpReward: 15200, goldReward: 3400, summonCost: 540, cooldownSec: 35, accentHex: '#2DD4BF', bodyTintHex: '#115E59', visualScale: 1.32, dropMaterialId: 'mat_shadowcloth' },
  { id: 'sb_frostwing', kind: 'boss', title: 'Jégszárnyú Glacius', subtitle: 'Örök Tél jeges leheletű sárkánya.', level: 92, maxHp: 17800, atk: 176, xpReward: 19000, goldReward: 4000, summonCost: 620, cooldownSec: 35, accentHex: '#7DD3FC', bodyTintHex: '#0369A1', visualScale: 1.35, dropMaterialId: 'mat_shard' },
  { id: 'sb_frostking', kind: 'titan', title: 'Ymir, a Fagykirály', subtitle: 'Hegyi jégóriások halhatatlan uralkodója.', level: 100, maxHp: 21500, atk: 196, xpReward: 24000, goldReward: 4800, summonCost: 700, cooldownSec: 38, accentHex: '#E0F2FE', bodyTintHex: '#1E40AF', visualScale: 1.4, dropMaterialId: 'mat_rune' },
  { id: 'sb_pyraxis', kind: 'dragonlord', title: 'Pyraxis, a Magma-király', subtitle: 'Lávafolyamokból kiemelkedő sárkányúr.', level: 108, maxHp: 26000, atk: 218, xpReward: 29500, goldReward: 5600, summonCost: 780, cooldownSec: 38, accentHex: '#FB7185', bodyTintHex: '#9F1239', visualScale: 1.28, dropMaterialId: 'mat_firecore' },
  { id: 'sb_dunepharaoh', kind: 'titan', title: 'Ra-Khesh, a Sivatagi Fáraó', subtitle: 'Aranypáncélos sivatagi őristen.', level: 116, maxHp: 31000, atk: 240, xpReward: 36000, goldReward: 6500, summonCost: 860, cooldownSec: 40, accentHex: '#FBBF24', bodyTintHex: '#B45309', visualScale: 1.42, dropMaterialId: 'mat_rune' },
  { id: 'sb_sandwyrm', kind: 'dragonlord', title: 'Scorpia, a Dűnék Rémálma', subtitle: 'Aranyhomok alól támadó sivatagi sárkány.', level: 124, maxHp: 36800, atk: 264, xpReward: 43000, goldReward: 7400, summonCost: 940, cooldownSec: 40, accentHex: '#F59E0B', bodyTintHex: '#78350F', visualScale: 1.32, dropMaterialId: 'mat_dragonscale' },
  { id: 'sb_drakeemperor', kind: 'boss', title: 'Vaelor, a Sárkánybérc Császára', subtitle: 'Északnyugati csúcsok veretlen sárkányura.', level: 132, maxHp: 43500, atk: 290, xpReward: 52000, goldReward: 8600, summonCost: 1050, cooldownSec: 42, accentHex: '#EF4444', bodyTintHex: '#7F1D1D', visualScale: 1.45, dropMaterialId: 'mat_dragonscale' },
  { id: 'sb_obsidiangod', kind: 'golem', title: 'Vulcanox, az Obszidián Gólem', subtitle: 'Elpusztíthatatlan vulkánkő monstrum.', level: 140, maxHp: 51000, atk: 318, xpReward: 62000, goldReward: 9800, summonCost: 1150, cooldownSec: 42, accentHex: '#F43F5E', bodyTintHex: '#18181B', visualScale: 2.15, dropMaterialId: 'mat_firecore' },
  { id: 'sb_bloodmoon', kind: 'wolf', title: 'Fenrir, a Vérhold Bestiája', subtitle: 'Kozmikus farkasistenség vérvörös bundával.', level: 148, maxHp: 59500, atk: 348, xpReward: 74000, goldReward: 11200, summonCost: 1250, cooldownSec: 44, accentHex: '#EF4444', bodyTintHex: '#450A0A', visualScale: 2.0, dropMaterialId: 'mat_shadowcloth' },
  { id: 'sb_astral', kind: 'titan', title: 'Aetherion, a Csillag-titán', subtitle: 'Csillagporból szőtt éteri őrző.', level: 156, maxHp: 69000, atk: 380, xpReward: 88000, goldReward: 12800, summonCost: 1380, cooldownSec: 45, accentHex: '#E879F9', bodyTintHex: '#701A75', visualScale: 1.5, dropMaterialId: 'mat_mythic_essence' },
  { id: 'sb_nebula', kind: 'void_stalker', title: 'Nyxara, a Ködfátyol Démon', subtitle: 'Asztrális dimenziók sötét királynője.', level: 164, maxHp: 80000, atk: 415, xpReward: 104000, goldReward: 14500, summonCost: 1500, cooldownSec: 45, accentHex: '#38BDF8', bodyTintHex: '#0F172A', visualScale: 1.95, dropMaterialId: 'mat_mythic_essence' },
  { id: 'sb_crimsonlord', kind: 'warlord', title: 'Azaroth, a Vörös Hadisten', subtitle: 'Háborúk örök győztese lángoló bárddal.', level: 172, maxHp: 93000, atk: 452, xpReward: 122000, goldReward: 16500, summonCost: 1650, cooldownSec: 48, accentHex: '#DC2626', bodyTintHex: '#450A0A', visualScale: 1.48, dropMaterialId: 'mat_firecore' },
  { id: 'sb_morvath_echo', kind: 'dungeon_overlord', title: 'Morvath Káosz-árnyéka', subtitle: 'A Káosz-citadella urának földi manifesztációja.', level: 180, maxHp: 108000, atk: 495, xpReward: 145000, goldReward: 19000, summonCost: 1850, cooldownSec: 50, accentHex: '#A855F7', bodyTintHex: '#3B0764', visualScale: 1.3, dropMaterialId: 'mat_mythic_essence' },
  { id: 'sb_celestia', kind: 'boss', title: 'Solaria, a Napfény Sárkánynő', subtitle: 'Vakító aranylángú égi sárkány.', level: 188, maxHp: 126000, atk: 540, xpReward: 172000, goldReward: 22000, summonCost: 2100, cooldownSec: 52, accentHex: '#FDE047', bodyTintHex: '#CA8A04', visualScale: 1.55, dropMaterialId: 'mat_dragonscale' },
  { id: 'sb_abyssal_king', kind: 'dragonlord', title: 'Malphas, a Mélység Császára', subtitle: 'Tűz és üresség szülötte.', level: 194, maxHp: 148000, atk: 590, xpReward: 205000, goldReward: 26000, summonCost: 2400, cooldownSec: 55, accentHex: '#F43F5E', bodyTintHex: '#1E1B4B', visualScale: 1.48, dropMaterialId: 'mat_mythic_essence' },
  { id: 'sb_eternal_one', kind: 'dungeon_overlord', title: 'Aeterion Omega, az Ősisten', subtitle: 'Éterbérc leghatalmasabb, végső oltár-istenje (Lv.200)!', level: 200, maxHp: 185000, atk: 660, xpReward: 260000, goldReward: 34000, summonCost: 3000, cooldownSec: 60, accentHex: '#FBBF24', bodyTintHex: '#0F172A', visualScale: 1.55, dropMaterialId: 'mat_mythic_essence' },
];

export const SUMMON_BOSS_BY_ID: Record<string, SummonBossOption> = Object.fromEntries(
  SUMMONABLE_BOSSES.map((b) => [b.id, b])
);
