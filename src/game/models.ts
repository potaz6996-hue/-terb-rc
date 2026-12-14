import * as THREE from 'three';
import {
  BOSS_SHRINES,
  DUNGEONS,
  RESOURCE_NODE_SPECS,
  WAYSTONE_DESTINATIONS,
  groundHeightAt,
  isBossKind,
  zoneNameAt,
} from '../shared/worldData';
import type { HeroClassId, MobKind } from '../shared/worldData';
import {
  createBarkTexture,
  createCobblestoneTextureSet,
  createContactShadowTexture,
  createGlowSpriteTexture,
  createMagmaTexture,
  createPortalVortexMaterial,
  createRoofShingleTexture,
  createSkyDomeMesh,
  createStoneWallTextureSet,
  createTerrainDetailTextureSet,
  createWaterNormalTexture,
} from './materials';
import { buildHousingEstate } from './entities';
import type { HousingVisualHandles } from './entities';

export interface AnimatedActorRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftArm: THREE.Object3D;
  cape?: THREE.Object3D;
  auraRing?: THREE.Mesh;
  slashArc?: THREE.Mesh;
  orbitAccessory?: THREE.Object3D;
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
  tail?: THREE.Object3D;
}

export interface WorldAnimationHandles {
  skyMat: THREE.ShaderMaterial;
  skyDome: THREE.Mesh;
  overworldGroup: THREE.Group;
  dungeonGroups: Map<string, THREE.Group>;
  realmLight: THREE.PointLight;
  portalOuterRing: THREE.Mesh;
  portalInnerRing: THREE.Mesh;
  portalCrystal: THREE.Mesh;
  portalBeam: THREE.Mesh;
  portalVortexMat: THREE.ShaderMaterial;
  forgeFlame: THREE.Mesh;
  fountainJet: THREE.Mesh;
  fountainRing: THREE.Mesh;
  cloudGroup: THREE.Group;
  fireflies: THREE.Points;
  aetherDust: THREE.Points;
  weatherPoints: THREE.Points;
  weatherMat: THREE.PointsMaterial;
  brazierFlames: THREE.Mesh[];
  shrineOrbs: { shrineId: string; orb: THREE.Mesh; ring: THREE.Mesh }[];
  floatingIslands: { group: THREE.Group; baseY: number; phase: number }[];
  waterMeshes: THREE.Mesh[];
  waterNormalTex: THREE.CanvasTexture;
  magmaMat: THREE.MeshStandardMaterial;
  windUniform: { value: number };
  housingVisuals: HousingVisualHandles;
  resourceNodeMeshes: Map<string, THREE.Group>;
  updateWorldChunk: (focusX: number, focusZ: number) => void;
}

let sharedShadowMat: THREE.MeshBasicMaterial | null = null;

function getContactShadowMesh(radius = 0.85): THREE.Mesh {
  if (!sharedShadowMat) {
    sharedShadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
  }
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), sharedShadowMat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.03;
  return plane;
}

export function buildHeroRig(heroClass: HeroClassId, weaponTier: number): AnimatedActorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(getContactShadowMesh(0.92));

  const classPalette: Record<
    HeroClassId,
    { primary: number; secondary: number; accent: number; metalness: number }
  > = {
    knight: { primary: 0x2563eb, secondary: 0xe2e8f0, accent: 0xf59e0b, metalness: 0.72 },
    archer: { primary: 0x059669, secondary: 0x92400e, accent: 0x34d399, metalness: 0.18 },
    mage: { primary: 0x6d28d9, secondary: 0x312e81, accent: 0x38bdf8, metalness: 0.24 },
    berserker: { primary: 0xb91c1c, secondary: 0x334155, accent: 0xf97316, metalness: 0.62 },
    assassin: { primary: 0x0f766e, secondary: 0x0f172a, accent: 0x2dd4bf, metalness: 0.42 },
    paladin: { primary: 0xd97706, secondary: 0xf8fafc, accent: 0x38bdf8, metalness: 0.78 },
  };
  const pal = classPalette[heroClass];

  const armorMat = new THREE.MeshStandardMaterial({
    color: pal.primary,
    roughness: 0.32,
    metalness: pal.metalness,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: pal.secondary,
    roughness: 0.2,
    metalness: heroClass === 'knight' || heroClass === 'paladin' ? 0.88 : 0.34,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: pal.accent,
    roughness: 0.22,
    metalness: 0.72,
    emissive: pal.accent,
    emissiveIntensity: 0.22,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf5cba7,
    roughness: 0.74,
    metalness: 0.0,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x292524,
    roughness: 0.72,
    metalness: 0.18,
  });

  // Articulated Legs with knee guards
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.2, 0.78, 0);
  const lLegMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.36, 4, 8), trimMat);
  lLegMesh.position.y = -0.28;
  lLegMesh.castShadow = true;
  const lKnee = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), accentMat);
  lKnee.position.set(0, -0.28, 0.08);
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.34), bootMat);
  lBoot.position.set(0, -0.64, 0.04);
  leftLeg.add(lLegMesh, lKnee, lBoot);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.2, 0.78, 0);
  const rLegMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.36, 4, 8), trimMat);
  rLegMesh.position.y = -0.28;
  rLegMesh.castShadow = true;
  const rKnee = lKnee.clone();
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.34), bootMat);
  rBoot.position.set(0, -0.64, 0.04);
  rightLeg.add(rLegMesh, rKnee, rBoot);
  bodyGroup.add(rightLeg);

  // Sculpted Torso, Breastplate Trim, Chest Crest & Belt
  const torsoRadiusTop = heroClass === 'berserker' ? 0.49 : 0.43;
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoRadiusTop, 0.34, 0.84, 10),
    armorMat
  );
  torso.position.y = 1.2;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 14), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.6;
  bodyGroup.add(collar);

  const chestCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), accentMat);
  chestCrest.position.set(0, 1.32, 0.36);
  chestCrest.scale.set(1, 1.25, 0.52);
  bodyGroup.add(chestCrest);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.14, 10), accentMat);
  belt.position.y = 0.84;
  bodyGroup.add(belt);

  // Layered Pauldrons
  const pauldronGeo = new THREE.SphereGeometry(heroClass === 'berserker' ? 0.28 : 0.24, 10, 8);
  const leftPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  leftPauldron.position.set(-0.49, 1.54, 0);
  leftPauldron.scale.set(1.12, 0.86, 1.04);
  leftPauldron.castShadow = true;
  const leftTrim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 6, 12), accentMat);
  leftTrim.rotation.y = Math.PI / 2;
  leftTrim.position.set(-0.5, 1.5, 0);
  const rightPauldron = leftPauldron.clone();
  rightPauldron.position.x = 0.49;
  const rightTrim = leftTrim.clone();
  rightTrim.position.x = 0.5;
  bodyGroup.add(leftPauldron, leftTrim, rightPauldron, rightTrim);

  // Flowing Cape
  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 1.02, 0.06),
    new THREE.MeshStandardMaterial({
      color: pal.accent,
      roughness: 0.72,
      metalness: 0.1,
    })
  );
  cape.position.set(0, 1.08, -0.31);
  cape.rotation.x = 0.14;
  cape.castShadow = true;
  bodyGroup.add(cape);

  // Head + Eyes + Class Headgear
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), skinMat);
  head.position.y = 1.86;
  head.castShadow = true;
  bodyGroup.add(head);

  const eyeMat = new THREE.MeshStandardMaterial({
    color: heroClass === 'assassin' ? 0x2dd4bf : heroClass === 'mage' ? 0x7dd3fc : 0x0f172a,
    emissive: heroClass === 'assassin' ? 0x2dd4bf : heroClass === 'mage' ? 0x38bdf8 : 0x000000,
    emissiveIntensity: heroClass === 'assassin' || heroClass === 'mage' ? 1.1 : 0,
  });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeMat);
  eyeL.position.set(-0.09, 1.88, 0.23);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.09;
  bodyGroup.add(eyeL, eyeR);

  let orbitAccessory: THREE.Object3D | undefined;

  if (heroClass === 'knight') {
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.34, 8), trimMat);
    helm.position.y = 1.98;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.9 })
    );
    visor.position.set(0, 1.9, 0.25);
    const plume = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.32, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 })
    );
    plume.position.set(0, 2.25, -0.05);
    bodyGroup.add(helm, visor, plume);
  } else if (heroClass === 'archer') {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.52, 8), armorMat);
    hood.position.set(0, 2.1, -0.05);
    hood.rotation.x = -0.15;
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.58, 7), trimMat);
    quiver.position.set(-0.22, 1.28, -0.36);
    quiver.rotation.z = 0.35;
    bodyGroup.add(hood, quiver);
  } else if (heroClass === 'mage') {
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.05, 16), armorMat);
    hatBrim.position.y = 2.08;
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.31, 0.08, 12), accentMat);
    hatBand.position.y = 2.13;
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.64, 14), armorMat);
    hatCone.position.set(0, 2.41, -0.04);
    hatCone.rotation.x = -0.12;
    bodyGroup.add(hatBrim, hatBand, hatCone);
  } else if (heroClass === 'berserker') {
    const warHelm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.3, 8), trimMat);
    warHelm.position.y = 2.0;
    const hornGeo = new THREE.ConeGeometry(0.075, 0.4, 6);
    const hornL = new THREE.Mesh(
      hornGeo,
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.36 })
    );
    hornL.position.set(-0.29, 2.15, 0);
    hornL.rotation.z = 0.72;
    const hornR = hornL.clone();
    hornR.position.x = 0.29;
    hornR.rotation.z = -0.72;
    bodyGroup.add(warHelm, hornL, hornR);
  } else if (heroClass === 'assassin') {
    const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.29, 10, 8), trimMat);
    cowl.position.set(0, 1.92, -0.03);
    cowl.scale.set(1.02, 1.05, 1.05);
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.18, 8), armorMat);
    mask.position.set(0, 1.77, 0.04);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 6, 12), accentMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.65;
    bodyGroup.add(cowl, mask, scarf);
  } else {
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 6, 16), armorMat);
    circlet.rotation.x = Math.PI / 2;
    circlet.position.y = 2.02;
    const wingGeo = new THREE.BoxGeometry(0.06, 0.3, 0.14);
    const wingL = new THREE.Mesh(wingGeo, trimMat);
    wingL.position.set(-0.3, 2.1, -0.02);
    wingL.rotation.z = 0.35;
    const wingR = wingL.clone();
    wingR.position.x = 0.3;
    wingR.rotation.z = -0.35;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.026, 8, 24),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xfacc15,
        emissiveIntensity: 1.45,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 2.35, -0.05);
    orbitAccessory = halo;
    bodyGroup.add(circlet, wingL, wingR, halo);
  }

  // Arms & Tiered Bloom-Reactive Weapons
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.5, 1.44, 0);
  const lArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.36, 4, 8), armorMat);
  lArmMesh.position.y = -0.26;
  leftArm.add(lArmMesh);

  const tierColors = [0x94a3b8, 0xe2e8f0, 0x38bdf8, 0xfbbf24, 0xf97316];
  const weaponColor = tierColors[Math.min(tierColors.length - 1, Math.max(0, weaponTier - 1))];
  const bladeMat = new THREE.MeshStandardMaterial({
    color: weaponColor,
    roughness: 0.14,
    metalness: 0.92,
    emissive: weaponTier >= 2 ? weaponColor : 0x000000,
    emissiveIntensity: weaponTier >= 4 ? 1.25 : weaponTier === 3 ? 0.8 : weaponTier === 2 ? 0.32 : 0,
  });

  if (heroClass === 'knight' || heroClass === 'paladin') {
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.7, 0.54), armorMat);
    shield.position.set(-0.15, -0.32, 0.16);
    const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 0.56), accentMat);
    shieldRim.position.set(-0.15, -0.32, 0.16);
    leftArm.add(shield, shieldRim);
  } else if (heroClass === 'assassin') {
    const offDagger = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.68, 4), bladeMat);
    offDagger.position.set(0, -0.45, 0.24);
    offDagger.rotation.x = Math.PI / 2.2;
    leftArm.add(offDagger);
  }
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.5, 1.44, 0);
  const rArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.36, 4, 8), armorMat);
  rArmMesh.position.y = -0.26;
  rightArm.add(rArmMesh);

  if (heroClass === 'knight') {
    const swordGroup = new THREE.Group();
    swordGroup.position.set(0, -0.5, 0.16);
    swordGroup.rotation.x = Math.PI / 2.5;
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.08), accentMat);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.18, 0.045), bladeMat);
    blade.position.y = 0.61;
    blade.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 4), bladeMat);
    tip.position.y = 1.28;
    tip.rotation.y = Math.PI / 4;
    swordGroup.add(hilt, blade, tip);
    rightArm.add(swordGroup);
  } else if (heroClass === 'archer') {
    const bow = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.045, 6, 18, Math.PI),
      new THREE.MeshStandardMaterial({
        color: weaponTier >= 3 ? weaponColor : 0x92400e,
        roughness: 0.4,
        metalness: weaponTier >= 3 ? 0.68 : 0.15,
        emissive: weaponTier >= 3 ? weaponColor : 0x000000,
        emissiveIntensity: weaponTier >= 4 ? 0.9 : 0.35,
      })
    );
    bow.position.set(0.05, -0.35, 0.34);
    bow.rotation.z = -Math.PI / 2;
    bow.rotation.y = Math.PI / 2;
    rightArm.add(bow);
  } else if (heroClass === 'mage') {
    const staffGroup = new THREE.Group();
    staffGroup.position.set(0, -0.38, 0.2);
    staffGroup.rotation.x = Math.PI / 4;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 1.62, 8),
      new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.46 })
    );
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2, 0),
      new THREE.MeshStandardMaterial({
        color: weaponColor,
        emissive: weaponTier >= 5 ? 0xf97316 : 0x38bdf8,
        emissiveIntensity: 1.45,
        roughness: 0.1,
        metalness: 0.48,
      })
    );
    orb.position.y = 0.89;
    const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 6, 18), accentMat);
    orbRing.position.y = 0.89;
    orbitAccessory = orbRing;
    staffGroup.add(shaft, orb, orbRing);
    rightArm.add(staffGroup);
  } else if (heroClass === 'berserker') {
    const axeGroup = new THREE.Group();
    axeGroup.position.set(0, -0.45, 0.2);
    axeGroup.rotation.x = Math.PI / 2.6;
    const haft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 1.48, 8),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 })
    );
    haft.position.y = 0.5;
    const headBlade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.08), bladeMat);
    headBlade.position.y = 1.07;
    headBlade.castShadow = true;
    axeGroup.add(haft, headBlade);
    rightArm.add(axeGroup);
  } else if (heroClass === 'assassin') {
    const mainDagger = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.74, 4), bladeMat);
    mainDagger.position.set(0, -0.45, 0.26);
    mainDagger.rotation.x = Math.PI / 2.2;
    rightArm.add(mainDagger);
  } else {
    const hammerGroup = new THREE.Group();
    hammerGroup.position.set(0, -0.44, 0.18);
    hammerGroup.rotation.x = Math.PI / 2.6;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 1.28, 8),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.68 })
    );
    handle.position.y = 0.45;
    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.32), bladeMat);
    hammerHead.position.y = 1.04;
    hammerHead.castShadow = true;
    hammerGroup.add(handle, hammerHead);
    rightArm.add(hammerGroup);
  }
  bodyGroup.add(rightArm);

  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.88, 22, 1, -Math.PI * 0.4, Math.PI * 0.8),
    new THREE.MeshBasicMaterial({
      color: pal.accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.set(0, 1.15, 0.6);
  slashArc.visible = false;
  root.add(slashArc);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 0.96, 36),
    new THREE.MeshBasicMaterial({
      color: pal.accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.05;
  auraRing.visible = false;
  root.add(auraRing);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    rightArm,
    leftArm,
    cape,
    auraRing,
    slashArc,
    orbitAccessory,
  };
}

export function buildMobRig(kind: MobKind): AnimatedActorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const bossMob = isBossKind(kind);
  root.add(getContactShadowMesh(bossMob ? 2.4 : 0.98));

  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  let orbitAccessory: THREE.Object3D | undefined;
  let wingL: THREE.Object3D | undefined;
  let wingR: THREE.Object3D | undefined;
  let tail: THREE.Object3D | undefined;

  if (kind === 'goblin') {
    const skin = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.68 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.15,
    });

    const lL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.28, 4, 6), skin);
    lL.position.set(-0.18, 0.24, 0);
    const rL = lL.clone();
    rL.position.x = 0.18;
    leftLeg.add(lL);
    rightLeg.add(rL);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.66, 8), leather);
    torso.position.y = 0.78;
    torso.castShadow = true;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), skin);
    head.position.y = 1.35;
    head.castShadow = true;

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), skin);
    nose.position.set(0, 1.32, 0.3);
    nose.rotation.x = Math.PI / 2;

    const earGeo = new THREE.ConeGeometry(0.12, 0.38, 4);
    const earL = new THREE.Mesh(earGeo, skin);
    earL.position.set(-0.34, 1.4, 0);
    earL.rotation.z = Math.PI / 2.2;
    const earR = new THREE.Mesh(earGeo, skin);
    earR.position.set(0.34, 1.4, 0);
    earR.rotation.z = -Math.PI / 2.2;

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), eyeMat);
    eyeL.position.set(-0.11, 1.39, 0.24);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.11;

    const club = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.05, 0.76, 6),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88 })
    );
    club.position.set(0.45, 0.9, 0.24);
    club.rotation.x = Math.PI / 3;
    rightArm.add(club);

    bodyGroup.add(leftLeg, rightLeg, torso, head, nose, earL, earR, eyeL, eyeR, rightArm);
  } else if (kind === 'shroom') {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      roughness: 0.4,
      emissive: 0x881337,
      emissiveIntensity: 0.22,
    });
    const spotMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xfacc15,
      emissiveIntensity: 1.05,
    });

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.95, 12), stemMat);
    stem.position.y = 0.55;
    stem.castShadow = true;

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      capMat
    );
    cap.position.y = 0.98;
    cap.castShadow = true;

    [
      [0.42, 1.42, 0.28],
      [-0.38, 1.46, -0.22],
      [0.05, 1.62, -0.35],
      [-0.32, 1.38, 0.44],
    ].forEach(([sx, sy, sz]) => {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 7), spotMat);
      spot.position.set(sx, sy, sz);
      bodyGroup.add(spot);
    });

    const eyeL = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x1c1917 })
    );
    eyeL.position.set(-0.13, 0.72, 0.38);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.13;

    bodyGroup.add(stem, cap, eyeL, eyeR);
  } else if (kind === 'golem') {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.84,
      metalness: 0.22,
      flatShading: true,
    });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.35,
      roughness: 0.12,
      metalness: 0.45,
    });

    const lL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), stoneMat);
    lL.position.set(-0.44, 0.38, 0);
    const rL = lL.clone();
    rL.position.x = 0.44;
    leftLeg.add(lL);
    rightLeg.add(rL);

    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), stoneMat);
    chest.position.y = 1.28;
    chest.castShadow = true;

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), crystalMat);
    core.position.set(0, 1.3, 0.65);
    orbitAccessory = core;

    const shoulderCrystalL = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.82, 5), crystalMat);
    shoulderCrystalL.position.set(-0.84, 1.92, 0);
    shoulderCrystalL.rotation.z = 0.42;
    const shoulderCrystalR = shoulderCrystalL.clone();
    shoulderCrystalR.position.x = 0.84;
    shoulderCrystalR.rotation.z = -0.42;

    const fistL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.84, 0.46), stoneMat);
    fistL.position.set(-1.1, 0.96, 0.16);
    const fistR = fistL.clone();
    fistR.position.x = 1.1;
    leftArm.add(fistL);
    rightArm.add(fistR);

    bodyGroup.add(leftLeg, rightLeg, chest, core, shoulderCrystalL, shoulderCrystalR, leftArm, rightArm);
  } else if (kind === 'wolf') {
    const furMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.78 });
    const maneMat = new THREE.MeshStandardMaterial({
      color: 0x4338ca,
      emissive: 0x3730a3,
      emissiveIntensity: 0.42,
      roughness: 0.6,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.45,
    });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.86, 4, 8), furMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 0.78;
    torso.castShadow = true;

    const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), maneMat);
    mane.position.set(0, 0.96, 0.52);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.58), furMat);
    head.position.set(0, 1.06, 0.86);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 6), furMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.98, 1.24);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), eyeMat);
    eyeL.position.set(-0.14, 1.14, 1.12);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.14;

    const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.78, 6), maneMat);
    tailMesh.position.set(0, 0.96, -0.88);
    tailMesh.rotation.x = -Math.PI / 3;

    const legGeo = new THREE.CapsuleGeometry(0.085, 0.38, 4, 6);
    const fl = new THREE.Mesh(legGeo, furMat);
    fl.position.set(-0.24, 0.28, 0.45);
    const fr = fl.clone();
    fr.position.x = 0.24;
    const bl = fl.clone();
    bl.position.z = -0.45;
    const br = fr.clone();
    br.position.z = -0.45;

    leftLeg.add(fl, br);
    rightLeg.add(fr, bl);
    bodyGroup.add(torso, mane, head, snout, eyeL, eyeR, tailMesh, leftLeg, rightLeg);
  } else if (kind === 'warlord') {
    const skin = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.62 });
    const armor = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.4, metalness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.22,
      metalness: 0.88,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.45,
    });

    const lL = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.55, 4, 8), armor);
    lL.position.set(-0.42, 0.52, 0);
    const rL = lL.clone();
    rL.position.x = 0.42;
    leftLeg.add(lL);
    rightLeg.add(rL);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.58, 1.44, 10), armor);
    torso.position.y = 1.58;
    torso.castShadow = true;

    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 1.66, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.82 })
    );
    cape.position.set(0, 1.45, -0.58);
    cape.rotation.x = 0.18;

    const pauldronL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), goldMat);
    pauldronL.position.set(-0.94, 2.26, 0);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.94;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), skin);
    head.position.y = 2.65;
    head.castShadow = true;

    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 6), goldMat);
    hornL.position.set(-0.42, 3.08, 0.05);
    hornL.rotation.x = -0.15;
    hornL.rotation.z = 0.55;
    const hornR = hornL.clone();
    hornR.position.x = 0.42;
    hornR.rotation.z = -0.55;

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), eyeMat);
    eyeL.position.set(-0.18, 2.7, 0.44);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.18;

    const axeShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.35, 8), armor);
    axeShaft.position.set(0.95, 1.65, 0.42);
    axeShaft.rotation.x = Math.PI / 3;
    const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.74), goldMat);
    axeBlade.position.set(0.95, 2.25, 1.25);
    rightArm.add(axeShaft, axeBlade);

    bodyGroup.add(leftLeg, rightLeg, torso, cape, pauldronL, pauldronR, head, hornL, hornR, eyeL, eyeR, rightArm);
  } else if (kind === 'sporemother') {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.68 });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xbe185d,
      emissive: 0x831843,
      emissiveIntensity: 0.42,
      roughness: 0.34,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 1.5,
    });

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.98, 2.15, 16), stemMat);
    stem.position.y = 1.1;
    stem.castShadow = true;

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      capMat
    );
    cap.position.y = 2.05;
    cap.castShadow = true;

    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.085, 8, 24), glowMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 3.58;
    orbitAccessory = crown;

    [
      [0.9, 2.95, 0.65],
      [-0.85, 3.0, -0.52],
      [0.12, 3.4, -0.78],
      [-0.72, 2.8, 0.95],
      [0.65, 2.7, -0.92],
    ].forEach(([sx, sy, sz]) => {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), glowMat);
      spot.position.set(sx, sy, sz);
      bodyGroup.add(spot);
    });

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), glowMat);
    eyeL.position.set(-0.24, 1.45, 0.76);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.24;

    bodyGroup.add(stem, cap, crown, eyeL, eyeR);
  } else if (kind === 'titan') {
    const monolithMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.3,
      metalness: 0.78,
      flatShading: true,
    });
    const runeMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.55,
      roughness: 0.12,
      metalness: 0.52,
    });

    const chest = new THREE.Mesh(new THREE.OctahedronGeometry(1.38, 0), monolithMat);
    chest.position.y = 2.55;
    chest.scale.set(1.16, 1.25, 0.85);
    chest.castShadow = true;

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), runeMat);
    core.position.set(0, 2.55, 0.82);

    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.095, 8, 36), runeMat);
    haloRing.position.y = 2.6;
    orbitAccessory = haloRing;

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.85, 6), monolithMat);
    head.position.y = 4.1;
    const crownCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.76, 5), runeMat);
    crownCrystal.position.y = 4.8;

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.88, 0.66), monolithMat);
    armL.position.set(-1.66, 2.25, 0.25);
    const armR = armL.clone();
    armR.position.x = 1.66;
    leftArm.add(armL);
    rightArm.add(armR);

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.16, 1.25, 6), monolithMat);
    legL.position.set(-0.62, 0.8, 0);
    const legR = legL.clone();
    legR.position.x = 0.62;
    leftLeg.add(legL);
    rightLeg.add(legR);

    bodyGroup.add(chest, core, haloRing, head, crownCrystal, leftArm, rightArm, leftLeg, rightLeg);
  } else if (kind === 'crypt_guard') {
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
    const darkArmor = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.72,
    });
    const cryptGlow = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.0,
    });

    const lL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.72, 6), boneMat);
    lL.position.set(-0.18, 0.36, 0);
    const rL = lL.clone();
    rL.position.x = 0.18;
    leftLeg.add(lL);
    rightLeg.add(rL);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.25, 0.8, 8), darkArmor);
    torso.position.y = 1.1;
    torso.castShadow = true;

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), boneMat);
    skull.position.y = 1.72;
    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.36, 6), darkArmor);
    helm.position.y = 1.94;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), cryptGlow);
    eyeL.position.set(-0.09, 1.72, 0.22);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.09;

    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 0.56), darkArmor);
    shield.position.set(-0.46, 1.1, 0.18);
    leftArm.add(shield);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 0.06), cryptGlow);
    blade.position.set(0.46, 1.25, 0.34);
    blade.rotation.x = Math.PI / 3;
    rightArm.add(blade);

    bodyGroup.add(leftLeg, rightLeg, torso, skull, helm, eyeL, eyeR, leftArm, rightArm);
  } else if (kind === 'void_stalker') {
    const voidBody = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      roughness: 0.42,
      metalness: 0.45,
    });
    const voidGlow = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.05,
    });

    const lL = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.48, 4, 6), voidBody);
    lL.position.set(-0.26, 0.38, 0);
    const rL = lL.clone();
    rL.position.x = 0.26;
    leftLeg.add(lL);
    rightLeg.add(rL);

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), voidBody);
    torso.position.y = 1.25;
    torso.scale.set(1.05, 1.25, 0.85);
    torso.castShadow = true;

    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), voidGlow);
    chestCore.position.set(0, 1.3, 0.44);
    orbitAccessory = chestCore;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), voidBody);
    head.position.y = 2.02;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.56, 5), voidGlow);
    hornL.position.set(-0.24, 2.34, -0.05);
    hornL.rotation.z = 0.48;
    const hornR = hornL.clone();
    hornR.position.x = 0.24;
    hornR.rotation.z = -0.48;

    const clawL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.72, 4), voidGlow);
    clawL.position.set(-0.62, 1.05, 0.28);
    clawL.rotation.x = Math.PI / 2.4;
    const clawR = clawL.clone();
    clawR.position.x = 0.62;
    leftArm.add(clawL);
    rightArm.add(clawR);

    bodyGroup.add(leftLeg, rightLeg, torso, chestCore, head, hornL, hornR, leftArm, rightArm);
  } else {
    // Ősi Sárkányőrző ('boss'), Ignis ('dragonlord') & Morvath ('dungeon_overlord')
    const isDragonLord = kind === 'dragonlord' || kind === 'dungeon_overlord';
    const isAbyss = kind === 'dungeon_overlord';
    const scaleMult = kind === 'dragonlord' ? 1.32 : isAbyss ? 1.38 : 1.04;

    const scaleMat = new THREE.MeshStandardMaterial({
      color: isAbyss ? 0x1e1b4b : isDragonLord ? 0x4c0519 : 0x991b1b,
      roughness: 0.28,
      metalness: isDragonLord ? 0.62 : 0.45,
      flatShading: true,
    });
    const underbellyMat = new THREE.MeshStandardMaterial({
      color: isAbyss ? 0x311042 : isDragonLord ? 0x7c2d12 : 0x451a03,
      roughness: 0.48,
      metalness: 0.32,
    });
    const wingMembraneMat = new THREE.MeshStandardMaterial({
      color: isAbyss ? 0x7e22ce : isDragonLord ? 0xdc2626 : 0xb91c1c,
      emissive: isAbyss ? 0x581c87 : isDragonLord ? 0xea580c : 0x7f1d1d,
      emissiveIntensity: isDragonLord ? 0.38 : 0.2,
      roughness: 0.42,
      metalness: 0.18,
      side: THREE.DoubleSide,
    });
    const hornMat = new THREE.MeshStandardMaterial({
      color: isAbyss ? 0xe879f9 : 0xfbbf24,
      roughness: 0.2,
      metalness: 0.88,
    });
    const flameMat = new THREE.MeshStandardMaterial({
      color: isAbyss ? 0xf43f5e : isDragonLord ? 0xfdba74 : 0xfb923c,
      emissive: isAbyss ? 0xe11d48 : isDragonLord ? 0xf97316 : 0xea580c,
      emissiveIntensity: 1.05,
    });

    const dragonGroup = new THREE.Group();
    dragonGroup.scale.setScalar(scaleMult);

    // Sculpted Armored Torso & Molten Heart Core
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.42, 0), scaleMat);
    torso.position.y = 2.05;
    torso.scale.set(1.05, 1.12, 1.28);
    torso.castShadow = true;

    const chestPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.72, 1.65, 8), underbellyMat);
    chestPlate.position.set(0, 1.85, 0.58);
    chestPlate.rotation.x = 0.25;

    const magmaCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), flameMat);
    magmaCore.position.set(0, 2.15, 1.24);
    orbitAccessory = magmaCore;

    // Dorsal Spine Ridges
    for (let i = 0; i < 4; i++) {
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.62 - i * 0.08, 4), hornMat);
      spine.position.set(0, 3.25 - i * 0.28, 0.2 - i * 0.56);
      spine.rotation.x = -0.35;
      dragonGroup.add(spine);
    }

    // Arched Neck + Sculpted Snout + Twin Swept Horns
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.72, 1.45, 8), scaleMat);
    neck.position.set(0, 3.12, 0.85);
    neck.rotation.x = 0.48;
    neck.castShadow = true;

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.76, 1.05), scaleMat);
    skull.position.set(0, 3.65, 1.46);
    skull.castShadow = true;

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.86), scaleMat);
    snout.position.set(0, 3.55, 2.12);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.2, 0.76), underbellyMat);
    jaw.position.set(0, 3.24, 2.02);
    jaw.rotation.x = 0.12;

    const throatEmber = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), flameMat);
    throatEmber.position.set(0, 3.38, 2.16);

    const hornBaseL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 6), hornMat);
    hornBaseL.position.set(-0.38, 4.18, 1.15);
    hornBaseL.rotation.x = -0.58;
    hornBaseL.rotation.z = 0.28;
    const hornTipL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.7, 5), hornMat);
    hornTipL.position.set(-0.56, 4.65, 0.72);
    hornTipL.rotation.x = -0.82;
    hornTipL.rotation.z = 0.16;

    const hornBaseR = hornBaseL.clone();
    hornBaseR.position.x = 0.38;
    hornBaseR.rotation.z = -0.28;
    const hornTipR = hornTipL.clone();
    hornTipR.position.x = 0.56;
    hornTipR.rotation.z = -0.16;

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), flameMat);
    eyeL.position.set(-0.32, 3.74, 1.98);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.32;

    // Articulated Multi-Segment Dragon Wings
    const buildDragonWing = (side: -1 | 1) => {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 0.92, 2.75, -0.22);

      const armBone = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.1, 6), scaleMat);
      armBone.position.set(side * 1.0, 0.55, 0.05);
      armBone.rotation.z = side * -1.05;

      const innerMembrane = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.45, 0.06), wingMembraneMat);
      innerMembrane.position.set(side * 1.1, 0.12, -0.16);
      innerMembrane.rotation.z = side * 0.22;
      innerMembrane.castShadow = true;

      const outerSpar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.25, 6), hornMat);
      outerSpar.position.set(side * 2.55, 0.82, -0.18);
      outerSpar.rotation.z = side * -1.28;

      const outerMembrane = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.22, 0.05), wingMembraneMat);
      outerMembrane.position.set(side * 2.75, 0.28, -0.28);
      outerMembrane.rotation.z = side * -0.18;
      outerMembrane.castShadow = true;

      wingPivot.add(armBone, innerMembrane, outerSpar, outerMembrane);
      return wingPivot;
    };

    wingL = buildDragonWing(-1);
    wingR = buildDragonWing(1);

    // Segmented Sweeping Tail with Spade Tip
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 1.55, -1.35);
    const tailSeg1 = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.8, 7), scaleMat);
    tailSeg1.position.set(0, -0.18, -0.82);
    tailSeg1.rotation.x = -Math.PI / 2.2;
    const tailSeg2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.65, 6), scaleMat);
    tailSeg2.position.set(0, -0.12, -2.15);
    tailSeg2.rotation.x = -Math.PI / 1.9;
    const tailSpike = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), hornMat);
    tailSpike.position.set(0, -0.02, -3.0);
    tailSpike.scale.set(0.8, 0.5, 1.6);
    tailPivot.add(tailSeg1, tailSeg2, tailSpike);
    tail = tailPivot;

    const legGeo = new THREE.BoxGeometry(0.58, 1.2, 0.68);
    const legL = new THREE.Mesh(legGeo, scaleMat);
    legL.position.set(-0.78, 0.6, 0.12);
    const clawL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 4), hornMat);
    clawL.position.set(-0.78, 0.14, 0.54);
    clawL.rotation.x = Math.PI / 2.2;
    const legR = legL.clone();
    legR.position.x = 0.78;
    const clawR = clawL.clone();
    clawR.position.x = 0.78;
    leftLeg.add(legL, clawL);
    rightLeg.add(legR, clawR);

    dragonGroup.add(
      torso,
      chestPlate,
      magmaCore,
      neck,
      skull,
      snout,
      jaw,
      throatEmber,
      hornBaseL,
      hornTipL,
      hornBaseR,
      hornTipR,
      eyeL,
      eyeR,
      wingL,
      wingR,
      tailPivot,
      leftLeg,
      rightLeg
    );
    bodyGroup.add(dragonGroup);
  }

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(bossMob ? 2.15 : 0.92, bossMob ? 2.55 : 1.14, 36),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  auraRing.visible = false;
  root.add(auraRing);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    rightArm,
    leftArm,
    auraRing,
    orbitAccessory,
    wingL,
    wingR,
    tail,
  };
}

function buildFantasyCottage(
  x: number,
  z: number,
  rotY: number,
  stoneSet: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture },
  roofTex: THREE.CanvasTexture
): THREE.Group {
  const house = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    bumpMap: stoneSet.bumpMap,
    bumpScale: 0.18,
    roughness: 0.84,
  });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xcbc4b8, roughness: 0.82 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.76 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.54, metalness: 0.08 });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.3,
    metalness: 0.82,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xd97706,
    emissiveIntensity: 0.92,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.38, 5.2), stoneMat);
  base.position.y = 0.69;
  base.castShadow = true;
  base.receiveShadow = true;

  const upper = new THREE.Mesh(new THREE.BoxGeometry(5.85, 2.55, 4.9), plasterMat);
  upper.position.y = 2.58;
  upper.castShadow = true;

  const beamGeo = new THREE.BoxGeometry(0.26, 2.6, 0.26);
  [
    [-2.88, -2.42],
    [2.88, -2.42],
    [-2.88, 2.42],
    [2.88, 2.42],
  ].forEach(([bx, bz]) => {
    const beam = new THREE.Mesh(beamGeo, timberMat);
    beam.position.set(bx, 2.58, bz);
    house.add(beam);
  });

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.95, 2.95, 4), roofMat);
  roof.position.y = 5.25;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;

  const roofFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), goldTrimMat);
  roofFinial.position.y = 6.85;

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.45, 0.84), stoneMat);
  chimney.position.set(1.65, 5.05, -1.05);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.95, 0.18), timberMat);
  door.position.set(0, 0.98, 2.62);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.05), roofMat);
  awning.position.set(0, 2.15, 2.95);
  awning.rotation.x = 0.22;

  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), windowMat);
  lantern.position.set(0.95, 1.92, 2.92);

  const win1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.95, 0.14), windowMat);
  win1.position.set(-1.58, 2.58, 2.46);
  const win2 = win1.clone();
  win2.position.x = 1.58;

  house.add(base, upper, roof, roofFinial, chimney, door, awning, lantern, win1, win2);
  house.position.set(x, groundHeightAt(x, z), z);
  house.rotation.y = rotY;
  return house;
}

function buildSignpost(x: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.15, 6), wood);
  post.position.y = 1.08;
  post.castShadow = true;
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.38, 0.1), wood);
  board.position.set(0.25, 1.88, 0);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 4), wood);
  tip.rotation.z = -Math.PI / 2;
  tip.position.set(1.02, 1.88, 0);
  g.add(post, board, tip);
  g.position.set(x, groundHeightAt(x, z), z);
  g.rotation.y = rotY;
  return g;
}

function buildBossShrine(
  x: number,
  z: number,
  colorHex: string,
  stoneMat: THREE.Material
): { group: THREE.Group; orb: THREE.Mesh; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const y = groundHeightAt(x, z);
  group.position.set(x, y, z);

  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.1, 0.38, 16), stoneMat);
  dais1.position.y = 0.19;
  dais1.receiveShadow = true;
  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.25, 0.42, 12), stoneMat);
  dais2.position.y = 0.58;
  dais2.receiveShadow = true;

  const runeMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.45,
    roughness: 0.14,
    metalness: 0.52,
  });

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const px = Math.cos(a) * 3.7;
    const pz = Math.sin(a) * 3.7;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 3.5, 0.58), stoneMat);
    pillar.position.set(px, 1.85, pz);
    pillar.castShadow = true;
    const capCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), runeMat);
    capCrystal.position.set(px, 3.92, pz);
    group.add(pillar, capCrystal);
  }

  const sigilRing = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 2.8, 36),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    })
  );
  sigilRing.rotation.x = -Math.PI / 2;
  sigilRing.position.y = 0.8;

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.66, 0), runeMat);
  orb.position.y = 2.55;

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.08, 10, 32), runeMat);
  ring.position.y = 2.55;

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 1.2, 22, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 11.0;

  group.add(dais1, dais2, sigilRing, orb, ring, beam);
  return { group, orb, ring };
}

export function buildWorldEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer
): WorldAnimationHandles {
  const overworldGroup = new THREE.Group();
  scene.add(overworldGroup);

  const realmLight = new THREE.PointLight(0xfde68a, 2.2, 48, 1.2);
  realmLight.visible = false;
  scene.add(realmLight);

  // 1. Atmospheric Sky Dome, Solar Corona, Drifting Painted Clouds & Floating Sky-Islands
  const skyDome = createSkyDomeMesh();
  scene.add(skyDome);
  const skyMat = skyDome.material as THREE.ShaderMaterial;

  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(13, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  sunOrb.position.set(260, 162, 190);
  overworldGroup.add(sunOrb);

  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.94,
    metalness: 0.0,
    emissive: 0x1e293b,
    emissiveIntensity: 0.04,
    flatShading: true,
  });
  for (let i = 0; i < 24; i++) {
    const cluster = new THREE.Group();
    const angle = (i / 24) * Math.PI * 2;
    const rad = 88 + (i % 4) * 52;
    cluster.position.set(Math.cos(angle) * rad, 58 + (i % 4) * 9, Math.sin(angle) * rad);
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(4.8 + (p === 1 ? 1.9 : 0), 0),
        cloudMat
      );
      puff.position.set((p - 1) * 4.5, p === 1 ? 1.3 : 0, (p % 2) * 1.1);
      puff.scale.set(1.5, 0.68, 1.08);
      cluster.add(puff);
    }
    cloudGroup.add(cluster);
  }
  overworldGroup.add(cloudGroup);

  // Floating Arcane Sky-Islands
  const floatingIslands: { group: THREE.Group; baseY: number; phase: number }[] = [];
  const skyIslandSpecs = [
    { x: 58, y: 34, z: -64, sc: 1.2 },
    { x: -95, y: 42, z: -88, sc: 1.55 },
    { x: 135, y: 44, z: 72, sc: 1.35 },
    { x: -130, y: 38, z: 95, sc: 1.25 },
    { x: 15, y: 46, z: -158, sc: 1.5 },
    { x: -24, y: 40, z: 145, sc: 1.3 },
  ];
  const islandRockMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.82,
    flatShading: true,
  });
  const islandTurfMat = new THREE.MeshStandardMaterial({
    color: 0x4ca358,
    roughness: 0.78,
    flatShading: true,
  });
  const islandCrystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.85,
    roughness: 0.16,
    flatShading: true,
  });
  skyIslandSpecs.forEach((sp, idx) => {
    const grp = new THREE.Group();
    grp.position.set(sp.x, sp.y, sp.z);
    grp.scale.setScalar(sp.sc);
    const belly = new THREE.Mesh(new THREE.ConeGeometry(5.8, 7.6, 7), islandRockMat);
    belly.rotation.x = Math.PI;
    belly.position.y = -3.8;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 5.4, 1.2, 7), islandTurfMat);
    cap.position.y = 0.4;
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), islandCrystalMat);
    spire.position.set(0, -8.2, 0);
    spire.scale.set(0.7, 1.8, 0.7);
    const miniTreeTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.3, 1.8, 5),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    miniTreeTrunk.position.set(-1.5, 1.7, 0.8);
    const miniTreeTop = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.0, 6), islandTurfMat);
    miniTreeTop.position.set(-1.5, 3.4, 0.8);
    const runeShard = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.5, 5), islandCrystalMat);
    runeShard.position.set(1.8, 2.0, -0.6);
    grp.add(belly, cap, spire, miniTreeTrunk, miniTreeTop, runeShard);
    overworldGroup.add(grp);
    floatingIslands.push({ group: grp, baseY: sp.y, phase: idx * 1.1 });
  });

  // 2. Sliding High-Detail 560x560m Terrain (UV-aligned 112m grid for zero-hitch 10000x10000 exploration)
  const size = 560;
  const segs = 64;
  const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const lakeSpecs = [
    { x: 48, z: -64, r: 14.5 },
    { x: -84, z: 54, r: 15.0 },
    { x: 94, z: 98, r: 12.5 },
    { x: -58, z: 162, r: 13.5 },
    { x: 420, z: 150, r: 18.0 },
    { x: -1300, z: 1200, r: 24.0 },
  ];
  const magmaSpecs = [
    { x: 1650, z: 90, r: 16.0 },
    { x: 3620, z: -600, r: 22.0 },
  ];

  const pos = terrainGeo.attributes.position;
  const baseXZ = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    baseXZ[i * 2] = pos.getX(i);
    baseXZ[i * 2 + 1] = pos.getZ(i);
  }
  const colors = new Float32Array(pos.count * 3);
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const cGrass = new THREE.Color(0x4ba248);
  const cMeadow = new THREE.Color(0x88cf42);
  const cEmerald = new THREE.Color(0x168053);
  const cCanyon = new THREE.Color(0x7c7469);
  const cCanyonBed = new THREE.Color(0x3f6a8a);
  const cDarkForest = new THREE.Color(0x235244);
  const cMire = new THREE.Color(0x1f4d4b);
  const cRuins = new THREE.Color(0x52657d);
  const cFrost = new THREE.Color(0xb8d4e8);
  const cEmber = new THREE.Color(0x833c2a);
  const cDesert = new THREE.Color(0xc99c52);
  const cBasalt = new THREE.Color(0x2e2028);
  const cStarlight = new THREE.Color(0x4a2f6e);
  const cChaos = new THREE.Color(0x33163b);
  const cCliff = new THREE.Color(0x525c6a);
  const cMountain = new THREE.Color(0x4b5c72);
  const cSnow = new THREE.Color(0xc2d2e4);
  const tmpColor = new THREE.Color();
  const secondaryColor = new THREE.Color();

  const smoothstep01 = (edge0: number, edge1: number, val: number) => {
    const t = Math.max(0, Math.min(1, (val - edge0) / Math.max(0.0001, edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  const terrainSet = createTerrainDetailTextureSet(renderer);
  terrainSet.map.repeat.set(40, 40);
  terrainSet.bumpMap.repeat.set(40, 40);
  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: terrainSet.map,
      bumpMap: terrainSet.bumpMap,
      bumpScale: 0.36,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.04,
      flatShading: false,
    })
  );
  terrainMesh.receiveShadow = true;
  overworldGroup.add(terrainMesh);

  function rebuildTerrainPatch(centerX: number, centerZ: number) {
    terrainMesh.position.set(centerX, 0, centerZ);
    const norm = terrainGeo.attributes.normal as THREE.BufferAttribute;
    const colorAttr = terrainGeo.attributes.color as THREE.BufferAttribute;
    const eps = 2.0;

    for (let i = 0; i < pos.count; i++) {
      const wx = centerX + baseXZ[i * 2];
      const wz = centerZ + baseXZ[i * 2 + 1];
      const wy = groundHeightAt(wx, wz);
      pos.setY(i, wy);

      const hL = groundHeightAt(wx - eps, wz);
      const hR = groundHeightAt(wx + eps, wz);
      const hD = groundHeightAt(wx, wz - eps);
      const hU = groundHeightAt(wx, wz + eps);
      const nx = hL - hR;
      const ny = 2 * eps;
      const nz = hD - hU;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const slopeY = ny * invLen;
      norm.setXYZ(i, nx * invLen, slopeY, nz * invLen);

      const dist = Math.hypot(wx, wz);
      const wave = 0.5 + 0.5 * Math.sin(wx * 0.025 + wz * 0.025);
      tmpColor.copy(cGrass).lerp(cMeadow, wave);

      // Biome Blending across 10000x10000 World
      const zName = zoneNameAt(wx, wz, null, false);
      if (zName === 'Smaragd Berek') {
        tmpColor.lerp(cEmerald, 0.72);
      } else if (zName === 'Kristály-kanyon') {
        secondaryColor.copy(cCanyon).lerp(cCanyonBed, 0.5 + 0.5 * Math.sin(wz * 0.03));
        tmpColor.lerp(secondaryColor, 0.88);
      } else if (zName === 'Árnyék-liget') {
        tmpColor.lerp(cDarkForest, 0.88);
      } else if (zName === 'Északi Rúnaromok') {
        tmpColor.lerp(cRuins, 0.88);
      } else if (zName === 'Ködös Lápvidék') {
        tmpColor.lerp(cMire, 0.88);
      } else if (zName === 'Örök Tél Felföldje') {
        tmpColor.lerp(cFrost, 0.92);
      } else if (zName === 'Keleti Tűzmező') {
        secondaryColor.copy(cEmber).lerp(cBasalt, 0.5 + 0.4 * Math.sin(wx * 0.04));
        tmpColor.lerp(secondaryColor, 0.92);
      } else if (zName === 'Napfény-sivatag') {
        tmpColor.lerp(cDesert, 0.92);
      } else if (zName === 'Sárkánybérc' || zName === 'Obszidián Kráter') {
        secondaryColor.copy(cBasalt).lerp(cEmber, 0.35 + 0.3 * Math.cos(wz * 0.03));
        tmpColor.lerp(secondaryColor, 0.94);
      } else if (zName === 'Csillagfény-fennsík') {
        tmpColor.lerp(cStarlight, 0.9);
      } else if (zName === 'Káosz-hasadék (Végső Orom)') {
        tmpColor.lerp(cChaos, 0.94);
      }

      const cliffFactor = smoothstep01(0.92, 0.7, slopeY);
      tmpColor.lerp(cCliff, cliffFactor * 0.68);

      if (dist > 4950) {
        const mFactor = smoothstep01(4950, 5020, dist);
        secondaryColor.copy(cMountain).lerp(cSnow, smoothstep01(14, 48, wy));
        tmpColor.lerp(secondaryColor, mFactor);
      }

      colorAttr.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
    }
    pos.needsUpdate = true;
    norm.needsUpdate = true;
    colorAttr.needsUpdate = true;
  }

  rebuildTerrainPatch(0, 0);

  // 3. Coupled-Bump Cobblestone Plaza, Lantern Avenues & Sanctuary Landmarks
  const plazaSet = createCobblestoneTextureSet(renderer);
  const stoneSet = createStoneWallTextureSet(renderer);
  const roofTex = createRoofShingleTexture(renderer);

  const plazaDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(18.0, 18.8, 0.3, 56),
    new THREE.MeshStandardMaterial({
      map: plazaSet.map,
      bumpMap: plazaSet.bumpMap,
      bumpScale: 0.22,
      roughness: 0.72,
      metalness: 0.08,
    })
  );
  plazaDisc.position.y = -0.05;
  plazaDisc.receiveShadow = true;
  overworldGroup.add(plazaDisc);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    bumpMap: stoneSet.bumpMap,
    bumpScale: 0.16,
    roughness: 0.78,
  });

  const plazaRim = new THREE.Mesh(new THREE.TorusGeometry(18.1, 0.4, 10, 64), stoneMat);
  plazaRim.rotation.x = Math.PI / 2;
  plazaRim.position.y = 0.09;
  overworldGroup.add(plazaRim);

  // Glowing golden plaza inlay ring
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.38,
    roughness: 0.24,
    metalness: 0.86,
  });
  const innerPlazaGold = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.09, 6, 48), goldTrimMat);
  innerPlazaGold.rotation.x = Math.PI / 2;
  innerPlazaGold.position.y = 0.11;
  overworldGroup.add(innerPlazaGold);

  const lanternPostMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.46,
    metalness: 0.58,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xd97706,
    emissiveIntensity: 0.92,
    roughness: 0.2,
  });

  const roadDirs = [
    { dx: 1, dz: -0.26, maxDist: 108 },
    { dx: 0.22, dz: 1, maxDist: 150 },
    { dx: -1, dz: 0.38, maxDist: 140 },
    { dx: 0, dz: -1, maxDist: 148 },
  ];
  roadDirs.forEach((dir) => {
    const len = Math.hypot(dir.dx, dir.dz);
    const ux = dir.dx / len;
    const uz = dir.dz / len;
    const px = -uz;
    const pz = ux;
    let stepIdx = 0;
    for (let s = 19.5; s <= dir.maxDist; s += 3.0) {
      const rx = ux * s;
      const rz = uz * s;
      const ry = groundHeightAt(rx, rz);
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.32, 0.16, 8), stoneMat);
      stone.position.set(rx, ry + 0.04, rz);
      stone.receiveShadow = true;
      overworldGroup.add(stone);

      if (stepIdx % 6 === 2 && s < dir.maxDist - 8) {
        const side = (stepIdx / 6) % 2 === 0 ? 1 : -1;
        const lx = rx + px * 2.4 * side;
        const lz = rz + pz * 2.4 * side;
        const ly = groundHeightAt(lx, lz);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.38, 6), lanternPostMat);
        post.position.set(lx, ly + 1.19, lz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.28, 6), lanternPostMat);
        cap.position.set(lx, ly + 2.55, lz);
        const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), lanternGlowMat);
        bulb.position.set(lx, ly + 2.32, lz);
        overworldGroup.add(post, cap, bulb);
      }
      stepIdx++;
    }
  });

  // Central Aether Fountain at (0, 0, 2)
  const fountain = new THREE.Group();
  fountain.position.set(0, 0, 2);
  const fRim = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.34, 10, 32), stoneMat);
  fRim.rotation.x = Math.PI / 2;
  fRim.position.y = 0.34;
  const fWater = new THREE.Mesh(
    new THREE.CircleGeometry(2.26, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.06,
      metalness: 0.15,
      clearcoat: 1.0,
    })
  );
  fWater.rotation.x = -Math.PI / 2;
  fWater.position.y = 0.45;
  const fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.66, 1.9, 10), stoneMat);
  fPillar.position.y = 0.96;
  const fountainJet = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.46, 0),
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.88,
      roughness: 0.14,
    })
  );
  fountainJet.position.y = 2.42;
  const fountainRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.04, 8, 28), goldTrimMat);
  fountainRing.position.y = 2.42;
  fountain.add(fRim, fWater, fPillar, fountainJet, fountainRing);
  overworldGroup.add(fountain);

  // 4. Ancient Waystone Portal at (0, 0, -10.5) with Swirling Shader Vortex
  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 0, -10.5);
  const portalBase = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.0, 0.5, 16), stoneMat);
  portalBase.position.y = 0.25;
  portalBase.receiveShadow = true;
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.1, 0.95), stoneMat);
  pillarL.position.set(-2.3, 2.55, 0);
  pillarL.castShadow = true;
  const pillarR = pillarL.clone();
  pillarR.position.x = 2.3;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(5.85, 0.95, 1.1), stoneMat);
  archTop.position.set(0, 5.2, 0);
  archTop.castShadow = true;

  const runeMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.9,
    roughness: 0.18,
    metalness: 0.55,
  });
  const portalOuterRing = new THREE.Mesh(new THREE.TorusGeometry(1.74, 0.095, 10, 42), runeMat);
  portalOuterRing.position.set(0, 2.75, 0);
  const portalInnerRing = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.075, 10, 36), goldTrimMat);
  portalInnerRing.position.set(0, 2.75, 0);
  const portalCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), runeMat);
  portalCrystal.position.set(0, 2.75, 0);

  const portalVortexMat = createPortalVortexMaterial();
  const portalVortex = new THREE.Mesh(new THREE.CircleGeometry(1.62, 32), portalVortexMat);
  portalVortex.position.set(0, 2.75, 0);

  const portalBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.35, 13, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  portalBeam.position.set(0, 6.5, 0);

  portalGroup.add(
    portalBase,
    pillarL,
    pillarR,
    archTop,
    portalVortex,
    portalOuterRing,
    portalInnerRing,
    portalCrystal,
    portalBeam
  );
  overworldGroup.add(portalGroup);

  // Waystone Obelisk Landmarks at Outer Regions
  WAYSTONE_DESTINATIONS.forEach((wp) => {
    const wy = groundHeightAt(wp.x, wp.z);
    const ob = new THREE.Group();
    ob.position.set(wp.x, wy, wp.z);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.35, 8), stoneMat);
    plinth.position.y = 0.17;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.2, 6), stoneMat);
    stone.position.y = 1.35;
    stone.castShadow = true;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), runeMat);
    gem.position.y = 2.85;
    ob.add(plinth, stone, gem);
    overworldGroup.add(ob);
  });

  // 4 Plaza Brazier Pillars
  const brazierFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xfb923c,
    emissive: 0xea580c,
    emissiveIntensity: 0.98,
  });
  [
    [-12, -8],
    [12, -8],
    [-13, 4],
    [13, 4],
  ].forEach(([bx, bz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 2.25, 8), stoneMat);
    col.position.set(bx, 1.12, bz);
    col.castShadow = true;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.32, 0.32, 8), goldTrimMat);
    bowl.position.set(bx, 2.24, bz);
    const flm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), flameMat);
    flm.position.set(bx, 2.55, bz);
    brazierFlames.push(flm);
    overworldGroup.add(col, bowl, flm);
  });

  // Blacksmith Forge (-10, 0, -3)
  const forgeGroup = new THREE.Group();
  forgeGroup.position.set(-10, 0, -3);
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.75, 2.15), stoneMat);
  hearth.position.y = 0.87;
  hearth.castShadow = true;
  const forgeFlame = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), flameMat);
  forgeFlame.position.set(0, 1.82, 0);
  const anvil = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.74, 0.58),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.9 })
  );
  anvil.position.set(2.1, 0.37, 0.8);
  anvil.castShadow = true;
  forgeGroup.add(hearth, forgeFlame, anvil);
  overworldGroup.add(forgeGroup);

  // Town Buildings & Signposts
  overworldGroup.add(buildFantasyCottage(-12.5, 10.2, Math.PI * 0.78, stoneSet, roofTex));
  overworldGroup.add(buildFantasyCottage(12.5, 9.8, -Math.PI * 0.78, stoneSet, roofTex));
  overworldGroup.add(buildSignpost(16.5, -2.5, -0.2));
  overworldGroup.add(buildSignpost(4.5, 16.2, -Math.PI / 2.2));
  overworldGroup.add(buildSignpost(-16.2, -1.5, Math.PI));

  // Town NPCs (Aldric & Torin)
  const elderNpc = buildHeroRig('mage', 4);
  elderNpc.root.position.set(9.5, 0, -3);
  elderNpc.root.rotation.y = -0.6;
  const elderBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.4 })
  );
  elderBeacon.position.y = 3.08;
  elderNpc.root.add(elderBeacon);
  overworldGroup.add(elderNpc.root);

  const smithNpc = buildHeroRig('knight', 3);
  smithNpc.root.position.set(-7.2, 0, -1.8);
  smithNpc.root.rotation.y = 0.75;
  const smithBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4 })
  );
  smithBeacon.position.y = 2.98;
  smithNpc.root.add(smithBeacon);
  overworldGroup.add(smithNpc.root);

  // 5. Boss Summoning Shrines
  const shrineOrbs: { shrineId: string; orb: THREE.Mesh; ring: THREE.Mesh }[] = [];
  for (const shrine of BOSS_SHRINES) {
    const built = buildBossShrine(shrine.x, shrine.z, shrine.colorHex, stoneMat);
    overworldGroup.add(built.group);
    shrineOrbs.push({ shrineId: shrine.id, orb: built.orb, ring: built.ring });
  }

  // 6. Animated Reflective PBR Water Lakes & Molten Magma Pools
  const waterNormalTex = createWaterNormalTexture(renderer);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    emissive: 0x075985,
    emissiveIntensity: 0.14,
    roughness: 0.09,
    metalness: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    envMapIntensity: 0.85,
    transparent: true,
    opacity: 0.88,
  });
  const shoreFoamMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
  });
  const waterMeshes: THREE.Mesh[] = [];
  for (const l of lakeSpecs) {
    const wy = groundHeightAt(l.x, l.z) - 0.15;
    const pond = new THREE.Mesh(new THREE.CircleGeometry(l.r, 48), waterMat);
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(l.x, wy, l.z);
    pond.receiveShadow = true;
    overworldGroup.add(pond);
    waterMeshes.push(pond);

    const foam = new THREE.Mesh(new THREE.RingGeometry(l.r - 0.55, l.r + 0.15, 48), shoreFoamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(l.x, wy + 0.03, l.z);
    overworldGroup.add(foam);
  }

  const magmaTex = createMagmaTexture(renderer);
  const magmaMat = new THREE.MeshStandardMaterial({
    map: magmaTex,
    color: 0xea580c,
    emissive: 0xc2410c,
    emissiveMap: magmaTex,
    emissiveIntensity: 0.95,
    roughness: 0.36,
    metalness: 0.2,
  });
  for (const m of magmaSpecs) {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(m.r, 32), magmaMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(m.x, groundHeightAt(m.x, m.z) - 0.12, m.z);
    overworldGroup.add(pool);
  }

  // 7. Ancient Ruin Pillars & Archways + Volcanic Obsidian Spires
  for (let i = 0; i < 20; i++) {
    const rx = -76 + ((i * 29) % 152);
    const rz = -108 - ((i * 19) % 98);
    const ry = groundHeightAt(rx, rz);
    const h = 4.6 + (i % 4) * 1.4;
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.22, h, 1.22), stoneMat);
    col.position.set(rx, ry + h * 0.48, rz);
    col.rotation.y = (i * 0.55) % Math.PI;
    col.receiveShadow = true;
    overworldGroup.add(col);
  }

  [
    { x: 0, z: -124, rot: 0 },
    { x: -16, z: -168, rot: 0.35 },
    { x: 18, z: -186, rot: -0.28 },
  ].forEach((arch) => {
    const ay = groundHeightAt(arch.x, arch.z);
    const grp = new THREE.Group();
    grp.position.set(arch.x, ay, arch.z);
    grp.rotation.y = arch.rot;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(1.42, 7.3, 1.42), stoneMat);
    legL.position.set(-3.45, 3.65, 0);
    const legR = legL.clone();
    legR.position.x = 3.45;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.9, 1.38, 1.78), stoneMat);
    lintel.position.set(0, 7.55, 0);
    const runeTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), runeMat);
    runeTop.position.set(0, 8.95, 0);
    grp.add(legL, legR, lintel, runeTop);
    overworldGroup.add(grp);
  });

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b2e,
    roughness: 0.3,
    metalness: 0.62,
    flatShading: true,
  });
  for (let i = 0; i < 16; i++) {
    const ox = 136 + ((i * 23) % 86);
    const oz = -86 + ((i * 37) % 168);
    const oy = groundHeightAt(ox, oz);
    const h = 4.9 + (i % 4) * 2.2;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.12 + (i % 3) * 0.4, h, 5), obsidianMat);
    spire.position.set(ox, oy + h * 0.45, oz);
    spire.rotation.set((i % 2 === 0 ? 1 : -1) * 0.14, i * 0.7, 0.1);
    overworldGroup.add(spire);
  }

  // 8. Wind-Swaying Instanced Forest (420 Multi-Tier Pines + 120 Broadleaf Oaks) + Grass & Flora
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();

  const nearClearZone = (tx: number, tz: number) => {
    for (const l of lakeSpecs) {
      if (Math.hypot(tx - l.x, tz - l.z) < l.r + 4.8) return true;
    }
    for (const m of magmaSpecs) {
      if (Math.hypot(tx - m.x, tz - m.z) < m.r + 4.8) return true;
    }
    for (const s of BOSS_SHRINES) {
      if (Math.hypot(tx - s.x, tz - s.z) < 12.2) return true;
    }
    for (const wp of WAYSTONE_DESTINATIONS) {
      if (Math.hypot(tx - wp.x, tz - wp.z) < 6.0) return true;
    }
    return false;
  };

  const windUniform = { value: 0 };
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.74,
    flatShading: true,
  });
  foliageMat.customProgramCacheKey = () => 'wind-foliage-v1';
  foliageMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        float swayPhase = instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.13;
      #else
        float swayPhase = 0.0;
      #endif
      float swayWeight = max(0.0, transformed.y - 1.5);
      transformed.x += sin(uWindTime * 1.45 + swayPhase + transformed.y * 0.35) * swayWeight * 0.032;
      transformed.z += cos(uWindTime * 1.15 + swayPhase * 1.3) * swayWeight * 0.024;
      `
    );
  };

  const barkTex = createBarkTexture(renderer);
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.88 });

  const pineCount = 280;
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 2.3, 6);
  trunkGeo.translate(0, 1.15, 0);
  const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  pineTrunks.castShadow = true;

  const tier1Geo = new THREE.ConeGeometry(1.74, 2.6, 6);
  tier1Geo.translate(0, 2.75, 0);
  const tier2Geo = new THREE.ConeGeometry(1.28, 2.25, 6);
  tier2Geo.translate(0, 4.12, 0);
  const pineLower = new THREE.InstancedMesh(tier1Geo, foliageMat, pineCount);
  const pineUpper = new THREE.InstancedMesh(tier2Geo, foliageMat, pineCount);
  pineLower.castShadow = true;

  let placedPines = 0;
  while (placedPines < pineCount) {
    const angle = rand() * Math.PI * 2;
    const dist = 24 + rand() * 210;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    if (nearClearZone(tx, tz)) continue;

    const ty = groundHeightAt(tx, tz);
    const scale = 0.85 + rand() * 0.62;
    dummy.position.set(tx, ty - 0.14, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(placedPines, dummy.matrix);
    pineLower.setMatrixAt(placedPines, dummy.matrix);
    pineUpper.setMatrixAt(placedPines, dummy.matrix);

    if (tx > 122) {
      tintColor.setHSL(0.06 + rand() * 0.05, 0.62, 0.28 + rand() * 0.1);
    } else if (tx < -42) {
      tintColor.setHSL(0.45 + rand() * 0.05, 0.52, 0.22 + rand() * 0.1);
    } else if (tz < -102) {
      tintColor.setHSL(0.52 + rand() * 0.04, 0.34, 0.34 + rand() * 0.1);
    } else {
      tintColor.setHSL(0.31 + rand() * 0.07, 0.62, 0.31 + rand() * 0.12);
    }
    pineLower.setColorAt(placedPines, tintColor);
    tintColor.offsetHSL(0, 0, 0.06);
    pineUpper.setColorAt(placedPines, tintColor);
    placedPines++;
  }
  [pineTrunks, pineLower, pineUpper].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    overworldGroup.add(m);
  });

  // Broadleaf Stylized Oaks (85 instances)
  const oakCount = 85;
  const oakTrunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.2, 6);
  oakTrunkGeo.translate(0, 1.1, 0);
  const oakCrownGeo = new THREE.DodecahedronGeometry(1.72, 0);
  oakCrownGeo.translate(0, 3.15, 0);
  const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, oakCount);
  const oakCrowns = new THREE.InstancedMesh(oakCrownGeo, foliageMat, oakCount);
  oakTrunks.castShadow = true;

  let placedOaks = 0;
  while (placedOaks < oakCount) {
    const angle = rand() * Math.PI * 2;
    const dist = 25 + rand() * 195;
    const ox = Math.cos(angle) * dist;
    const oz = Math.sin(angle) * dist;
    if (nearClearZone(ox, oz) || ox > 130) continue;

    const oy = groundHeightAt(ox, oz);
    const sc = 0.85 + rand() * 0.55;
    dummy.position.set(ox, oy - 0.12, oz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc * (0.9 + rand() * 0.22), sc);
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(placedOaks, dummy.matrix);
    oakCrowns.setMatrixAt(placedOaks, dummy.matrix);

    if (ox < -45) {
      tintColor.setHSL(0.72 + rand() * 0.06, 0.44, 0.34 + rand() * 0.1);
    } else {
      tintColor.setHSL(0.24 + rand() * 0.08, 0.64, 0.36 + rand() * 0.12);
    }
    oakCrowns.setColorAt(placedOaks, tintColor);
    placedOaks++;
  }
  [oakTrunks, oakCrowns].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    overworldGroup.add(m);
  });

  // Glowing Crystal Clusters in Kristály-kanyon & Északi Rúnaromok
  const crystalCount = 84;
  const crystalGeo = new THREE.ConeGeometry(0.62, 3.3, 5);
  crystalGeo.translate(0, 1.65, 0);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0891b2,
    emissiveIntensity: 0.78,
    roughness: 0.16,
    metalness: 0.5,
    flatShading: true,
  });
  const crystals = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalCount);
  for (let i = 0; i < crystalCount; i++) {
    const inNorth = i >= 56;
    const cx = inNorth ? -80 + rand() * 160 : -36 + rand() * 160;
    const cz = inNorth ? -104 - rand() * 96 : 38 + rand() * 162;
    const cy = groundHeightAt(cx, cz);
    const sc = 0.8 + rand() * 1.2;
    dummy.position.set(cx, cy - 0.1, cz);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
    dummy.scale.set(sc, sc * (0.9 + rand() * 0.62), sc);
    dummy.updateMatrix();
    crystals.setMatrixAt(i, dummy.matrix);
  }
  crystals.instanceMatrix.needsUpdate = true;
  crystals.computeBoundingSphere();
  overworldGroup.add(crystals);

  // Lush Meadow Grass Tufts (300 instances)
  const grassCount = 300;
  const grassBladeGeo = new THREE.ConeGeometry(0.18, 0.85, 3);
  grassBladeGeo.translate(0, 0.42, 0);
  const grassTufts = new THREE.InstancedMesh(grassBladeGeo, foliageMat, grassCount);
  for (let i = 0; i < grassCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 21 + rand() * 185;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    if (nearClearZone(gx, gz) || gx > 125) {
      dummy.position.set(0, -100, 0);
      dummy.scale.setScalar(0.01);
      dummy.updateMatrix();
      grassTufts.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const gy = groundHeightAt(gx, gz);
    const sc = 0.8 + rand() * 0.85;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassTufts.setMatrixAt(i, dummy.matrix);
    tintColor.setHSL(0.28 + rand() * 0.08, 0.64, 0.36 + rand() * 0.14);
    grassTufts.setColorAt(i, tintColor);
  }
  grassTufts.instanceMatrix.needsUpdate = true;
  if (grassTufts.instanceColor) grassTufts.instanceColor.needsUpdate = true;
  grassTufts.computeBoundingSphere();
  overworldGroup.add(grassTufts);

  // Wildflower & Glowing Spore Tufts
  const floraCount = 160;
  const floraGeo = new THREE.DodecahedronGeometry(0.28, 0);
  floraGeo.translate(0, 0.22, 0);
  const floraMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x3b3b3b,
    emissiveIntensity: 0.6,
    roughness: 0.52,
    flatShading: true,
  });
  const flora = new THREE.InstancedMesh(floraGeo, floraMat, floraCount);
  for (let i = 0; i < floraCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 21 + rand() * 185;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    if (nearClearZone(fx, fz)) {
      dummy.position.set(0, -100, 0);
      dummy.scale.setScalar(0.01);
      dummy.updateMatrix();
      flora.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const fy = groundHeightAt(fx, fz);
    const sc = 0.75 + rand() * 0.85;
    dummy.position.set(fx, fy, fz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc * 0.7, sc);
    dummy.updateMatrix();
    flora.setMatrixAt(i, dummy.matrix);
    if (fx < -42) tintColor.setHex(0xc084fc);
    else if (fx > 122) tintColor.setHex(0xfb7185);
    else tintColor.setHex(i % 2 === 0 ? 0xfde047 : 0xf9a8d4);
    flora.setColorAt(i, tintColor);
  }
  flora.instanceMatrix.needsUpdate = true;
  if (flora.instanceColor) flora.instanceColor.needsUpdate = true;
  flora.computeBoundingSphere();
  overworldGroup.add(flora);

  // Instanced Weathered Boulders across the giant valley
  const rockCount = 110;
  const rockGeo = new THREE.DodecahedronGeometry(1.05, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    flatShading: true,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.receiveShadow = true;
  for (let i = 0; i < rockCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 24 + rand() * 210;
    const rx = Math.cos(angle) * dist;
    const rz = Math.sin(angle) * dist;
    if (nearClearZone(rx, rz)) {
      dummy.position.set(0, -100, 0);
      dummy.scale.setScalar(0.01);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const ry = groundHeightAt(rx, rz);
    const sx = 0.8 + rand() * 1.75;
    const sy = 0.55 + rand() * 1.15;
    dummy.position.set(rx, ry + sy * 0.25, rz);
    dummy.rotation.set(rand() * 2, rand() * 3, rand() * 2);
    dummy.scale.set(sx, sy, sx * 0.9);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    const shade = 0.42 + rand() * 0.24;
    tintColor.setRGB(shade, shade + 0.02, shade + 0.05);
    rocks.setColorAt(i, tintColor);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  overworldGroup.add(rocks);

  // Dual-Layer Floating Golden Fireflies + Arcane Sky Motes
  const glowTex = createGlowSpriteTexture();
  const fireflyCount = 200;
  const ffPositions = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 4 + rand() * 222;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    ffPositions[i * 3] = fx;
    ffPositions[i * 3 + 1] = groundHeightAt(fx, fz) + 0.9 + rand() * 4.8;
    ffPositions[i * 3 + 2] = fz;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPositions, 3));
  const fireflies = new THREE.Points(
    ffGeo,
    new THREE.PointsMaterial({
      size: 0.62,
      map: glowTex,
      color: 0xfde68a,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  overworldGroup.add(fireflies);

  const dustCount = 130;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 8 + rand() * 220;
    const dx = Math.cos(a) * r;
    const dz = Math.sin(a) * r;
    dustPositions[i * 3] = dx;
    dustPositions[i * 3 + 1] = groundHeightAt(dx, dz) + 2.5 + rand() * 9.5;
    dustPositions[i * 3 + 2] = dz;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const aetherDust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      size: 0.72,
      map: glowTex,
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  overworldGroup.add(aetherDust);

  // Camera-local Biome Weather Layer (snow / embers / arcane motes / pollen)
  const weatherCount = 150;
  const weatherPos = new Float32Array(weatherCount * 3);
  for (let i = 0; i < weatherCount; i++) {
    weatherPos[i * 3] = (rand() - 0.5) * 56;
    weatherPos[i * 3 + 1] = rand() * 18;
    weatherPos[i * 3 + 2] = (rand() - 0.5) * 56;
  }
  const weatherGeo = new THREE.BufferGeometry();
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherPos, 3));
  const weatherMat = new THREE.PointsMaterial({
    size: 0.54,
    map: glowTex,
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
  weatherPoints.frustumCulled = false;
  overworldGroup.add(weatherPoints);

  // 9. Town Dungeon Gate Landmark (6.8, 0, -9.2) & Town Housing Gate (-8.5, 0, -8.5)
  const dGateGroup = new THREE.Group();
  dGateGroup.position.set(6.8, 0, -9.2);
  dGateGroup.rotation.y = -0.32;
  const dgPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 0.38, 12), stoneMat);
  dgPlinth.position.y = 0.19;
  const dgPillarL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.6, 0.6), obsidianMat);
  dgPillarL.position.set(-1.15, 1.9, 0);
  const dgPillarR = dgPillarL.clone();
  dgPillarR.position.x = 1.15;
  const dgArch = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.6, 0.7), obsidianMat);
  dgArch.position.set(0, 3.85, 0);
  const dgGlowMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0x9333ea,
    emissiveIntensity: 0.9,
  });
  const dgCore = new THREE.Mesh(new THREE.CircleGeometry(1.0, 24), dgGlowMat);
  dgCore.position.set(0, 2.0, 0);
  dGateGroup.add(dgPlinth, dgPillarL, dgPillarR, dgArch, dgCore);
  overworldGroup.add(dGateGroup);

  const hGateGroup = new THREE.Group();
  hGateGroup.position.set(-8.5, 0, -8.5);
  hGateGroup.rotation.y = 0.55;
  const hgPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 0.35, 12), stoneMat);
  hgPlinth.position.y = 0.17;
  const hgPillarL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.4, 0.55), stoneMat);
  hgPillarL.position.set(-1.1, 1.8, 0);
  const hgPillarR = hgPillarL.clone();
  hgPillarR.position.x = 1.1;
  const hgArch = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.55, 0.65), goldTrimMat);
  hgArch.position.set(0, 3.7, 0);
  const hgCore = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 24),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  hgCore.position.set(0, 1.95, 0);
  hGateGroup.add(hgPlinth, hgPillarL, hgPillarR, hgArch, hgCore);
  overworldGroup.add(hGateGroup);

  // 9B. Gatherable 3D Resource Nodes across the 10000x10000 World
  const resourceNodeMeshes = new Map<string, THREE.Group>();
  for (const rn of RESOURCE_NODE_SPECS) {
    const grp = new THREE.Group();
    const ry = groundHeightAt(rn.x, rn.z);
    grp.position.set(rn.x, ry, rn.z);
    const nMat = new THREE.MeshStandardMaterial({
      color: rn.colorHex,
      emissive: rn.colorHex,
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.45,
      flatShading: true,
    });
    const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), stoneMat);
    base.position.y = 0.35;
    const spike1 = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.45, 5), nMat);
    spike1.position.set(0, 0.95, 0);
    const spike2 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 5), nMat);
    spike2.position.set(0.38, 0.7, 0.2);
    spike2.rotation.z = -0.35;
    const spike3 = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.95, 5), nMat);
    spike3.position.set(-0.32, 0.65, -0.2);
    spike3.rotation.z = 0.38;
    grp.add(base, spike1, spike2, spike3);
    overworldGroup.add(grp);
    resourceNodeMeshes.set(rn.id, grp);
  }

  // 10. Distant Instanced 3D Dungeon Arenas (x = 8000, z = -1800 .. +1800) - hidden until entered
  const dungeonGroups = new Map<string, THREE.Group>();
  for (const dng of DUNGEONS) {
    const arenaGroup = new THREE.Group();
    arenaGroup.position.set(dng.x, 0, dng.z);
    arenaGroup.visible = false;

    const floorMat = new THREE.MeshStandardMaterial({
      color: dng.floorHex,
      map: plazaSet.map,
      bumpMap: plazaSet.bumpMap,
      bumpScale: 0.24,
      roughness: 0.78,
      metalness: 0.12,
    });
    const floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(dng.radius + 2.5, dng.radius + 3.2, 0.6, 40),
      floorMat
    );
    floorDisc.position.y = -0.32;
    floorDisc.receiveShadow = true;
    arenaGroup.add(floorDisc);

    const accentMat = new THREE.MeshStandardMaterial({
      color: dng.accentHex,
      emissive: dng.accentHex,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(8.0, 0.14, 8, 40), accentMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.04;
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(dng.radius - 1.2, 0.18, 8, 48),
      accentMat
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.04;
    arenaGroup.add(innerRing, outerRing);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      map: stoneSet.map,
      bumpMap: stoneSet.bumpMap,
      bumpScale: 0.2,
      roughness: 0.84,
    });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const wx = Math.cos(a) * (dng.radius + 1.4);
      const wz = Math.sin(a) * (dng.radius + 1.4);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(10.2, 7.6, 2.2), wallMat);
      wall.position.set(wx, 3.8, wz);
      wall.rotation.y = -a + Math.PI / 2;
      wall.receiveShadow = true;
      arenaGroup.add(wall);

      if (i % 2 === 0) {
        const tx = Math.cos(a) * (dng.radius - 1.6);
        const tz = Math.sin(a) * (dng.radius - 1.6);
        const torchCol = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 2.6, 8), obsidianMat);
        torchCol.position.set(tx, 1.3, tz);
        const torchFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), accentMat);
        torchFlame.position.set(tx, 2.95, tz);
        brazierFlames.push(torchFlame);
        arenaGroup.add(torchCol, torchFlame);
      }
    }

    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + Math.PI / 4;
      const px = Math.cos(ca) * 12.5;
      const pz = Math.sin(ca) * 12.5;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.8, 1.4), obsidianMat);
      pillar.position.set(px, 2.9, pz);
      pillar.castShadow = true;
      const crystalCap = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), accentMat);
      crystalCap.position.set(px, 6.45, pz);
      arenaGroup.add(pillar, crystalCap);
    }

    const exitGroup = new THREE.Group();
    exitGroup.position.set(0, 0, 18);
    const exBase = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.3, 0.35, 14), stoneMat);
    exBase.position.y = 0.17;
    const exRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.12, 8, 32), accentMat);
    exRing.position.y = 2.05;
    const exVortex = new THREE.Mesh(
      new THREE.CircleGeometry(1.32, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
      })
    );
    exVortex.position.y = 2.05;
    exitGroup.add(exBase, exRing, exVortex);
    arenaGroup.add(exitGroup);

    scene.add(arenaGroup);
    dungeonGroups.set(dng.id, arenaGroup);
  }

  // 11. Personal 3D Housing Estate at (12000, 0, 0) - hidden until entered
  const housingVisuals = buildHousingEstate(stoneSet, plazaSet, roofTex);
  housingVisuals.group.visible = false;
  scene.add(housingVisuals.group);

  // Sector-Streaming Foliage & Terrain Update across 10000x10000 World
  let lastChunkX = 0;
  let lastChunkZ = 0;
  function scatterPropsAround(cx: number, cz: number) {
    if (!overworldGroup.visible || cx > 6000) return;
    const stepGrid = 112;
    const snapX = Math.round(cx / stepGrid) * stepGrid;
    const snapZ = Math.round(cz / stepGrid) * stepGrid;
    if (snapX === lastChunkX && snapZ === lastChunkZ) return;
    lastChunkX = snapX;
    lastChunkZ = snapZ;

    rebuildTerrainPatch(snapX, snapZ);
    skyDome.position.set(snapX, 0, snapZ);
    cloudGroup.position.set(snapX, 0, snapZ);

    const hash = (ix: number, iz: number, salt: number) => {
      const h = Math.sin(ix * 127.1 + iz * 311.7 + salt * 74.7) * 43758.5453;
      return h - Math.floor(h);
    };

    // Update Pines around current chunk deterministically
    for (let i = 0; i < pineCount; i++) {
      const cell = i;
      const r1 = hash(snapX, snapZ, cell + 1);
      const r2 = hash(snapX, snapZ, cell + 501);
      const px = snapX + (r1 - 0.5) * 420;
      const pz = snapZ + (r2 - 0.5) * 420;
      if (Math.hypot(px, pz) < 25 || nearClearZone(px, pz)) {
        dummy.position.set(0, -200, 0);
        dummy.scale.setScalar(0.01);
        dummy.updateMatrix();
        pineTrunks.setMatrixAt(i, dummy.matrix);
        pineLower.setMatrixAt(i, dummy.matrix);
        pineUpper.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const py = groundHeightAt(px, pz);
      const sc = 0.85 + hash(Math.round(px), Math.round(pz), 7) * 0.7;
      dummy.position.set(px, py - 0.14, pz);
      dummy.rotation.set(0, r1 * Math.PI * 2, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      pineTrunks.setMatrixAt(i, dummy.matrix);
      pineLower.setMatrixAt(i, dummy.matrix);
      pineUpper.setMatrixAt(i, dummy.matrix);
    }
    pineTrunks.instanceMatrix.needsUpdate = true;
    pineLower.instanceMatrix.needsUpdate = true;
    pineUpper.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < rockCount; i++) {
      const r1 = hash(snapX, snapZ, i + 1200);
      const r2 = hash(snapX, snapZ, i + 1700);
      const rx = snapX + (r1 - 0.5) * 420;
      const rz = snapZ + (r2 - 0.5) * 420;
      if (Math.hypot(rx, rz) < 24 || nearClearZone(rx, rz)) {
        dummy.position.set(0, -200, 0);
        dummy.scale.setScalar(0.01);
        dummy.updateMatrix();
        rocks.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const ry = groundHeightAt(rx, rz);
      const sx = 0.8 + r1 * 1.8;
      const sy = 0.55 + r2 * 1.25;
      dummy.position.set(rx, ry + sy * 0.25, rz);
      dummy.rotation.set(r1 * 2, r2 * 3, r1);
      dummy.scale.set(sx, sy, sx * 0.9);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
  }

  return {
    skyMat,
    skyDome,
    overworldGroup,
    dungeonGroups,
    realmLight,
    portalOuterRing,
    portalInnerRing,
    portalCrystal,
    portalBeam,
    portalVortexMat,
    forgeFlame,
    fountainJet,
    fountainRing,
    cloudGroup,
    fireflies,
    aetherDust,
    weatherPoints,
    weatherMat,
    brazierFlames,
    shrineOrbs,
    floatingIslands,
    waterMeshes,
    waterNormalTex,
    magmaMat,
    windUniform,
    housingVisuals,
    resourceNodeMeshes,
    updateWorldChunk: scatterPropsAround,
  };
}
