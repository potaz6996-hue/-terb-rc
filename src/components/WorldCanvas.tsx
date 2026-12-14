import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  BOSS_SHRINES,
  computeSkillTreeBonuses,
  DUNGEON_ARENA_RADIUS,
  DUNGEONS,
  groundHeightAt,
  HERO_CLASSES,
  HOUSING_ARENA_RADIUS,
  HOUSING_ARENA_X,
  HOUSING_ARENA_Z,
  isBossKind,
  MOUNT_BY_ID,
  PLAYABLE_RADIUS,
  SKILL_BY_ID,
  zoneNameAt,
} from '../shared/worldData';
import type {
  CombatEvent,
  HeroClassId,
  NetMob,
  NetPlayer,
  NetResourceNode,
} from '../shared/worldData';
import {
  buildHeroRig,
  buildMobRig,
  buildWorldEnvironment,
} from '../game/models';
import type { AnimatedActorRig } from '../game/models';
import {
  applyHousingVisualState,
  buildMountRig,
  buildPetRig,
} from '../game/entities';
import type { MountRig, PetRig } from '../game/entities';
import type { GameSettings } from '../shared/settings';
import { playDashSound } from '../game/audio';
import type { LiveWorldSnapshot } from '../hooks/useMmoClient';

export interface JoystickInput {
  dx: number;
  dy: number;
}

export type NearbyInteractable =
  | { kind: 'elder' }
  | { kind: 'smith' }
  | { kind: 'portal' }
  | { kind: 'house_gate' }
  | { kind: 'house_exit' }
  | { kind: 'dungeon_gate' }
  | { kind: 'dungeon_exit' }
  | { kind: 'resource'; nodeId: string; name: string }
  | { kind: 'shrine'; shrineId: string }
  | null;

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  name: string;
  sub?: string;
  hpPct: number;
  isBoss?: boolean;
  isPlayer?: boolean;
  isSelf?: boolean;
  isSelected?: boolean;
}

export interface FloatingCombatText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  opacity: number;
}

export interface CombatCommand {
  seq: number;
  slot: 1 | 2 | 3 | 4;
}

interface WorldCanvasProps {
  selfId: string | null;
  players: NetPlayer[];
  mobs: NetMob[];
  resourceNodes: NetResourceNode[];
  liveWorldRef: React.MutableRefObject<LiveWorldSnapshot>;
  selectedMobId: string | null;
  cooldownEnds: Record<number, number>;
  settings: GameSettings;
  capturingKeybind?: boolean;
  combatEvents: CombatEvent[];
  pendingSkillCmd: CombatCommand | null;
  targetNearestTrigger: number;
  dashTrigger: number;
  joystickRef: React.MutableRefObject<JoystickInput>;
  onMoveSelf: (x: number, z: number, rotY: number) => void;
  onSelectMob: (mobId: string | null) => void;
  onCastSkill: (slot: 1 | 2 | 3 | 4, targetMobId?: string) => void;
  onDashCooldown: (endMs: number) => void;
  onOpenInteractable: (target: Exclude<NearbyInteractable, null>) => void;
  onNearbyChange: (target: NearbyInteractable) => void;
}

const _projVec = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _smoothedCamTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _biomeFogColor = new THREE.Color();
const _biomeWeatherColor = new THREE.Color();

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  const t = 1 - Math.exp(-lambda * dt);
  return current + diff * t;
}

interface ProjectileVfx {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
  speed: number;
}

interface RingVfx {
  mesh: THREE.Mesh;
  progress: number;
  maxScale: number;
}

interface SparkVfx {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  ttl: number;
}

interface FloatingWorldEvent {
  id: string;
  worldPos: THREE.Vector3;
  text: string;
  color: string;
  age: number;
  ttl: number;
}

function sameInteractable(a: NearbyInteractable, b: NearbyInteractable): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.kind !== b.kind) return false;
  if (a.kind === 'shrine' && b.kind === 'shrine') {
    return a.shrineId === b.shrineId;
  }
  if (a.kind === 'resource' && b.kind === 'resource') {
    return a.nodeId === b.nodeId;
  }
  return true;
}

const WorldCanvasInner: React.FC<WorldCanvasProps> = ({
  selfId,
  players,
  mobs,
  resourceNodes,
  liveWorldRef,
  selectedMobId,
  cooldownEnds,
  settings,
  capturingKeybind = false,
  combatEvents,
  pendingSkillCmd,
  targetNearestTrigger,
  dashTrigger,
  joystickRef,
  onMoveSelf,
  onSelectMob,
  onCastSkill,
  onDashCooldown,
  onOpenInteractable,
  onNearbyChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [floaters, setFloaters] = useState<FloatingCombatText[]>([]);

  const stateRef = useRef({
    selfId,
    players,
    mobs,
    resourceNodes,
    selectedMobId,
    cooldownEnds,
    settings,
    capturingKeybind,
    onMoveSelf,
    onSelectMob,
    onCastSkill,
    onDashCooldown,
    onOpenInteractable,
    onNearbyChange,
  });
  stateRef.current = {
    selfId,
    players,
    mobs,
    resourceNodes,
    selectedMobId,
    cooldownEnds,
    settings,
    capturingKeybind,
    onMoveSelf,
    onSelectMob,
    onCastSkill,
    onDashCooldown,
    onOpenInteractable,
    onNearbyChange,
  };

  const liveWorldStateRef = useRef(liveWorldRef);
  liveWorldStateRef.current = liveWorldRef;

  const pendingEventsRef = useRef<CombatEvent[]>([]);
  useEffect(() => {
    if (combatEvents.length > 0) {
      pendingEventsRef.current.push(...combatEvents);
    }
  }, [combatEvents]);

  const skillCmdRef = useRef<CombatCommand | null>(null);
  useEffect(() => {
    if (pendingSkillCmd) {
      skillCmdRef.current = pendingSkillCmd;
    }
  }, [pendingSkillCmd]);

  const targetNearestRef = useRef(0);
  useEffect(() => {
    targetNearestRef.current = targetNearestTrigger;
  }, [targetNearestTrigger]);

  const dashTriggerRef = useRef(0);
  useEffect(() => {
    dashTriggerRef.current = dashTrigger;
  }, [dashTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.84;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x5c6d8c, 0.00185);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.2,
      860
    );

    const hemi = new THREE.HemisphereLight(0x8ab4e8, 0x1b3022, 0.48);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffd9ad, 1.36);
    sun.position.set(46, 62, 34);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.width = isSoftwareGl ? 512 : 1024;
    sun.shadow.mapSize.height = isSoftwareGl ? 512 : 1024;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 160;
    const d = 42;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);
    scene.add(sun.target);

    const rim = new THREE.DirectionalLight(0x6366f1, 0.36);
    rim.position.set(-55, 34, -62);
    scene.add(rim);

    const townWarmLight = new THREE.PointLight(0xf97316, 1.8, 18, 1.5);
    townWarmLight.position.set(-9.5, 2.6, -2.5);
    scene.add(townWarmLight);

    const portalGlowLight = new THREE.PointLight(0x38bdf8, 1.9, 20, 1.5);
    portalGlowLight.position.set(0, 3.2, -9.5);
    scene.add(portalGlowLight);

    const worldHandles = buildWorldEnvironment(scene, renderer);

    // GPU Post-Processing (HDR EffectComposer + Half-Res Fantasy Bloom + ACES OutputPass)
    // Used only on High quality preset; bypassed on Medium/Low/Software GL for fast 60fps rendering
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      const initW = Math.max(1, container.clientWidth);
      const initH = Math.max(1, container.clientHeight);
      const hdrTarget = new THREE.WebGLRenderTarget(initW, initH, {
        type: THREE.HalfFloatType,
        samples: 0,
      });
      composer = new EffectComposer(renderer, hdrTarget);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      composer.setSize(initW, initH);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(initW / 2)), Math.max(1, Math.floor(initH / 2))),
        0.16,
        0.28,
        0.96
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    const playerRigs = new Map<
      string,
      {
        rig: AnimatedActorRig;
        classId: HeroClassId;
        weaponTier: number;
        x: number;
        y: number;
        z: number;
        rotY: number;
      }
    >();

    const mobRigs = new Map<
      string,
      {
        rig: AnimatedActorRig;
        x: number;
        y: number;
        z: number;
        rotY: number;
        hitFlash: number;
        lastHp: number;
        baseScale: number;
      }
    >();

    const mountRigs = new Map<string, { rig: MountRig; mountId: string }>();
    const petRigs = new Map<string, { rig: PetRig; petId: string; x: number; y: number; z: number }>();
    let lastHousingVisualKey = '';

    const projectiles: ProjectileVfx[] = [];
    const shockwaves: RingVfx[] = [];
    const sparks: SparkVfx[] = [];
    const activeFloaters: FloatingWorldEvent[] = [];

    const localPos = { x: 0, z: 5, rotY: 0, initialized: false };
    let moveTarget: { x: number; z: number } | null = null;
    let chaseAttack: { mobId: string; slot: 1 | 2 | 3 | 4 } | null = null;
    let autoAttackMobId: string | null = null;
    let lastAutoAttackAttemptAt = 0;
    let pendingInteractable: Exclude<NearbyInteractable, null> | null = null;
    let lastNetSendAt = 0;
    let lastNearby: NearbyInteractable = null;
    let handledTargetTrigger = targetNearestRef.current;
    let handledDashTrigger = dashTriggerRef.current;
    let wasMoving = false;
    let camTargetInitialized = false;
    let dashTimer = 0;
    let dashReadyAt = 0;
    let dashDirX = 0;
    let dashDirZ = 1;
    const pressedKeys = new Set<string>();

    // LoL-inspired slightly higher angled camera, rotatable with Left-drag / Middle-drag & zoomed with Wheel
    let camYaw = 0;
    let camPitch = 0.66;
    let camDist = 19.5;

    const activePointers = new Map<number, { x: number; y: number }>();
    let dragStartX = 0;
    let dragStartY = 0;
    let lastSingleX = 0;
    let lastSingleY = 0;
    let didDrag = false;
    let rightMouseDown = false;
    let lastHoverX = container.clientWidth / 2;
    let lastHoverY = container.clientHeight / 2;
    let lastPinchDist: number | null = null;

    function getLatestWorld() {
      const snap = liveWorldStateRef.current.current;
      return {
        players: snap.players.length > 0 ? snap.players : stateRef.current.players,
        mobs: snap.mobs.length > 0 ? snap.mobs : stateRef.current.mobs,
        resourceNodes:
          snap.resourceNodes.length > 0
            ? snap.resourceNodes
            : stateRef.current.resourceNodes,
      };
    }

    function getSelfPlayer() {
      const { players: curPlayers } = getLatestWorld();
      return curPlayers.find((p) => p.id === stateRef.current.selfId) ?? null;
    }

    function getActiveDungeon() {
      const selfP = getSelfPlayer();
      const did = selfP?.activeDungeonId ?? null;
      return did ? DUNGEONS.find((dn) => dn.id === did) ?? null : null;
    }

    function isInHouse() {
      return Boolean(getSelfPlayer()?.inHouse);
    }

    function clampPointToArena(x: number, z: number): { x: number; z: number } {
      if (isInHouse()) {
        const dx = x - HOUSING_ARENA_X;
        const dz = z - HOUSING_ARENA_Z;
        const dist = Math.hypot(dx, dz);
        const maxR = HOUSING_ARENA_RADIUS - 1.0;
        if (dist > maxR) {
          return { x: HOUSING_ARENA_X + (dx / dist) * maxR, z: HOUSING_ARENA_Z + (dz / dist) * maxR };
        }
        return { x, z };
      }
      const dng = getActiveDungeon();
      if (dng) {
        const dx = x - dng.x;
        const dz = z - dng.z;
        const dist = Math.hypot(dx, dz);
        const maxR = DUNGEON_ARENA_RADIUS - 0.8;
        if (dist > maxR) {
          return { x: dng.x + (dx / dist) * maxR, z: dng.z + (dz / dist) * maxR };
        }
        return { x, z };
      }
      const dist = Math.hypot(x, z);
      if (dist > PLAYABLE_RADIUS) {
        return { x: (x * PLAYABLE_RADIUS) / dist, z: (z * PLAYABLE_RADIUS) / dist };
      }
      return { x, z };
    }

    function findNearestMob(maxDist: number, excludeId?: string | null): NetMob | null {
      const selfP = getSelfPlayer();
      if (selfP?.inHouse) return null;
      const curDungeonId = selfP?.activeDungeonId ?? null;
      const { mobs: curMobs } = getLatestWorld();
      let best: NetMob | null = null;
      let bestD = maxDist;
      for (const m of curMobs) {
        if (m.dead) continue;
        if ((m.dungeonId ?? null) !== curDungeonId) continue;
        if (excludeId && m.id === excludeId) continue;
        const dist = Math.hypot(m.x - localPos.x, m.z - localPos.z);
        if (dist < bestD) {
          bestD = dist;
          best = m;
        }
      }
      return best;
    }

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    function raycastGroundAt(clientX: number, clientY: number): THREE.Vector3 | null {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      groundPlane.constant = -groundHeightAt(localPos.x, localPos.z);
      const hitPoint = new THREE.Vector3();
      return raycaster.ray.intersectPlane(groundPlane, hitPoint) ? hitPoint : null;
    }

    function raycastSceneAt(clientX: number, clientY: number): {
      hitMobId: string | null;
      hitPoint: THREE.Vector3 | null;
    } {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      let hitMobId: string | null = null;
      let bestMobDist = Infinity;
      for (const [id, entry] of mobRigs.entries()) {
        if (!entry.rig.root.visible) continue;
        if (Math.hypot(entry.x - localPos.x, entry.z - localPos.z) > 75) continue;
        const hits = raycaster.intersectObject(entry.rig.root, true);
        if (hits.length > 0 && hits[0].distance < bestMobDist) {
          bestMobDist = hits[0].distance;
          hitMobId = id;
        }
      }

      groundPlane.constant = -groundHeightAt(localPos.x, localPos.z);
      const hitPoint = new THREE.Vector3();
      const hasGround = Boolean(raycaster.ray.intersectPlane(groundPlane, hitPoint));
      return { hitMobId, hitPoint: hasGround ? hitPoint : null };
    }

    const moveMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.64, 24),
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    moveMarker.rotation.x = -Math.PI / 2;
    moveMarker.visible = false;
    scene.add(moveMarker);

    function spawnGroundClickPulse(x: number, z: number, colorHex: string) {
      const pulse = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.56, 24),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
        })
      );
      pulse.rotation.x = -Math.PI / 2;
      pulse.position.set(x, groundHeightAt(x, z) + 0.12, z);
      scene.add(pulse);
      shockwaves.push({ mesh: pulse, progress: 0, maxScale: 1.9 });
    }

    function executeSkillWithAssist(slot: 1 | 2 | 3 | 4, preferCursor = false) {
      const { players: curPlayers, mobs: curMobs } = getLatestWorld();
      const selfP = curPlayers.find((p) => p.id === stateRef.current.selfId);
      if (!selfP || selfP.dead) return;
      const skillId = selfP.equippedSkills[slot - 1];
      const skill = SKILL_BY_ID[skillId];
      if (!skill) return;

      if (skill.kind === 'heal' || skill.kind === 'buff') {
        stateRef.current.onCastSkill(slot);
        return;
      }

      let cursorMobId: string | null = null;
      let cursorGround: THREE.Vector3 | null = null;
      if (preferCursor) {
        const hit = raycastSceneAt(lastHoverX, lastHoverY);
        cursorMobId = hit.hitMobId;
        cursorGround = hit.hitPoint;
      }

      let target = cursorMobId
        ? curMobs.find((m) => m.id === cursorMobId && !m.dead)
        : undefined;
      if (target) {
        stateRef.current.onSelectMob(target.id);
      } else {
        target = curMobs.find(
          (m) => m.id === stateRef.current.selectedMobId && !m.dead
        );
      }
      if (!target) {
        target = findNearestMob(22) ?? undefined;
        if (target) {
          stateRef.current.onSelectMob(target.id);
        }
      }

      if (target) {
        const dx = target.x - localPos.x;
        const dz = target.z - localPos.z;
        const dist = Math.hypot(dx, dz);
        localPos.rotY = Math.atan2(dx, dz);
        stateRef.current.onMoveSelf(localPos.x, localPos.z, localPos.rotY);

        if (dist > skill.range && dist < 34 && (skill.kind !== 'aoe' || skill.centeredOnTarget)) {
          moveTarget = { x: target.x, z: target.z };
          chaseAttack = { mobId: target.id, slot };
        } else {
          chaseAttack = null;
          stateRef.current.onCastSkill(slot, target.id);
        }
      } else {
        if (cursorGround) {
          localPos.rotY = Math.atan2(cursorGround.x - localPos.x, cursorGround.z - localPos.z);
          stateRef.current.onMoveSelf(localPos.x, localPos.z, localPos.rotY);
        }
        stateRef.current.onCastSkill(slot);
      }
    }

    function issueLolCommandAt(clientX: number, clientY: number, showPulse = true) {
      const { players: curPlayers, mobs: curMobs, resourceNodes: curResourceNodes } = getLatestWorld();
      const { hitMobId, hitPoint } = raycastSceneAt(clientX, clientY);

      if (hitMobId) {
        pendingInteractable = null;
        stateRef.current.onSelectMob(hitMobId);
        const mob = curMobs.find((m) => m.id === hitMobId && !m.dead);
        const selfP = curPlayers.find((p) => p.id === stateRef.current.selfId);
        if (mob && selfP) {
          autoAttackMobId = mob.id;
          const dist = Math.hypot(mob.x - localPos.x, mob.z - localPos.z);
          const primarySkill = SKILL_BY_ID[selfP.equippedSkills[0]];
          const clsRange = primarySkill?.range ?? 4.8;
          localPos.rotY = Math.atan2(mob.x - localPos.x, mob.z - localPos.z);
          if (showPulse) {
            spawnGroundClickPulse(mob.x, mob.z, '#F43F5E');
          }
          if (dist > clsRange * 0.9) {
            moveTarget = { x: mob.x, z: mob.z };
            chaseAttack = { mobId: mob.id, slot: 1 };
          } else {
            chaseAttack = null;
            moveTarget = null;
            if (Date.now() >= (stateRef.current.cooldownEnds[1] || 0)) {
              lastAutoAttackAttemptAt = performance.now();
              stateRef.current.onCastSkill(1, mob.id);
            }
          }
        }
        return;
      }

      if (!hitPoint) return;

      autoAttackMobId = null;
      chaseAttack = null;

      const activeDungeon = getActiveDungeon();
      const inHouse = isInHouse();
      if (inHouse) {
        const exitX = HOUSING_ARENA_X;
        const exitZ = HOUSING_ARENA_Z + 19;
        if (Math.hypot(hitPoint.x - exitX, hitPoint.z - exitZ) < 3.8) {
          if (Math.hypot(localPos.x - exitX, localPos.z - exitZ) < 5.5) {
            stateRef.current.onOpenInteractable({ kind: 'house_exit' });
          } else {
            moveTarget = { x: exitX, z: exitZ };
            pendingInteractable = { kind: 'house_exit' };
            if (showPulse) spawnGroundClickPulse(exitX, exitZ, '#38BDF8');
          }
          return;
        }
      } else if (!activeDungeon) {
        if (Math.hypot(hitPoint.x - 9.5, hitPoint.z + 3) < 3.2) {
          if (Math.hypot(localPos.x - 9.5, localPos.z + 3) < 5.5) {
            stateRef.current.onOpenInteractable({ kind: 'elder' });
          } else {
            moveTarget = { x: 9.5, z: -3 };
            pendingInteractable = { kind: 'elder' };
            if (showPulse) spawnGroundClickPulse(9.5, -3, '#FBBF24');
          }
          return;
        }
        if (Math.hypot(hitPoint.x + 7.2, hitPoint.z + 1.8) < 3.2) {
          if (Math.hypot(localPos.x + 7.2, localPos.z + 1.8) < 5.5) {
            stateRef.current.onOpenInteractable({ kind: 'smith' });
          } else {
            moveTarget = { x: -7.2, z: -1.8 };
            pendingInteractable = { kind: 'smith' };
            if (showPulse) spawnGroundClickPulse(-7.2, -1.8, '#38BDF8');
          }
          return;
        }
        if (Math.hypot(hitPoint.x + 8.5, hitPoint.z + 8.5) < 3.5) {
          if (Math.hypot(localPos.x + 8.5, localPos.z + 8.5) < 5.5) {
            stateRef.current.onOpenInteractable({ kind: 'house_gate' });
          } else {
            moveTarget = { x: -8.5, z: -8.5 };
            pendingInteractable = { kind: 'house_gate' };
            if (showPulse) spawnGroundClickPulse(-8.5, -8.5, '#FBBF24');
          }
          return;
        }
        if (Math.hypot(hitPoint.x - 6.8, hitPoint.z + 9.2) < 3.4) {
          if (Math.hypot(localPos.x - 6.8, localPos.z + 9.2) < 5.5) {
            stateRef.current.onOpenInteractable({ kind: 'dungeon_gate' });
          } else {
            moveTarget = { x: 6.8, z: -9.2 };
            pendingInteractable = { kind: 'dungeon_gate' };
            if (showPulse) spawnGroundClickPulse(6.8, -9.2, '#C084FC');
          }
          return;
        }
        if (Math.hypot(hitPoint.x, hitPoint.z + 10.5) < 4.5) {
          if (Math.hypot(localPos.x, localPos.z + 10.5) < 6.5) {
            stateRef.current.onOpenInteractable({ kind: 'portal' });
          } else {
            moveTarget = { x: 0, z: -10.5 };
            pendingInteractable = { kind: 'portal' };
            if (showPulse) spawnGroundClickPulse(0, -10.5, '#38BDF8');
          }
          return;
        }
        const nowMs = Date.now();
        for (const rn of curResourceNodes) {
          if (rn.depletedUntil > nowMs) continue;
          if (Math.hypot(hitPoint.x - rn.x, hitPoint.z - rn.z) < 3.2) {
            if (Math.hypot(localPos.x - rn.x, localPos.z - rn.z) < 5.0) {
              stateRef.current.onOpenInteractable({ kind: 'resource', nodeId: rn.id, name: rn.name });
            } else {
              moveTarget = { x: rn.x, z: rn.z };
              pendingInteractable = { kind: 'resource', nodeId: rn.id, name: rn.name };
              if (showPulse) spawnGroundClickPulse(rn.x, rn.z, rn.colorHex);
            }
            return;
          }
        }
        for (const shrine of BOSS_SHRINES) {
          if (Math.hypot(hitPoint.x - shrine.x, hitPoint.z - shrine.z) < 6.0) {
            if (Math.hypot(localPos.x - shrine.x, localPos.z - shrine.z) < 9.0) {
              stateRef.current.onOpenInteractable({ kind: 'shrine', shrineId: shrine.id });
            } else {
              moveTarget = { x: shrine.x, z: shrine.z };
              pendingInteractable = { kind: 'shrine', shrineId: shrine.id };
              if (showPulse) spawnGroundClickPulse(shrine.x, shrine.z, '#F97316');
            }
            return;
          }
        }
      } else {
        const exitX = activeDungeon.x;
        const exitZ = activeDungeon.z + 18;
        if (Math.hypot(hitPoint.x - exitX, hitPoint.z - exitZ) < 3.6) {
          if (Math.hypot(localPos.x - exitX, localPos.z - exitZ) < 5.2) {
            stateRef.current.onOpenInteractable({ kind: 'dungeon_exit' });
          } else {
            moveTarget = { x: exitX, z: exitZ };
            pendingInteractable = { kind: 'dungeon_exit' };
            if (showPulse) spawnGroundClickPulse(exitX, exitZ, '#38BDF8');
          }
          return;
        }
      }

      pendingInteractable = null;
      const clampedHit = clampPointToArena(hitPoint.x, hitPoint.z);
      moveTarget = { x: clampedHit.x, z: clampedHit.z };
      if (showPulse) {
        spawnGroundClickPulse(clampedHit.x, clampedHit.z, '#22C55E');
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      lastHoverX = e.clientX;
      lastHoverY = e.clientY;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const lolMode = stateRef.current.settings.keybinds.lolMouseMode;
      // LoL Right-Click: instant Move / Auto-Attack / Interact & allow holding RMB to steer smoothly per frame
      if (lolMode && e.button === 2 && e.pointerType !== 'touch') {
        rightMouseDown = true;
        issueLolCommandAt(e.clientX, e.clientY, true);
        return;
      }

      if (activePointers.size === 1) {
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        lastSingleX = e.clientX;
        lastSingleY = e.clientY;
        didDrag = false;
        lastPinchDist = null;
      } else if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        didDrag = true;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      lastHoverX = e.clientX;
      lastHoverY = e.clientY;
      const lolMode = stateRef.current.settings.keybinds.lolMouseMode;

      // Holding Right Mouse Button steers continuously inside tick() at full frame rate
      if (lolMode && rightMouseDown && e.pointerType !== 'touch') {
        return;
      }

      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist !== null) {
          camDist = THREE.MathUtils.clamp(camDist - (dist - lastPinchDist) * 0.045, 8.5, 34);
        }
        lastPinchDist = dist;
        didDrag = true;
        return;
      }

      // Left-drag or Middle-drag rotates camera smoothly (or Right-drag in classic mode)
      if (activePointers.size === 1) {
        const totalMove = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
        if (totalMove > 7 || e.buttons === 4 || (!lolMode && e.buttons === 2)) {
          didDrag = true;
          const sens = stateRef.current.settings.keybinds.cameraSensitivity || 1;
          const dx = e.clientX - lastSingleX;
          const dy = e.clientY - lastSingleY;
          camYaw -= dx * 0.0075 * sens;
          camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.006 * sens, 0.28, 1.22);
        }
        lastSingleX = e.clientX;
        lastSingleY = e.clientY;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        rightMouseDown = false;
      }
      const wasTracked = activePointers.has(e.pointerId);
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = null;
      if (!wasTracked || didDrag || e.button === 1) return;

      const lolMode = stateRef.current.settings.keybinds.lolMouseMode;
      if (lolMode && e.button === 2) return;

      // Touch tap or Classic Left-click moves/attacks/interacts directly
      if (e.pointerType === 'touch' || !lolMode) {
        if (!lolMode && e.button === 2) {
          const { hitMobId } = raycastSceneAt(e.clientX, e.clientY);
          if (hitMobId) stateRef.current.onSelectMob(hitMobId);
          executeSkillWithAssist(2, true);
          return;
        }
        issueLolCommandAt(e.clientX, e.clientY, true);
        return;
      }

      const { hitMobId, hitPoint } = raycastSceneAt(e.clientX, e.clientY);
      if (hitMobId) {
        stateRef.current.onSelectMob(hitMobId);
        return;
      }

      if (hitPoint) {
        const activeDungeon = getActiveDungeon();
        const inHouse = isInHouse();
        if (inHouse) {
          const exitX = HOUSING_ARENA_X;
          const exitZ = HOUSING_ARENA_Z + 19;
          if (Math.hypot(hitPoint.x - exitX, hitPoint.z - exitZ) < 3.8) {
            if (Math.hypot(localPos.x - exitX, localPos.z - exitZ) < 5.5) {
              stateRef.current.onOpenInteractable({ kind: 'house_exit' });
            } else {
              moveTarget = { x: exitX, z: exitZ };
              pendingInteractable = { kind: 'house_exit' };
            }
            return;
          }
        } else if (!activeDungeon) {
          if (Math.hypot(hitPoint.x - 9.5, hitPoint.z + 3) < 3.2) {
            if (Math.hypot(localPos.x - 9.5, localPos.z + 3) < 5.5) {
              stateRef.current.onOpenInteractable({ kind: 'elder' });
            } else {
              moveTarget = { x: 9.5, z: -3 };
              pendingInteractable = { kind: 'elder' };
            }
            return;
          }
          if (Math.hypot(hitPoint.x + 7.2, hitPoint.z + 1.8) < 3.2) {
            if (Math.hypot(localPos.x + 7.2, localPos.z + 1.8) < 5.5) {
              stateRef.current.onOpenInteractable({ kind: 'smith' });
            } else {
              moveTarget = { x: -7.2, z: -1.8 };
              pendingInteractable = { kind: 'smith' };
            }
            return;
          }
          if (Math.hypot(hitPoint.x + 8.5, hitPoint.z + 8.5) < 3.5) {
            if (Math.hypot(localPos.x + 8.5, localPos.z + 8.5) < 5.5) {
              stateRef.current.onOpenInteractable({ kind: 'house_gate' });
            } else {
              moveTarget = { x: -8.5, z: -8.5 };
              pendingInteractable = { kind: 'house_gate' };
            }
            return;
          }
          if (Math.hypot(hitPoint.x - 6.8, hitPoint.z + 9.2) < 3.4) {
            if (Math.hypot(localPos.x - 6.8, localPos.z + 9.2) < 5.5) {
              stateRef.current.onOpenInteractable({ kind: 'dungeon_gate' });
            } else {
              moveTarget = { x: 6.8, z: -9.2 };
              pendingInteractable = { kind: 'dungeon_gate' };
            }
            return;
          }
          if (Math.hypot(hitPoint.x, hitPoint.z + 10.5) < 4.5) {
            if (Math.hypot(localPos.x, localPos.z + 10.5) < 6.5) {
              stateRef.current.onOpenInteractable({ kind: 'portal' });
            } else {
              moveTarget = { x: 0, z: -10.5 };
              pendingInteractable = { kind: 'portal' };
            }
            return;
          }
          const nowMs = Date.now();
          const { resourceNodes: latestNodes } = getLatestWorld();
          for (const rn of latestNodes) {
            if (rn.depletedUntil > nowMs) continue;
            if (Math.hypot(hitPoint.x - rn.x, hitPoint.z - rn.z) < 3.2) {
              if (Math.hypot(localPos.x - rn.x, localPos.z - rn.z) < 5.0) {
                stateRef.current.onOpenInteractable({ kind: 'resource', nodeId: rn.id, name: rn.name });
              } else {
                moveTarget = { x: rn.x, z: rn.z };
                pendingInteractable = { kind: 'resource', nodeId: rn.id, name: rn.name };
              }
              return;
            }
          }
          for (const shrine of BOSS_SHRINES) {
            if (Math.hypot(hitPoint.x - shrine.x, hitPoint.z - shrine.z) < 6.0) {
              if (Math.hypot(localPos.x - shrine.x, localPos.z - shrine.z) < 9.0) {
                stateRef.current.onOpenInteractable({ kind: 'shrine', shrineId: shrine.id });
              } else {
                moveTarget = { x: shrine.x, z: shrine.z };
                pendingInteractable = { kind: 'shrine', shrineId: shrine.id };
              }
              return;
            }
          }
        } else {
          const exitX = activeDungeon.x;
          const exitZ = activeDungeon.z + 18;
          if (Math.hypot(hitPoint.x - exitX, hitPoint.z - exitZ) < 3.6) {
            if (Math.hypot(localPos.x - exitX, localPos.z - exitZ) < 5.2) {
              stateRef.current.onOpenInteractable({ kind: 'dungeon_exit' });
            } else {
              moveTarget = { x: exitX, z: exitZ };
              pendingInteractable = { kind: 'dungeon_exit' };
            }
            return;
          }
        }
      }
    };

    const triggerDash = () => {
      const selfP = getSelfPlayer();
      if (!selfP || selfP.dead) return;
      const nowEpoch = Date.now();
      if (nowEpoch < dashReadyAt || dashTimer > 0) return;

      const lolMode = stateRef.current.settings.keybinds.lolMouseMode;
      const b = stateRef.current.settings.keybinds.bindings;
      let kx = 0;
      let kz = 0;
      if (pressedKeys.has('ArrowLeft')) kx -= 1;
      if (pressedKeys.has('ArrowRight')) kx += 1;
      if (pressedKeys.has('ArrowUp')) kz -= 1;
      if (pressedKeys.has('ArrowDown')) kz += 1;
      const allowWasd =
        !lolMode &&
        !Object.values(b).some((code) => ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code));
      if (allowWasd) {
        if (pressedKeys.has('KeyA')) kx -= 1;
        if (pressedKeys.has('KeyD')) kx += 1;
        if (pressedKeys.has('KeyW')) kz -= 1;
        if (pressedKeys.has('KeyS')) kz += 1;
      }

      if (Math.hypot(kx, kz) > 0.05) {
        const mag = Math.hypot(kx, kz);
        const nx = kx / mag;
        const nz = kz / mag;
        const sinY = Math.sin(camYaw);
        const cosY = Math.cos(camYaw);
        dashDirX = nx * cosY + nz * sinY;
        dashDirZ = -nx * sinY + nz * cosY;
      } else if (moveTarget) {
        const dx = moveTarget.x - localPos.x;
        const dz = moveTarget.z - localPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.2) {
          dashDirX = dx / dist;
          dashDirZ = dz / dist;
        } else {
          dashDirX = Math.sin(localPos.rotY);
          dashDirZ = Math.cos(localPos.rotY);
        }
      } else {
        dashDirX = Math.sin(localPos.rotY);
        dashDirZ = Math.cos(localPos.rotY);
      }

      localPos.rotY = Math.atan2(dashDirX, dashDirZ);
      dashTimer = 0.24;
      dashReadyAt = nowEpoch + 3200;
      moveTarget = null;
      chaseAttack = null;
      autoAttackMobId = null;
      pendingInteractable = null;
      stateRef.current.onDashCooldown(dashReadyAt);
      playDashSound(stateRef.current.settings.audio.muted);

      const yHere = groundHeightAt(localPos.x, localPos.z);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.9, 24),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(localPos.x, yHere + 0.14, localPos.z);
      scene.add(ring);
      shockwaves.push({ mesh: ring, progress: 0, maxScale: 3.1 });
      spawnBurst(localPos.x, yHere + 0.9, localPos.z, '#38BDF8', 10);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.capturingKeybind) return;
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
      ) {
        return;
      }
      pressedKeys.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
        triggerDash();
        return;
      }
      const b = stateRef.current.settings.keybinds.bindings;
      if (e.code === b.skill1) executeSkillWithAssist(1, true);
      else if (e.code === b.skill2) executeSkillWithAssist(2, true);
      else if (e.code === b.skill3) executeSkillWithAssist(3, true);
      else if (e.code === b.skill4) executeSkillWithAssist(4, true);
      else if (e.code === b.centerCamera) {
        e.preventDefault();
        camYaw = 0;
        camPitch = 0.66;
        camDist = 19.5;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.code);
    };

    const onWindowBlur = () => {
      pressedKeys.clear();
      rightMouseDown = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.012, 8.5, 34);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
      }
    };
    window.addEventListener('resize', onResize);

    const sparkGeo = new THREE.SphereGeometry(0.12, 5, 5);
    const clock = new THREE.Clock();
    let frameId = 0;
    let lastHudSyncAt = 0;
    let appliedGraphicsKey = '';
    let lastRealmKey = '';
    let hadLabels = false;
    let hadFloaters = false;

    function spawnBurst(x: number, y: number, z: number, colorHex: string, count = 8) {
      if (!stateRef.current.settings.graphics.particles) return;
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(sparkGeo, mat);
        mesh.position.set(x, y, z);
        scene.add(mesh);
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const speed = 2.4 + Math.random() * 3.0;
        sparks.push({
          mesh,
          vx: Math.cos(angle) * speed,
          vy: 2.4 + Math.random() * 2.8,
          vz: Math.sin(angle) * speed,
          age: 0,
          ttl: 0.48 + Math.random() * 0.25,
        });
      }
    }

    function spawnSkillVisuals(evt: CombatEvent) {
      if (evt.kind === 'skill') {
        const startPos = new THREE.Vector3(evt.x, evt.y, evt.z);
        const { mobs: latestMobs } = getLatestWorld();
        const targetMob = evt.targetId
          ? latestMobs.find((m) => m.id === evt.targetId)
          : null;
        const skillDef = evt.skillId ? SKILL_BY_ID[evt.skillId] : undefined;

        if (skillDef?.kind === 'buff') {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.7, 1.1, 32),
            new THREE.MeshBasicMaterial({
              color: evt.color,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.9,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(evt.x, groundHeightAt(evt.x, evt.z) + 0.16, evt.z);
          scene.add(ring);
          shockwaves.push({ mesh: ring, progress: 0, maxScale: 3.4 });
          spawnBurst(evt.x, evt.y, evt.z, evt.color, 10);
        } else if (skillDef?.kind === 'meteor') {
          const impactX = targetMob ? targetMob.x : evt.x;
          const impactZ = targetMob ? targetMob.z : evt.z;
          const impactY = groundHeightAt(impactX, impactZ);
          const meteorOrb = new THREE.Mesh(
            new THREE.SphereGeometry(0.45, 10, 10),
            new THREE.MeshBasicMaterial({ color: evt.color })
          );
          const skyStart = new THREE.Vector3(impactX - 2.2, impactY + 12.5, impactZ - 1.2);
          meteorOrb.position.copy(skyStart);
          scene.add(meteorOrb);
          projectiles.push({
            mesh: meteorOrb,
            start: skyStart,
            end: new THREE.Vector3(impactX, impactY + 0.4, impactZ),
            progress: 0,
            speed: 4.5,
          });
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.75, 1.35, 32),
            new THREE.MeshBasicMaterial({
              color: evt.color,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.95,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(impactX, impactY + 0.18, impactZ);
          scene.add(ring);
          shockwaves.push({ mesh: ring, progress: 0, maxScale: 6.4 });
          spawnBurst(impactX, impactY + 1.0, impactZ, evt.color, 14);
        } else if (skillDef?.kind === 'aoe') {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.6, 1.05, 32),
            new THREE.MeshBasicMaterial({
              color: evt.color,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.92,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          if (targetMob && skillDef.centeredOnTarget) {
            ring.position.set(targetMob.x, targetMob.y + 0.14, targetMob.z);
          } else {
            ring.position.set(evt.x, evt.y - 1.2, evt.z);
          }
          scene.add(ring);
          shockwaves.push({ mesh: ring, progress: 0, maxScale: 5.8 });
        } else if (targetMob && (skillDef?.kind === 'projectile' || skillDef?.kind === 'chain' || skillDef?.kind === 'beam')) {
          const proj = new THREE.Mesh(
            new THREE.SphereGeometry(
              skillDef.kind === 'beam' ? 0.34 : skillDef.kind === 'chain' ? 0.28 : skillDef.id === 'frost_lance' ? 0.24 : 0.2,
              8,
              8
            ),
            new THREE.MeshBasicMaterial({ color: evt.color })
          );
          proj.position.copy(startPos);
          scene.add(proj);
          projectiles.push({
            mesh: proj,
            start: startPos,
            end: new THREE.Vector3(targetMob.x, targetMob.y + 1.2, targetMob.z),
            progress: 0,
            speed: skillDef.kind === 'beam' ? 9.5 : 7.0,
          });
          if (skillDef.kind === 'chain') {
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(0.5, 0.9, 24),
              new THREE.MeshBasicMaterial({ color: evt.color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(targetMob.x, targetMob.y + 0.2, targetMob.z);
            scene.add(ring);
            shockwaves.push({ mesh: ring, progress: 0, maxScale: 4.5 });
          }
        }
      }

      if (evt.kind === 'damage') {
        spawnBurst(evt.x, evt.y - 0.8, evt.z, evt.color, 7);
      } else if (evt.kind === 'levelup' || evt.kind === 'summon') {
        spawnBurst(evt.x, evt.y - 1.0, evt.z, evt.color, evt.kind === 'summon' ? 18 : 14);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.85, 1.45, 32),
          new THREE.MeshBasicMaterial({
            color: evt.color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.95,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(evt.x, groundHeightAt(evt.x, evt.z) + 0.16, evt.z);
        scene.add(ring);
        shockwaves.push({
          mesh: ring,
          progress: 0,
          maxScale: evt.kind === 'summon' ? 8.5 : 4.5,
        });
      }

      if (
        evt.kind === 'damage' ||
        evt.kind === 'heal' ||
        evt.kind === 'levelup' ||
        evt.kind === 'loot' ||
        evt.kind === 'summon'
      ) {
        activeFloaters.push({
          id: evt.id,
          worldPos: new THREE.Vector3(evt.x, evt.y, evt.z),
          text: evt.text,
          color: evt.color,
          age: 0,
          ttl: evt.kind === 'summon' ? 2.6 : evt.kind === 'levelup' ? 2.2 : 1.15,
        });
      }
    }

    function tick() {
      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const {
        selfId: curSelfId,
        selectedMobId: curSelMob,
        settings: curSettings,
        capturingKeybind: curCapturingKeybind,
      } = stateRef.current;
      const {
        players: curPlayers,
        mobs: curMobs,
        resourceNodes: curResourceNodes,
      } = getLatestWorld();

      const selfPlayer = curPlayers.find((p) => p.id === curSelfId);
      const selfDungeonId = selfPlayer?.activeDungeonId ?? null;
      const inDungeon = Boolean(selfDungeonId);
      const inHouse = Boolean(selfPlayer?.inHouse);

      const realmKey = inHouse ? 'house' : selfDungeonId ? `dng:${selfDungeonId}` : 'overworld';
      const realmChanged = realmKey !== lastRealmKey;
      if (realmChanged) {
        lastRealmKey = realmKey;
        worldHandles.overworldGroup.visible = !inDungeon && !inHouse;
        worldHandles.housingVisuals.group.visible = inHouse;
        townWarmLight.visible = !inDungeon && !inHouse;
        portalGlowLight.visible = !inDungeon && !inHouse;
        for (const [dngId, grp] of worldHandles.dungeonGroups.entries()) {
          grp.visible = inDungeon && selfDungeonId === dngId;
        }
        if (inHouse) {
          worldHandles.realmLight.position.set(HOUSING_ARENA_X, 9.5, HOUSING_ARENA_Z);
          worldHandles.realmLight.color.setHex(0xfbbf24);
          worldHandles.realmLight.intensity = 2.2;
          worldHandles.realmLight.distance = 48;
        } else if (selfDungeonId) {
          const activeDng = DUNGEONS.find((dn) => dn.id === selfDungeonId);
          if (activeDng) {
            worldHandles.realmLight.position.set(activeDng.x, 8.5, activeDng.z);
            worldHandles.realmLight.color.setStyle(activeDng.accentHex);
            worldHandles.realmLight.intensity = 2.8;
            worldHandles.realmLight.distance = 52;
          }
        } else {
          worldHandles.realmLight.intensity = 0;
        }
      }

      if (selfPlayer?.housing) {
        const hKey = `${selfPlayer.housing.houseTier}-${JSON.stringify(selfPlayer.housing.facilities)}`;
        if (hKey !== lastHousingVisualKey) {
          lastHousingVisualKey = hKey;
          applyHousingVisualState(worldHandles.housingVisuals, selfPlayer.housing);
        }
      }

      const gfx = curSettings.graphics;
      const gfxKey = `${gfx.quality}-${gfx.shadows}-${gfx.particles}-${gfx.fog}-${gfx.resolutionScale}-${gfx.viewDistance}-${inDungeon}-${inHouse}`;
      if (gfxKey !== appliedGraphicsKey) {
        appliedGraphicsKey = gfxKey;
        const basePr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
        const effPr = Math.max(0.5, basePr * gfx.resolutionScale);
        renderer.setPixelRatio(effPr);
        if (container) {
          const cw = container.clientWidth;
          const ch = Math.max(1, container.clientHeight);
          renderer.setSize(cw, ch);
          if (composer && gfx.quality === 'high') {
            composer.setPixelRatio(effPr);
            composer.setSize(cw, ch);
          }
          if (bloomPass) {
            bloomPass.resolution.set(Math.max(1, Math.floor(cw / 2)), Math.max(1, Math.floor(ch / 2)));
            bloomPass.strength = gfx.quality === 'high' ? 0.16 : 0;
          }
        }
        const allowShadows = !isSoftwareGl && gfx.shadows;
        renderer.shadowMap.enabled = allowShadows;
        sun.castShadow = allowShadows;
        renderer.shadowMap.needsUpdate = true;

        worldHandles.fireflies.visible = gfx.particles && !inDungeon && !inHouse;
        worldHandles.aetherDust.visible = gfx.particles && !inDungeon && !inHouse;
        worldHandles.weatherPoints.visible = gfx.particles && !inDungeon && !inHouse;

        if (inHouse) {
          hemi.intensity = 0.56;
          sun.intensity = 1.15;
          rim.intensity = 0.35;
          scene.fog = gfx.fog ? new THREE.FogExp2(0x1e293b, 0.0045) : null;
        } else if (inDungeon) {
          hemi.intensity = 0.28;
          sun.intensity = 0.45;
          rim.intensity = 0.25;
          scene.fog = gfx.fog ? new THREE.FogExp2(0x090d16, 0.011) : null;
        } else {
          hemi.intensity = 0.48;
          sun.intensity = 1.36;
          rim.intensity = 0.36;
          const fogDensity =
            gfx.viewDistance === 'short' ? 0.004 : gfx.viewDistance === 'medium' ? 0.0026 : 0.0018;
          scene.fog = gfx.fog ? new THREE.FogExp2(0x5c6d8c, fogDensity) : null;
        }

        camera.far =
          gfx.viewDistance === 'short' ? 360 : gfx.viewDistance === 'medium' ? 520 : 760;
        camera.updateProjectionMatrix();
      }

      if (skillCmdRef.current) {
        const cmd = skillCmdRef.current;
        skillCmdRef.current = null;
        executeSkillWithAssist(cmd.slot);
      }
      if (targetNearestRef.current !== handledTargetTrigger) {
        handledTargetTrigger = targetNearestRef.current;
        const next = findNearestMob(28, curSelMob) ?? findNearestMob(28);
        stateRef.current.onSelectMob(next ? next.id : null);
      }
      if (dashTriggerRef.current !== handledDashTrigger) {
        handledDashTrigger = dashTriggerRef.current;
        triggerDash();
      }

      while (pendingEventsRef.current.length > 0) {
        const evt = pendingEventsRef.current.shift();
        if (evt) spawnSkillVisuals(evt);
      }

      // World Shaders, Water Ripples, Foliage Wind Sway & Landmark Animations
      worldHandles.skyMat.uniforms.time.value = elapsed;
      if (worldHandles.overworldGroup.visible) {
        worldHandles.portalVortexMat.uniforms.time.value = elapsed;
        worldHandles.windUniform.value = elapsed;
        worldHandles.waterNormalTex.offset.set(elapsed * 0.024, elapsed * 0.017);
        worldHandles.magmaMat.emissiveIntensity = 0.85 + Math.sin(elapsed * 2.4) * 0.16;

        worldHandles.portalOuterRing.rotation.z = elapsed * 0.65;
        worldHandles.portalInnerRing.rotation.z = -elapsed * 1.1;
        worldHandles.portalCrystal.rotation.y = elapsed * 1.4;
        worldHandles.portalCrystal.position.y = 2.75 + Math.sin(elapsed * 2.2) * 0.18;
        worldHandles.portalBeam.rotation.y = elapsed * 0.4;
        worldHandles.fountainJet.rotation.y = elapsed * 1.8;
        worldHandles.fountainJet.position.y = 2.42 + Math.sin(elapsed * 3.0) * 0.14;
        worldHandles.fountainRing.rotation.x = elapsed * 1.15;
        worldHandles.fountainRing.rotation.y = elapsed * 1.55;
        worldHandles.forgeFlame.scale.setScalar(0.92 + Math.sin(elapsed * 12) * 0.15);
        worldHandles.cloudGroup.rotation.y = elapsed * 0.01;
        if (worldHandles.fireflies.visible) {
          worldHandles.fireflies.rotation.y = elapsed * 0.015;
          worldHandles.fireflies.position.y = Math.sin(elapsed * 1.4) * 0.25;
        }
        if (worldHandles.aetherDust.visible) {
          worldHandles.aetherDust.rotation.y = -elapsed * 0.01;
          worldHandles.aetherDust.position.y = Math.cos(elapsed * 0.9) * 0.35;
        }
        worldHandles.brazierFlames.forEach((f, idx) => {
          f.scale.setScalar(0.9 + Math.sin(elapsed * 10 + idx * 1.7) * 0.16);
        });
        worldHandles.shrineOrbs.forEach((s, idx) => {
          s.orb.rotation.y = elapsed * 1.3 + idx;
          s.orb.position.y = 2.55 + Math.sin(elapsed * 2.1 + idx) * 0.2;
          s.ring.rotation.x = elapsed * 0.8 + idx;
          s.ring.rotation.y = elapsed * 1.1;
        });
        worldHandles.floatingIslands.forEach((isl) => {
          isl.group.position.y = isl.baseY + Math.sin(elapsed * 0.65 + isl.phase) * 0.9;
          isl.group.rotation.y = Math.sin(elapsed * 0.12 + isl.phase) * 0.08;
        });
        worldHandles.waterMeshes.forEach((w, idx) => {
          const pulse = 1 + Math.sin(elapsed * 1.4 + idx * 0.9) * 0.008;
          w.scale.set(pulse, pulse, 1);
        });
      }

      if (selfPlayer) {
        const serverJumpDist = Math.hypot(selfPlayer.x - localPos.x, selfPlayer.z - localPos.z);
        if (!localPos.initialized || selfPlayer.dead || realmChanged || serverJumpDist > 24) {
          localPos.x = selfPlayer.x;
          localPos.z = selfPlayer.z;
          localPos.rotY = selfPlayer.rotY;
          localPos.initialized = true;
          moveTarget = null;
          chaseAttack = null;
          autoAttackMobId = null;
          pendingInteractable = null;
          dashTimer = 0;
          wasMoving = false;
          camTargetInitialized = false;
          if (realmChanged || serverJumpDist > 24) {
            camera.position.set(localPos.x, groundHeightAt(localPos.x, localPos.z) + 10, localPos.z + 14);
          }
        } else {
          const curRealmId = selfPlayer.activeDungeonId ?? null;
          const tree = computeSkillTreeBonuses(selfPlayer.skillTreeRanks);
          const mountDef =
            selfPlayer.mounted && selfPlayer.activeMountId
              ? MOUNT_BY_ID[selfPlayer.activeMountId]
              : undefined;
          const stableBonus = (selfPlayer.housing?.facilities?.beast_stable || 0) * 0.05;
          const speed =
            HERO_CLASSES[selfPlayer.heroClass].moveSpeed *
            (1 + tree.moveSpeedPct) *
            (mountDef ? 1 + mountDef.speedBonusPct / 100 + stableBonus : 1);

          // Continuous LoL Right-Click hold steering updated at full 60 FPS inside tick()
          if (rightMouseDown && curSettings.keybinds.lolMouseMode && !curCapturingKeybind) {
            const hitPoint = raycastGroundAt(lastHoverX, lastHoverY);
            if (hitPoint) {
              autoAttackMobId = null;
              chaseAttack = null;
              pendingInteractable = null;
              const clampedSteer = clampPointToArena(hitPoint.x, hitPoint.z);
              moveTarget = { x: clampedSteer.x, z: clampedSteer.z };
            }
          }

          const joy = joystickRef.current;
          let inX = 0;
          let inZ = 0;
          if (Math.hypot(joy.dx, joy.dy) > 0.08) {
            inX = joy.dx;
            inZ = joy.dy;
          }
          if (!curCapturingKeybind) {
            if (pressedKeys.has('ArrowLeft')) inX -= 1;
            if (pressedKeys.has('ArrowRight')) inX += 1;
            if (pressedKeys.has('ArrowUp')) inZ -= 1;
            if (pressedKeys.has('ArrowDown')) inZ += 1;
            const allowWasd =
              !curSettings.keybinds.lolMouseMode &&
              !Object.values(curSettings.keybinds.bindings).some((code) =>
                ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)
              );
            if (allowWasd) {
              if (pressedKeys.has('KeyA')) inX -= 1;
              if (pressedKeys.has('KeyD')) inX += 1;
              if (pressedKeys.has('KeyW')) inZ -= 1;
              if (pressedKeys.has('KeyS')) inZ += 1;
            }
          }
          if (Math.hypot(inX, inZ) > 0.08) {
            chaseAttack = null;
            autoAttackMobId = null;
            pendingInteractable = null;
          }

          if (chaseAttack) {
            const targetMob = curMobs.find(
              (m) => m.id === chaseAttack?.mobId && !m.dead && (m.dungeonId ?? null) === curRealmId
            );
            if (!targetMob) {
              chaseAttack = null;
            } else {
              const skillId = selfPlayer.equippedSkills[chaseAttack.slot - 1];
              const skillRange = SKILL_BY_ID[skillId]?.range ?? 4.8;
              const d = Math.hypot(targetMob.x - localPos.x, targetMob.z - localPos.z);
              if (d <= skillRange * 0.92) {
                localPos.rotY = Math.atan2(targetMob.x - localPos.x, targetMob.z - localPos.z);
                stateRef.current.onMoveSelf(localPos.x, localPos.z, localPos.rotY);
                stateRef.current.onCastSkill(chaseAttack.slot, targetMob.id);
                chaseAttack = null;
                moveTarget = null;
              } else {
                moveTarget = { x: targetMob.x, z: targetMob.z };
              }
            }
          } else if (autoAttackMobId) {
            const targetMob = curMobs.find(
              (m) => m.id === autoAttackMobId && !m.dead && (m.dungeonId ?? null) === curRealmId
            );
            if (!targetMob) {
              autoAttackMobId = null;
            } else {
              const primarySkill = SKILL_BY_ID[selfPlayer.equippedSkills[0]];
              const atkRange = primarySkill?.range ?? 4.8;
              const d = Math.hypot(targetMob.x - localPos.x, targetMob.z - localPos.z);
              if (d > atkRange * 0.92) {
                moveTarget = { x: targetMob.x, z: targetMob.z };
              } else {
                moveTarget = null;
                localPos.rotY = Math.atan2(targetMob.x - localPos.x, targetMob.z - localPos.z);
                const nowMs = performance.now();
                if (
                  Date.now() >= (stateRef.current.cooldownEnds[1] || 0) &&
                  nowMs - lastAutoAttackAttemptAt >= 280
                ) {
                  lastAutoAttackAttemptAt = nowMs;
                  stateRef.current.onMoveSelf(localPos.x, localPos.z, localPos.rotY);
                  stateRef.current.onCastSkill(1, targetMob.id);
                }
              }
            }
          }

          let moving = false;
          if (dashTimer > 0) {
            dashTimer = Math.max(0, dashTimer - delta);
            const dashSpeed = speed * 2.45 + 14;
            localPos.x += dashDirX * dashSpeed * delta;
            localPos.z += dashDirZ * dashSpeed * delta;
            localPos.rotY = Math.atan2(dashDirX, dashDirZ);
            moving = true;
          } else if (Math.hypot(inX, inZ) > 0.05) {
            moveTarget = null;
            const mag = Math.hypot(inX, inZ);
            const nx = inX / mag;
            const nz = inZ / mag;
            const sinY = Math.sin(camYaw);
            const cosY = Math.cos(camYaw);
            const worldDx = nx * cosY + nz * sinY;
            const worldDz = -nx * sinY + nz * cosY;

            localPos.x += worldDx * speed * delta;
            localPos.z += worldDz * speed * delta;
            localPos.rotY = Math.atan2(worldDx, worldDz);
            moving = true;
          } else if (moveTarget) {
            const dx = moveTarget.x - localPos.x;
            const dz = moveTarget.z - localPos.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.25) {
              const step = Math.min(dist, speed * delta);
              localPos.x += (dx / dist) * step;
              localPos.z += (dz / dist) * step;
              localPos.rotY = Math.atan2(dx, dz);
              moving = true;
            } else {
              moveTarget = null;
            }
          }

          const clampedPos = clampPointToArena(localPos.x, localPos.z);
          localPos.x = clampedPos.x;
          localPos.z = clampedPos.z;

          if (moveTarget) {
            moveMarker.visible = true;
            moveMarker.position.set(
              moveTarget.x,
              groundHeightAt(moveTarget.x, moveTarget.z) + 0.08,
              moveTarget.z
            );
            moveMarker.rotation.z = elapsed * 2.2;
            moveMarker.scale.setScalar(0.92 + Math.sin(elapsed * 7) * 0.12);
          } else {
            moveMarker.visible = false;
          }

          const nowMs = performance.now();
          if (moving && nowMs - lastNetSendAt >= 55) {
            lastNetSendAt = nowMs;
            stateRef.current.onMoveSelf(localPos.x, localPos.z, localPos.rotY);
          } else if (wasMoving && !moving) {
            lastNetSendAt = nowMs;
            stateRef.current.onMoveSelf(localPos.x, localPos.z, localPos.rotY);
          }
          wasMoving = moving;

          // Check NPC, House Gate/Exit, Resource Nodes, Portal, Dungeon Gate/Exit & Boss Shrine proximity
          let nextNear: NearbyInteractable = null;
          const activeDungeon = getActiveDungeon();
          const nowWall = Date.now();
          if (inHouse) {
            if (Math.hypot(localPos.x - HOUSING_ARENA_X, localPos.z - (HOUSING_ARENA_Z + 19)) < 4.5) {
              nextNear = { kind: 'house_exit' };
            }
          } else if (activeDungeon) {
            if (Math.hypot(localPos.x - activeDungeon.x, localPos.z - (activeDungeon.z + 18)) < 4.5) {
              nextNear = { kind: 'dungeon_exit' };
            }
          } else {
            if (Math.hypot(localPos.x - 9.5, localPos.z + 3) < 4.5) nextNear = { kind: 'elder' };
            else if (Math.hypot(localPos.x + 7.2, localPos.z + 1.8) < 4.5) nextNear = { kind: 'smith' };
            else if (Math.hypot(localPos.x + 8.5, localPos.z + 8.5) < 4.5) nextNear = { kind: 'house_gate' };
            else if (Math.hypot(localPos.x - 6.8, localPos.z + 9.2) < 4.5) nextNear = { kind: 'dungeon_gate' };
            else if (Math.hypot(localPos.x, localPos.z + 10.5) < 5.5) nextNear = { kind: 'portal' };
            else {
              for (const rn of curResourceNodes) {
                if (rn.depletedUntil <= nowWall && Math.hypot(localPos.x - rn.x, localPos.z - rn.z) < 4.8) {
                  nextNear = { kind: 'resource', nodeId: rn.id, name: rn.name };
                  break;
                }
              }
              if (!nextNear) {
                for (const s of BOSS_SHRINES) {
                  if (Math.hypot(localPos.x - s.x, localPos.z - s.z) < 8.5) {
                    nextNear = { kind: 'shrine', shrineId: s.id };
                    break;
                  }
                }
              }
            }
          }

          if (!sameInteractable(nextNear, lastNearby)) {
            lastNearby = nextNear;
            stateRef.current.onNearbyChange(nextNear);
          }

          if (pendingInteractable && nextNear && sameInteractable(pendingInteractable, nextNear)) {
            const toOpen = pendingInteractable;
            pendingInteractable = null;
            moveTarget = null;
            stateRef.current.onOpenInteractable(toOpen);
          }
        }
      }

      // Update Resource Node Meshes (distance-culled) & Housing Exit Portal animation
      const cullFocusX = localPos.initialized ? localPos.x : 0;
      const cullFocusZ = localPos.initialized ? localPos.z : 5;
      if (!inDungeon && !inHouse) {
        const nowEpoch = Date.now();
        for (const rn of curResourceNodes) {
          const meshGrp = worldHandles.resourceNodeMeshes.get(rn.id);
          if (meshGrp) {
            const nearNode = Math.hypot(rn.x - cullFocusX, rn.z - cullFocusZ) < 160;
            meshGrp.visible = nearNode && rn.depletedUntil <= nowEpoch;
            if (meshGrp.visible) {
              meshGrp.rotation.y = elapsed * 0.45;
            }
          }
        }
      }
      if (inHouse) {
        worldHandles.housingVisuals.exitOrb.rotation.z = elapsed * 0.9;
      }

      // Sync Player Rigs
      const activePlayerIds = new Set<string>();
      for (const p of curPlayers) {
        activePlayerIds.add(p.id);
        let entry = playerRigs.get(p.id);
        if (!entry || entry.classId !== p.heroClass || entry.weaponTier !== p.weaponTier) {
          if (entry) scene.remove(entry.rig.root);
          const rig = buildHeroRig(p.heroClass, p.weaponTier);
          if (p.id === curSelfId && rig.auraRing) {
            rig.auraRing.visible = true;
          }
          scene.add(rig.root);
          entry = {
            rig,
            classId: p.heroClass,
            weaponTier: p.weaponTier,
            x: p.x,
            y: p.y,
            z: p.z,
            rotY: p.rotY,
          };
          playerRigs.set(p.id, entry);
        }

        const targetX = p.id === curSelfId ? localPos.x : p.x;
        const targetZ = p.id === curSelfId ? localPos.z : p.z;
        const targetY = groundHeightAt(targetX, targetZ);
        const targetRot = p.id === curSelfId ? localPos.rotY : p.rotY;

        const prevX = entry.x;
        const prevZ = entry.z;
        if (p.id === curSelfId) {
          entry.x = targetX;
          entry.y = realmChanged ? targetY : THREE.MathUtils.damp(entry.y, targetY, 24, delta);
          entry.z = targetZ;
          entry.rotY = dampAngle(entry.rotY, targetRot, 20, delta);
        } else {
          entry.x = THREE.MathUtils.damp(entry.x, targetX, 14, delta);
          entry.y = THREE.MathUtils.damp(entry.y, targetY, 14, delta);
          entry.z = THREE.MathUtils.damp(entry.z, targetZ, 14, delta);
          entry.rotY = dampAngle(entry.rotY, targetRot, 14, delta);
        }

        const sameRealm =
          Boolean(p.inHouse) === inHouse &&
          (p.activeDungeonId ?? null) === (selfPlayer?.activeDungeonId ?? null);

        entry.rig.root.position.set(entry.x, entry.y, entry.z);
        entry.rig.root.rotation.y = entry.rotY;
        entry.rig.root.visible = !p.dead && sameRealm;

        if (entry.rig.orbitAccessory) {
          entry.rig.orbitAccessory.rotation.x = elapsed * 2.2;
          entry.rig.orbitAccessory.rotation.y = elapsed * 3.1;
        }

        const movedDist = Math.hypot(entry.x - prevX, entry.z - prevZ) / Math.max(0.001, delta);
        const isMounted = Boolean(p.mounted && p.activeMountId && !p.dead && sameRealm);

        if (isMounted && p.activeMountId) {
          let mEntry = mountRigs.get(p.id);
          if (!mEntry || mEntry.mountId !== p.activeMountId) {
            if (mEntry) scene.remove(mEntry.rig.root);
            const mRig = buildMountRig(p.activeMountId);
            scene.add(mRig.root);
            mEntry = { rig: mRig, mountId: p.activeMountId };
            mountRigs.set(p.id, mEntry);
          }
          mEntry.rig.root.visible = true;
          mEntry.rig.root.position.set(entry.x, entry.y, entry.z);
          mEntry.rig.root.rotation.y = entry.rotY;

          entry.rig.leftLeg.rotation.x = -0.35;
          entry.rig.rightLeg.rotation.x = -0.35;
          entry.rig.leftArm.rotation.x = -0.25;

          const runPhase = elapsed * 13;
          if (movedDist > 0.4) {
            mEntry.rig.legs.forEach((leg, i) => {
              leg.rotation.x = Math.sin(runPhase + (i % 2 === 0 ? 0 : Math.PI)) * 0.62;
            });
            mEntry.rig.bodyGroup.position.y = Math.abs(Math.sin(runPhase)) * 0.1;
          } else {
            mEntry.rig.legs.forEach((leg) => {
              leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, 0, 10, delta);
            });
            mEntry.rig.bodyGroup.position.y = Math.sin(elapsed * 2.4) * 0.04;
          }
          entry.rig.bodyGroup.position.y = mEntry.rig.seatY + mEntry.rig.bodyGroup.position.y;
          if (mEntry.rig.wingL && mEntry.rig.wingR) {
            const flap = Math.sin(elapsed * (movedDist > 0.4 ? 8 : 3.5)) * 0.34;
            mEntry.rig.wingL.rotation.z = flap;
            mEntry.rig.wingR.rotation.z = -flap;
          }
          if (mEntry.rig.tail) {
            mEntry.rig.tail.rotation.y = Math.sin(elapsed * 4.5) * 0.25;
          }
        } else {
          const existingMount = mountRigs.get(p.id);
          if (existingMount) {
            existingMount.rig.root.visible = false;
          }
          entry.rig.bodyGroup.position.y = 0;
          if (movedDist > 0.4) {
            const phase = elapsed * 11;
            entry.rig.leftLeg.rotation.x = Math.sin(phase) * 0.65;
            entry.rig.rightLeg.rotation.x = -Math.sin(phase) * 0.65;
            entry.rig.leftArm.rotation.x = -Math.sin(phase) * 0.45;
            if (entry.rig.cape) entry.rig.cape.rotation.x = 0.25 + Math.abs(Math.sin(phase)) * 0.2;
          } else {
            entry.rig.leftLeg.rotation.x = THREE.MathUtils.damp(entry.rig.leftLeg.rotation.x, 0, 12, delta);
            entry.rig.rightLeg.rotation.x = THREE.MathUtils.damp(entry.rig.rightLeg.rotation.x, 0, 12, delta);
            entry.rig.leftArm.rotation.x = THREE.MathUtils.damp(entry.rig.leftArm.rotation.x, 0, 12, delta);
          }
        }

        // Sync Combat Pet Companion Rig
        if (p.activePetId && !p.dead && sameRealm) {
          let petEntry = petRigs.get(p.id);
          if (!petEntry || petEntry.petId !== p.activePetId) {
            if (petEntry) scene.remove(petEntry.rig.root);
            const pRig = buildPetRig(p.activePetId);
            scene.add(pRig.root);
            petEntry = { rig: pRig, petId: p.activePetId, x: entry.x + 1.4, y: entry.y, z: entry.z - 1.2 };
            petRigs.set(p.id, petEntry);
          }
          const goalX = entry.x + Math.cos(entry.rotY + 2.2) * 1.65;
          const goalZ = entry.z + Math.sin(entry.rotY + 2.2) * 1.65;
          const goalY = groundHeightAt(goalX, goalZ);
          petEntry.x = THREE.MathUtils.damp(petEntry.x, goalX, 6, delta);
          petEntry.y = THREE.MathUtils.damp(petEntry.y, goalY, 8, delta);
          petEntry.z = THREE.MathUtils.damp(petEntry.z, goalZ, 6, delta);
          petEntry.rig.root.visible = true;
          petEntry.rig.root.position.set(petEntry.x, petEntry.y, petEntry.z);
          petEntry.rig.root.rotation.y = Math.atan2(goalX - petEntry.x + Math.sin(entry.rotY) * 0.2, goalZ - petEntry.z + Math.cos(entry.rotY) * 0.2);
          petEntry.rig.bodyGroup.position.y = Math.sin(elapsed * 4.2 + p.x) * 0.14;
          if (petEntry.rig.wingL && petEntry.rig.wingR) {
            const pFlap = Math.sin(elapsed * 10) * 0.38;
            petEntry.rig.wingL.rotation.z = pFlap;
            petEntry.rig.wingR.rotation.z = -pFlap;
          }
          if (petEntry.rig.halo) {
            petEntry.rig.halo.rotation.x = elapsed * 2.2;
            petEntry.rig.halo.rotation.y = elapsed * 1.8;
          }
        } else {
          const existingPet = petRigs.get(p.id);
          if (existingPet) existingPet.rig.root.visible = false;
        }

        const hasShield = Boolean(p.shieldUntil && p.shieldUntil > Date.now());
        if (entry.rig.auraRing) {
          entry.rig.auraRing.visible = p.id === curSelfId || hasShield;
          const auraMat = entry.rig.auraRing.material as THREE.MeshBasicMaterial;
          if (hasShield) {
            auraMat.color.setHex(0xfbbf24);
            auraMat.opacity = 0.85;
            entry.rig.auraRing.scale.setScalar(1.22 + Math.sin(elapsed * 6) * 0.08);
          } else {
            auraMat.color.setStyle(HERO_CLASSES[p.heroClass].accentHex);
            auraMat.opacity = 0.65;
            entry.rig.auraRing.scale.setScalar(1);
          }
        }

        const swingAge = Date.now() - p.lastSkillAt;
        const lastSkill = SKILL_BY_ID[p.equippedSkills[(p.lastSkillSlot || 1) - 1]];
        const isMeleeAnim =
          !lastSkill ||
          lastSkill.kind === 'melee' ||
          lastSkill.kind === 'lifesteal' ||
          lastSkill.kind === 'crit_strike' ||
          lastSkill.id === 'whirlwind';
        if (swingAge < 260) {
          entry.rig.rightArm.rotation.x = -1.5 + Math.sin(elapsed * 28) * 0.6;
          if (p.heroClass === 'assassin') {
            entry.rig.leftArm.rotation.x = -1.4 - Math.sin(elapsed * 28) * 0.6;
          }
          if (entry.rig.slashArc && isMeleeAnim) {
            entry.rig.slashArc.visible = true;
            entry.rig.slashArc.rotation.z = -0.6 + (swingAge / 260) * 1.4;
            (entry.rig.slashArc.material as THREE.MeshBasicMaterial).opacity =
              (1 - swingAge / 260) * 0.85;
          }
        } else {
          entry.rig.rightArm.rotation.x = THREE.MathUtils.damp(entry.rig.rightArm.rotation.x, 0, 12, delta);
          if (entry.rig.slashArc) entry.rig.slashArc.visible = false;
        }
      }

      for (const [id, entry] of playerRigs.entries()) {
        if (!activePlayerIds.has(id)) {
          scene.remove(entry.rig.root);
          playerRigs.delete(id);
          const mr = mountRigs.get(id);
          if (mr) {
            scene.remove(mr.rig.root);
            mountRigs.delete(id);
          }
          const pr = petRigs.get(id);
          if (pr) {
            scene.remove(pr.rig.root);
            petRigs.delete(id);
          }
        }
      }

      // Sync Mob Rigs (realm + distance culled for 60 FPS performance)
      const activeMobIds = new Set<string>();
      if (!inHouse) {
        for (const m of curMobs) {
          if (m.dead || (m.dungeonId ?? null) !== selfDungeonId) continue;
          const bossMob = Boolean(m.isBoss || isBossKind(m.kind));
          const distFromPlayer = Math.hypot(m.x - cullFocusX, m.z - cullFocusZ);
          const existing = mobRigs.get(m.id);
          const maxKeepDist = bossMob ? 260 : 185;
          const maxSpawnDist = bossMob ? 240 : 165;
          if (distFromPlayer > (existing ? maxKeepDist : maxSpawnDist)) continue;

          activeMobIds.add(m.id);
          let entry = existing;
          if (!entry) {
            const rig = buildMobRig(m.kind);
            const vScale = m.visualScale ?? 1;
            if (vScale !== 1) {
              rig.root.scale.setScalar(vScale);
            }
            if (m.bodyTintHex) {
              const tintCol = new THREE.Color(m.bodyTintHex);
              rig.bodyGroup.traverse((obj) => {
                if ((obj as THREE.Mesh).isMesh) {
                  const mat = (obj as THREE.Mesh).material;
                  if (mat instanceof THREE.MeshStandardMaterial && mat.emissiveIntensity < 0.7) {
                    mat.color.lerp(tintCol, 0.55);
                  }
                }
              });
            }
            scene.add(rig.root);
            entry = {
              rig,
              x: m.x,
              y: m.y,
              z: m.z,
              rotY: m.rotY,
              hitFlash: 0,
              lastHp: m.hp,
              baseScale: vScale,
            };
            mobRigs.set(m.id, entry);
          }

          if (m.hp < entry.lastHp) {
            entry.hitFlash = 0.18;
          }
          entry.lastHp = m.hp;

          const prevX = entry.x;
          const prevZ = entry.z;
          entry.x = THREE.MathUtils.damp(entry.x, m.x, 12, delta);
          entry.y = THREE.MathUtils.damp(entry.y, m.y, 12, delta);
          entry.z = THREE.MathUtils.damp(entry.z, m.z, 12, delta);
          entry.rotY = dampAngle(entry.rotY, m.rotY, 14, delta);

          entry.rig.root.position.set(entry.x, entry.y, entry.z);
          entry.rig.root.rotation.y = entry.rotY;
          entry.rig.root.visible = true;
          if (entry.rig.auraRing) {
            entry.rig.auraRing.visible = m.id === curSelMob;
          }
          if (entry.rig.orbitAccessory) {
            entry.rig.orbitAccessory.rotation.y = elapsed * 2.4;
          }
          if (entry.rig.wingL && entry.rig.wingR) {
            const flap = Math.sin(elapsed * 3.8 + entry.x * 0.2) * 0.28;
            entry.rig.wingL.rotation.z = flap;
            entry.rig.wingR.rotation.z = -flap;
          }
          if (entry.rig.tail) {
            entry.rig.tail.rotation.y = Math.sin(elapsed * 2.6 + entry.z * 0.2) * 0.22;
          }

          const speedNow = Math.hypot(entry.x - prevX, entry.z - prevZ) / Math.max(0.001, delta);
          if (speedNow > 0.25) {
            entry.rig.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.14;
            entry.rig.leftLeg.rotation.x = Math.sin(elapsed * 9) * 0.45;
            entry.rig.rightLeg.rotation.x = -Math.sin(elapsed * 9) * 0.45;
          } else {
            entry.rig.bodyGroup.position.y = Math.sin(elapsed * 2.5 + entry.x) * 0.04;
          }

          if (entry.hitFlash > 0) {
            entry.hitFlash = Math.max(0, entry.hitFlash - delta);
            entry.rig.bodyGroup.scale.setScalar(1.09);
          } else {
            entry.rig.bodyGroup.scale.setScalar(1.0);
          }
        }
      }

      for (const [id, entry] of mobRigs.entries()) {
        if (!activeMobIds.has(id)) {
          scene.remove(entry.rig.root);
          mobRigs.delete(id);
        }
      }

      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.progress += delta * p.speed;
        if (p.progress >= 1) {
          scene.remove(p.mesh);
          p.mesh.geometry.dispose();
          (p.mesh.material as THREE.Material).dispose();
          projectiles.splice(i, 1);
        } else {
          p.mesh.position.lerpVectors(p.start, p.end, p.progress);
          p.mesh.position.y += Math.sin(p.progress * Math.PI) * 0.85;
        }
      }

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.progress += delta * 2.2;
        if (s.progress >= 1) {
          scene.remove(s.mesh);
          s.mesh.geometry.dispose();
          (s.mesh.material as THREE.Material).dispose();
          shockwaves.splice(i, 1);
        } else {
          s.mesh.scale.setScalar(1 + s.progress * s.maxScale);
          (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - s.progress) * 0.85;
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.age += delta;
        if (sp.age >= sp.ttl) {
          scene.remove(sp.mesh);
          (sp.mesh.material as THREE.Material).dispose();
          sparks.splice(i, 1);
        } else {
          sp.vy -= 9.8 * delta;
          sp.mesh.position.x += sp.vx * delta;
          sp.mesh.position.y += sp.vy * delta;
          sp.mesh.position.z += sp.vz * delta;
          (sp.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - sp.age / sp.ttl;
        }
      }

      // Smooth Third-Person Camera, Chunk Streaming, Biome Weather & Stabilized Sun Shadow Tracking
      const selfRig = curSelfId ? playerRigs.get(curSelfId) : null;
      const focusX = selfRig ? selfRig.x : 0;
      const focusY = selfRig ? selfRig.y + 1.5 : 1.5;
      const focusZ = selfRig ? selfRig.z : 5;

      if (!inDungeon && !inHouse) {
        worldHandles.updateWorldChunk(focusX, focusZ);

        // Biome Weather Particles & Dynamic Horizon Fog
        const activeZone = zoneNameAt(focusX, focusZ, null, false);
        let wHex = 0xfef3c7;
        let fHex = 0x5c6d8c;
        let wx = 0.45;
        let wy = 0.22;
        let wz = 0.3;
        let wSize = 0.48;
        let wOpacity = 0.34;
        if (activeZone === 'Örök Tél Felföldje') {
          wHex = 0xe0f2fe;
          fHex = 0x6b84a6;
          wx = 0.6;
          wy = -2.4;
          wz = 0.4;
          wSize = 0.58;
          wOpacity = 0.48;
        } else if (
          activeZone === 'Keleti Tűzmező' ||
          activeZone === 'Sárkánybérc' ||
          activeZone === 'Obszidián Kráter'
        ) {
          wHex = 0xfb923c;
          fHex = 0x614642;
          wx = 0.35;
          wy = 2.0;
          wz = -0.25;
          wSize = 0.52;
          wOpacity = 0.45;
        } else if (
          activeZone === 'Árnyék-liget' ||
          activeZone === 'Káosz-hasadék (Végső Orom)' ||
          activeZone === 'Csillagfény-fennsík' ||
          activeZone === 'Ködös Lápvidék'
        ) {
          wHex = 0xc084fc;
          fHex = 0x46486b;
          wx = 0.25;
          wy = 0.55;
          wz = 0.25;
          wSize = 0.56;
          wOpacity = 0.42;
        } else if (activeZone === 'Napfény-sivatag') {
          wHex = 0xfde68a;
          fHex = 0x7c745c;
          wx = 2.6;
          wy = -0.3;
          wz = 0.7;
          wSize = 0.46;
          wOpacity = 0.36;
        }

        if (scene.fog) {
          _biomeFogColor.setHex(fHex);
          scene.fog.color.lerp(_biomeFogColor, Math.min(1, delta * 2.2));
        }
        if (worldHandles.weatherPoints.visible) {
          _biomeWeatherColor.setHex(wHex);
          worldHandles.weatherMat.color.lerp(_biomeWeatherColor, Math.min(1, delta * 3));
          worldHandles.weatherMat.size = THREE.MathUtils.damp(
            worldHandles.weatherMat.size,
            wSize,
            4,
            delta
          );
          worldHandles.weatherMat.opacity = THREE.MathUtils.damp(
            worldHandles.weatherMat.opacity,
            wOpacity,
            4,
            delta
          );
          worldHandles.weatherPoints.position.set(focusX, Math.max(0, focusY - 2), focusZ);
          const posAttr = worldHandles.weatherPoints.geometry.getAttribute(
            'position'
          ) as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < arr.length; i += 3) {
            arr[i] += wx * delta + Math.sin(elapsed * 1.4 + i) * 0.22 * delta;
            arr[i + 1] += wy * delta;
            arr[i + 2] += wz * delta + Math.cos(elapsed * 1.1 + i) * 0.22 * delta;
            if (arr[i] > 28) arr[i] -= 56;
            else if (arr[i] < -28) arr[i] += 56;
            if (arr[i + 1] > 18) arr[i + 1] -= 18;
            else if (arr[i + 1] < 0) arr[i + 1] += 18;
            if (arr[i + 2] > 28) arr[i + 2] -= 56;
            else if (arr[i + 2] < -28) arr[i + 2] += 56;
          }
          posAttr.needsUpdate = true;
        }
      }

      const snapSunX = Math.round(focusX / 2) * 2;
      const snapSunZ = Math.round(focusZ / 2) * 2;
      sun.target.position.set(snapSunX, 0, snapSunZ);
      sun.position.set(snapSunX + 44, 60, snapSunZ + 32);

      if (!camTargetInitialized) {
        _smoothedCamTarget.set(focusX, focusY, focusZ);
        camTargetInitialized = true;
      } else {
        _smoothedCamTarget.x = THREE.MathUtils.damp(_smoothedCamTarget.x, focusX, 18, delta);
        _smoothedCamTarget.y = THREE.MathUtils.damp(_smoothedCamTarget.y, focusY, 16, delta);
        _smoothedCamTarget.z = THREE.MathUtils.damp(_smoothedCamTarget.z, focusZ, 18, delta);
      }
      _camTarget.copy(_smoothedCamTarget);

      const horiz = Math.cos(camPitch) * camDist;
      const vert = Math.sin(camPitch) * camDist;
      _camDesired.set(
        _smoothedCamTarget.x + Math.sin(camYaw) * horiz,
        _smoothedCamTarget.y + vert,
        _smoothedCamTarget.z + Math.cos(camYaw) * horiz
      );

      if (camera.position.lengthSq() < 0.01) {
        camera.position.copy(_camDesired);
      } else {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, 12, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, 12, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, 12, delta);
      }
      const targetFov = dashTimer > 0 ? 57 : 52;
      if (Math.abs(camera.fov - targetFov) > 0.01) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 14, delta);
        camera.updateProjectionMatrix();
      }
      camera.lookAt(_camTarget);

      for (let i = activeFloaters.length - 1; i >= 0; i--) {
        const f = activeFloaters[i];
        f.age += delta;
        f.worldPos.y += delta * 1.45;
        if (f.age >= f.ttl) {
          activeFloaters.splice(i, 1);
        }
      }

      if (composer && !isSoftwareGl && curSettings.graphics.quality === 'high') {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      const nowMs = performance.now();
      if (nowMs - lastHudSyncAt >= 100) {
        lastHudSyncAt = nowMs;
        const w = renderer.domElement.clientWidth || window.innerWidth;
        const h = renderer.domElement.clientHeight || window.innerHeight;
        const nextLabels: ProjectedLabel[] = [];

        for (const p of curPlayers) {
          if (p.dead) continue;
          if (Boolean(p.inHouse) !== inHouse || (p.activeDungeonId ?? null) !== selfDungeonId) continue;
          const r = playerRigs.get(p.id);
          if (!r) continue;
          const extraMountH = p.mounted ? 1.35 : 0;
          _projVec.set(r.x, r.y + 2.75 + extraMountH, r.z).project(camera);
          if (_projVec.z > 1) continue;
          nextLabels.push({
            id: p.id,
            x: ((_projVec.x + 1) / 2) * w,
            y: (-(_projVec.y - 1) / 2) * h,
            name: p.name,
            sub: `Lv.${p.level}`,
            hpPct: p.hp / Math.max(1, p.maxHp),
            isPlayer: true,
            isSelf: p.id === curSelfId,
          });
        }

        const mobLabelCandidates: { m: NetMob; r: { x: number; y: number; z: number }; dist: number; bossMob: boolean }[] = [];
        for (const m of curMobs) {
          if (m.dead || inHouse) continue;
          if ((m.dungeonId ?? null) !== selfDungeonId) continue;
          const r = mobRigs.get(m.id);
          if (!r) continue;
          const bossMob = Boolean(m.isBoss || isBossKind(m.kind));
          const dist = Math.hypot(r.x - focusX, r.z - focusZ);
          if (dist > (bossMob ? 72 : 38) && m.id !== curSelMob) continue;
          mobLabelCandidates.push({ m, r, dist, bossMob });
        }
        mobLabelCandidates.sort((a, b) => {
          if (a.m.id === curSelMob) return -1;
          if (b.m.id === curSelMob) return 1;
          if (a.bossMob !== b.bossMob) return a.bossMob ? -1 : 1;
          return a.dist - b.dist;
        });
        for (const { m, r, bossMob } of mobLabelCandidates.slice(0, 16)) {
          const heightOffset = (bossMob ? 5.3 : 2.38) * (m.visualScale ?? 1);
          _projVec.set(r.x, r.y + heightOffset, r.z).project(camera);
          if (_projVec.z > 1) continue;
          nextLabels.push({
            id: m.id,
            x: ((_projVec.x + 1) / 2) * w,
            y: (-(_projVec.y - 1) / 2) * h,
            name: m.name,
            sub: `Lv.${m.level}`,
            hpPct: m.hp / Math.max(1, m.maxHp),
            isBoss: bossMob,
            isSelected: m.id === curSelMob,
          });
        }

        const nextFloaters: FloatingCombatText[] = [];
        for (const f of activeFloaters) {
          _projVec.copy(f.worldPos).project(camera);
          if (_projVec.z > 1) continue;
          nextFloaters.push({
            id: f.id,
            x: ((_projVec.x + 1) / 2) * w,
            y: (-(_projVec.y - 1) / 2) * h,
            text: f.text,
            color: f.color,
            opacity: Math.max(0, 1 - f.age / f.ttl),
          });
        }

        if (nextLabels.length > 0 || hadLabels) {
          hadLabels = nextLabels.length > 0;
          setLabels(nextLabels);
        }
        if (nextFloaters.length > 0 || hadFloaters) {
          hadFloaters = nextFloaters.length > 0;
          setFloaters(nextFloaters);
        }
      }

      frameId = requestAnimationFrame(tick);
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [joystickRef]);

  return (
    <div className="relative h-full w-full overflow-hidden select-none touch-none">
      <div ref={mountRef} className="h-full w-full cursor-crosshair touch-none" />

      {/* Projected 3D Nameplates & HP Bars */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {labels.map((lbl) => (
          <div
            key={lbl.id}
            style={{
              transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -100%)`,
            }}
            className="absolute left-0 top-0 flex flex-col items-center whitespace-nowrap"
          >
            <div
              className={`px-2 py-0.5 rounded text-[11px] font-semibold tracking-tight ${
                lbl.isSelf
                  ? 'bg-slate-950/80 text-sky-300'
                  : lbl.isPlayer
                  ? 'bg-slate-950/75 text-emerald-300'
                  : lbl.isBoss
                  ? 'bg-red-950/90 text-amber-300 border border-amber-400/40'
                  : lbl.isSelected
                  ? 'bg-slate-950/85 text-amber-200'
                  : 'bg-slate-950/65 text-slate-100'
              }`}
            >
              {lbl.name}
              {lbl.sub && <span className="ml-1 opacity-75">{lbl.sub}</span>}
            </div>
            <div className="mt-0.5 h-1.5 w-16 overflow-hidden rounded-full bg-black/70">
              <div
                className={`h-full transition-[width] duration-150 ${
                  lbl.isPlayer ? 'bg-emerald-400' : lbl.isBoss ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, lbl.hpPct * 100))}%` }}
              />
            </div>
          </div>
        ))}

        {floaters.map((f) => (
          <div
            key={f.id}
            style={{
              transform: `translate3d(${f.x}px, ${f.y}px, 0) translate(-50%, -50%)`,
              color: f.color,
              opacity: f.opacity,
            }}
            className="absolute left-0 top-0 font-mono text-sm font-bold drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] whitespace-nowrap"
          >
            {f.text}
          </div>
        ))}
      </div>

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/90 text-white p-6 text-center">
          <div>
            <p className="text-lg font-semibold">WebGL megjelenítési szünet</p>
            <p className="mt-1 text-sm text-slate-300">
              A grafikus kontextus helyreállítása folyamatban...
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export const WorldCanvas = React.memo(WorldCanvasInner);
