import * as THREE from 'three';
import {
  HOUSE_FACILITIES,
  HOUSING_ARENA_RADIUS,
  HOUSING_ARENA_X,
  HOUSING_ARENA_Z,
  MOUNT_BY_ID,
  PET_BY_ID,
} from '../shared/worldData';
import type { FacilityId, HousingState } from '../shared/worldData';
import { createContactShadowTexture } from './materials';

export interface MountRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  legs: THREE.Object3D[];
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
  tail?: THREE.Object3D;
  seatY: number;
}

export interface PetRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
  halo?: THREE.Mesh;
}

export interface HousingVisualHandles {
  group: THREE.Group;
  tierMeshes: THREE.Group[];
  facilityGroups: Record<FacilityId, THREE.Group>;
  exitOrb: THREE.Mesh;
}

let shadowMat: THREE.MeshBasicMaterial | null = null;
function makeShadow(radius: number): THREE.Mesh {
  if (!shadowMat) {
    shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), shadowMat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  return m;
}

export function buildMountRig(mountId: string): MountRig {
  const def = MOUNT_BY_ID[mountId] ?? Object.values(MOUNT_BY_ID)[0];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(makeShadow(1.35));

  const bodyMat = new THREE.MeshStandardMaterial({
    color: def.primaryHex,
    roughness: 0.45,
    metalness: def.species === 'dragon' || def.species === 'wyvern' ? 0.35 : 0.12,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.accentHex,
    emissive: def.accentHex,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.65,
  });

  const isWinged = def.species === 'dragon' || def.species === 'wyvern' || def.species === 'griffin';
  const torsoY = isWinged ? 1.25 : 1.08;
  const seatY = isWinged ? 1.38 : 1.22;

  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.42, 1.25, 6, 10),
    bodyMat
  );
  torso.rotation.x = Math.PI / 2;
  torso.position.y = torsoY;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.16, 0.72), accentMat);
  saddle.position.set(0, torsoY + 0.36, -0.05);
  bodyGroup.add(saddle);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.85, 8), bodyMat);
  neck.position.set(0, torsoY + 0.45, 0.78);
  neck.rotation.x = 0.55;
  neck.castShadow = true;
  bodyGroup.add(neck);

  const head = new THREE.Mesh(
    def.species === 'wolf'
      ? new THREE.ConeGeometry(0.28, 0.72, 6)
      : new THREE.BoxGeometry(0.36, 0.34, 0.66),
    bodyMat
  );
  head.position.set(0, torsoY + 0.82, 1.12);
  if (def.species === 'wolf') head.rotation.x = Math.PI / 2;
  head.castShadow = true;
  bodyGroup.add(head);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), accentMat);
  eyeL.position.set(-0.14, torsoY + 0.88, 1.25);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.14;
  bodyGroup.add(eyeL, eyeR);

  if (def.species === 'elk') {
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.75, 5), accentMat);
      horn.position.set(side * 0.22, torsoY + 1.22, 1.0);
      horn.rotation.z = -side * 0.45;
      horn.rotation.x = -0.2;
      bodyGroup.add(horn);
    }
  }

  const legs: THREE.Object3D[] = [];
  const legCoords = [
    [-0.3, 0.55],
    [0.3, 0.55],
    [-0.3, -0.58],
    [0.3, -0.58],
  ];
  for (const [lx, lz] of legCoords) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, torsoY - 0.15, lz);
    const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, torsoY - 0.1, 6), bodyMat);
    legMesh.position.y = -(torsoY - 0.15) * 0.5;
    legMesh.castShadow = true;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 6), accentMat);
    hoof.position.y = -(torsoY - 0.18);
    legPivot.add(legMesh, hoof);
    bodyGroup.add(legPivot);
    legs.push(legPivot);
  }

  const tail = new THREE.Group();
  tail.position.set(0, torsoY + 0.08, -0.92);
  const tailMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, def.species === 'dragon' || def.species === 'wyvern' ? 1.4 : 0.9, 6),
    accentMat
  );
  tailMesh.rotation.x = -Math.PI / 2 - 0.35;
  tailMesh.position.z = -0.45;
  tail.add(tailMesh);
  bodyGroup.add(tail);

  let wingL: THREE.Object3D | undefined;
  let wingR: THREE.Object3D | undefined;
  if (isWinged) {
    const wMat = new THREE.MeshStandardMaterial({
      color: def.wingColorHex || def.accentHex,
      emissive: def.accentHex,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.4,
    });
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, 0.3, 1.9, 0.9, -0.2, 1.4, -0.1, -0.9, 0, 0, -0.4],
        3
      )
    );
    wingGeo.setIndex([0, 1, 2, 0, 2, 3]);
    wingGeo.computeVertexNormals();

    wingL = new THREE.Group();
    wingL.position.set(-0.36, torsoY + 0.25, 0.1);
    const wMeshL = new THREE.Mesh(wingGeo, wMat);
    wMeshL.scale.x = -1;
    wingL.add(wMeshL);

    wingR = new THREE.Group();
    wingR.position.set(0.36, torsoY + 0.25, 0.1);
    const wMeshR = new THREE.Mesh(wingGeo, wMat);
    wingR.add(wMeshR);

    bodyGroup.add(wingL, wingR);
  }

  return { root, bodyGroup, legs, wingL, wingR, tail, seatY };
}

export function buildPetRig(petId: string): PetRig {
  const def = PET_BY_ID[petId] ?? Object.values(PET_BY_ID)[0];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(makeShadow(0.48));

  const mainMat = new THREE.MeshStandardMaterial({
    color: def.primaryHex,
    roughness: 0.4,
    metalness: 0.25,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: def.accentHex,
    emissive: def.accentHex,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  if (def.species === 'wisp') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 1), glowMat);
    core.position.y = 1.25;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 20), glowMat);
    halo.position.y = 1.25;
    bodyGroup.add(core, halo);
    return { root, bodyGroup, halo };
  }

  const body = new THREE.Mesh(
    def.species === 'pup'
      ? new THREE.BoxGeometry(0.55, 0.45, 0.6)
      : new THREE.SphereGeometry(0.32, 10, 8),
    mainMat
  );
  body.position.y = 0.72;
  body.castShadow = true;
  bodyGroup.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mainMat);
  head.position.set(0, 0.98, 0.24);
  bodyGroup.add(head);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), glowMat);
  eyeL.position.set(-0.09, 1.02, 0.45);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.09;
  bodyGroup.add(eyeL, eyeR);

  let wingL: THREE.Object3D | undefined;
  let wingR: THREE.Object3D | undefined;
  if (def.species === 'owl' || def.species === 'drake' || def.species === 'seraph') {
    wingL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.34), glowMat);
    wingL.position.set(-0.42, 0.85, 0);
    wingR = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.34), glowMat);
    wingR.position.set(0.42, 0.85, 0);
    bodyGroup.add(wingL, wingR);
  } else {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 6), glowMat);
    tail.rotation.x = -Math.PI / 2.4;
    tail.position.set(0, 0.75, -0.4);
    bodyGroup.add(tail);
  }

  return { root, bodyGroup, wingL, wingR };
}

export function buildHousingEstate(
  stoneSet: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture },
  plazaSet: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture },
  roofTex: THREE.CanvasTexture
): HousingVisualHandles {
  const group = new THREE.Group();
  group.position.set(HOUSING_ARENA_X, 0, HOUSING_ARENA_Z);

  const courtyardMat = new THREE.MeshStandardMaterial({
    color: 0x3b6e4c,
    roughness: 0.86,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    bumpMap: stoneSet.bumpMap,
    bumpScale: 0.2,
    roughness: 0.78,
  });
  const patioMat = new THREE.MeshStandardMaterial({
    map: plazaSet.map,
    bumpMap: plazaSet.bumpMap,
    bumpScale: 0.2,
    roughness: 0.72,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    metalness: 0.8,
    roughness: 0.22,
  });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.56 });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.0,
  });

  // Base Estate Island Platform
  const ground = new THREE.Mesh(
    new THREE.CylinderGeometry(HOUSING_ARENA_RADIUS + 2, HOUSING_ARENA_RADIUS + 3, 1.2, 48),
    courtyardMat
  );
  ground.position.y = -0.62;
  ground.receiveShadow = true;
  group.add(ground);

  const patio = new THREE.Mesh(
    new THREE.CylinderGeometry(12, 12.5, 0.16, 36),
    patioMat
  );
  patio.position.set(0, 0.04, 0);
  patio.receiveShadow = true;
  group.add(patio);

  // Perimeter Stone Fence + Lanterns
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const fx = Math.cos(a) * (HOUSING_ARENA_RADIUS - 0.6);
    const fz = Math.sin(a) * (HOUSING_ARENA_RADIUS - 0.6);
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 1.1), stoneMat);
    post.position.set(fx, 1.1, fz);
    post.castShadow = true;
    group.add(post);
    if (i % 2 === 0) {
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), warmWindowMat);
      lamp.position.set(fx, 2.55, fz);
      group.add(lamp);
    }
  }

  // Exit Portal back to Sanctuary at (0, 0, +19)
  const exitPlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.3, 0.35, 16), stoneMat);
  exitPlinth.position.set(0, 0.17, 19);
  const exitRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 32), goldMat);
  exitRing.position.set(0, 2.1, 19);
  const exitOrb = new THREE.Mesh(
    new THREE.CircleGeometry(1.36, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  exitOrb.position.set(0, 2.1, 19);
  group.add(exitPlinth, exitRing, exitOrb);

  // Warm Estate Light
  const hLight = new THREE.PointLight(0xfde68a, 2.2, 48, 1.2);
  hLight.position.set(0, 12, 0);
  group.add(hLight);

  // 4 Visual House Tiers placed at (0, 0, -9)
  const tierMeshes: THREE.Group[] = [];
  for (let tier = 1; tier <= 4; tier++) {
    const hg = new THREE.Group();
    hg.position.set(0, 0, -9);

    const w = 6 + tier * 1.4;
    const h = 3.2 + tier * 0.9;
    const d = 5.2 + tier * 1.1;

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), stoneMat);
    base.position.y = 0.6;
    base.castShadow = true;
    hg.add(base);

    const wallMat = new THREE.MeshStandardMaterial({
      color: tier === 4 ? 0xf8fafc : tier === 3 ? 0x334155 : 0xd6d3d1,
      roughness: 0.68,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, h, d - 0.3), wallMat);
    body.position.y = 1.2 + h / 2;
    body.castShadow = true;
    hg.add(body);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(w * 0.78, 2.6 + tier * 0.6, 4),
      tier === 4 ? goldMat : roofMat
    );
    roof.position.y = 1.2 + h + (2.6 + tier * 0.6) * 0.5;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    hg.add(roof);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 0.2), woodMat);
    door.position.set(0, 1.1, d / 2 - 0.05);
    hg.add(door);

    for (const sx of [-w * 0.28, w * 0.28]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.2), warmWindowMat);
      win.position.set(sx, 2.4, d / 2 - 0.05);
      hg.add(win);
    }

    if (tier >= 3) {
      for (const sx of [-w * 0.52, w * 0.52]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, h + 2.8, 8), stoneMat);
        tower.position.set(sx, (h + 2.8) / 2, -0.5);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.2, 8), tier === 4 ? goldMat : roofMat);
        cap.position.set(sx, h + 3.9, -0.5);
        hg.add(tower, cap);
      }
    }

    hg.visible = tier === 1;
    group.add(hg);
    tierMeshes.push(hg);
  }

  // 5 Facility Landmarks around the courtyard
  const facilityGroups = {} as Record<FacilityId, THREE.Group>;
  const facPositions: Record<FacilityId, [number, number]> = {
    smithy: [-12, -2],
    alchemy: [12, -2],
    trophy_hall: [-11, 8],
    aether_well: [11, 8],
    beast_stable: [15, -10],
  };

  for (const fac of HOUSE_FACILITIES) {
    const fg = new THREE.Group();
    const [fx, fz] = facPositions[fac.id];
    fg.position.set(fx, 0, fz);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.32, 10), stoneMat);
    plinth.position.y = 0.16;
    const fMat = new THREE.MeshStandardMaterial({
      color: fac.colorHex,
      emissive: fac.colorHex,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    const totem = new THREE.Mesh(
      fac.id === 'trophy_hall'
        ? new THREE.OctahedronGeometry(0.9, 0)
        : fac.id === 'beast_stable'
        ? new THREE.BoxGeometry(2.2, 1.6, 2.0)
        : new THREE.CylinderGeometry(0.6, 0.85, 1.5, 8),
      fMat
    );
    totem.position.y = 1.2;
    fg.add(plinth, totem);
    fg.visible = false;
    group.add(fg);
    facilityGroups[fac.id] = fg;
  }

  return { group, tierMeshes, facilityGroups, exitOrb };
}

export function applyHousingVisualState(handles: HousingVisualHandles, housing: HousingState): void {
  const tierIdx = Math.max(0, Math.min(handles.tierMeshes.length - 1, housing.houseTier - 1));
  handles.tierMeshes.forEach((m, i) => {
    m.visible = i === tierIdx;
  });
  for (const fac of HOUSE_FACILITIES) {
    const fg = handles.facilityGroups[fac.id];
    if (fg) {
      fg.visible = (housing.facilities[fac.id] || 0) > 0;
    }
  }
}
