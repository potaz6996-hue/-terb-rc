import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeEquippedGearTotals,
  computeSkillTreeBonuses,
  getScaledSkillStats,
  SKILL_BY_ID,
} from '../shared/worldData';
import type {
  AdminCommand,
  ChatEntry,
  ClientMessage,
  CombatEvent,
  FacilityId,
  GachaPullEntry,
  HeroClassId,
  NetMob,
  NetPlayer,
  NetResourceNode,
  NetShrineState,
  SavedHeroProfile,
  ServerMessage,
} from '../shared/worldData';
import { upsertLocalSave } from '../shared/localSaves';
import {
  playLevelUpFanfare,
  playLootSound,
  playMountSound,
  playSkillSound,
} from '../game/audio';

export interface LiveWorldSnapshot {
  players: NetPlayer[];
  mobs: NetMob[];
  resourceNodes: NetResourceNode[];
}

export function useMmoClient(muted: boolean) {
  const [connected, setConnected] = useState(false);
  const [joined, setJoined] = useState(false);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [players, setPlayers] = useState<NetPlayer[]>([]);
  const [mobs, setMobs] = useState<NetMob[]>([]);
  const [shrines, setShrines] = useState<NetShrineState[]>([]);
  const [resourceNodes, setResourceNodes] = useState<NetResourceNode[]>([]);
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [combatEvents, setCombatEvents] = useState<CombatEvent[]>([]);
  const [cooldownEnds, setCooldownEnds] = useState<Record<number, number>>({});
  const [lastGachaResults, setLastGachaResults] = useState<GachaPullEntry[] | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{
    ok: boolean;
    message: string;
    at: number;
  } | null>(null);
  const [latestMilestone, setLatestMilestone] = useState<{
    level: number;
    summary: string;
    at: number;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const joinInfoRef = useRef<{
    name: string;
    heroClass: HeroClassId;
    initialSkills?: [string, string, string, string];
    saveId?: string;
    savedProfile?: SavedHeroProfile;
  } | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const selfIdRef = useRef<string | null>(null);
  selfIdRef.current = selfId;
  const playersRef = useRef<NetPlayer[]>([]);
  playersRef.current = players;
  const liveWorldRef = useRef<LiveWorldSnapshot>({
    players: [],
    mobs: [],
    resourceNodes: [],
  });
  const lastHudCommitAtRef = useRef(0);
  const lastCommittedSelfKeyRef = useRef('');

  const send = useCallback((msg: ClientMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const connect = useCallback(
    (
      name: string,
      heroClass: HeroClassId,
      initialSkills?: [string, string, string, string],
      saveId?: string,
      savedProfile?: SavedHeroProfile
    ) => {
      joinInfoRef.current = { name, heroClass, initialSkills, saveId, savedProfile };
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        const info = joinInfoRef.current;
        ws.send(
          JSON.stringify({
            type: 'player:join',
            name: info?.name ?? name,
            heroClass: info?.heroClass ?? heroClass,
            initialSkills: info?.initialSkills ?? initialSkills,
            saveId: info?.saveId ?? saveId,
            savedProfile: info?.savedProfile ?? savedProfile,
          })
        );
      };

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }

        if (msg.type === 'world:welcome') {
          liveWorldRef.current = {
            players: msg.players,
            mobs: msg.mobs,
            resourceNodes: msg.resourceNodes ?? [],
          };
          lastHudCommitAtRef.current = performance.now();
          setSelfId(msg.selfId);
          setPlayers(msg.players);
          setMobs(msg.mobs);
          setShrines(msg.shrines);
          setResourceNodes(msg.resourceNodes ?? []);
          setChat(msg.chat);
          setJoined(true);
        } else if (msg.type === 'world:tick') {
          liveWorldRef.current.players = msg.players;
          liveWorldRef.current.mobs = msg.mobs;
          if (msg.resourceNodes) {
            liveWorldRef.current.resourceNodes = msg.resourceNodes;
          }

          const nowMs = performance.now();
          const me = msg.players.find((p) => p.id === selfIdRef.current);
          const selfKey = me
            ? `${me.dead}-${me.level}-${me.mounted}-${me.activeMountId ?? ''}-${me.activeDungeonId ?? ''}-${me.inHouse}-${me.gold}-${me.gachaTickets}-${me.skillPoints}-${me.gearInventory.length}-${me.storyChapterIndex}-${me.claimedQuests.length}`
            : '';
          const criticalChanged = selfKey !== lastCommittedSelfKeyRef.current;
          if (criticalChanged || nowMs - lastHudCommitAtRef.current >= 240) {
            lastHudCommitAtRef.current = nowMs;
            lastCommittedSelfKeyRef.current = selfKey;
            setPlayers(msg.players);
            setMobs(msg.mobs);
            setShrines(msg.shrines);
            if (msg.resourceNodes) {
              setResourceNodes(msg.resourceNodes);
            }
          }
        } else if (msg.type === 'combat:event') {
          setCombatEvents([msg.event]);
          if (
            (msg.event.kind === 'levelup' && msg.event.sourceId === selfIdRef.current) ||
            msg.event.kind === 'summon'
          ) {
            playLevelUpFanfare(mutedRef.current);
          } else if (
            msg.event.kind === 'loot' &&
            msg.event.sourceId === selfIdRef.current &&
            !msg.event.id.startsWith('mnt-')
          ) {
            playLootSound(mutedRef.current);
          } else if (
            msg.event.kind === 'skill' &&
            msg.event.sourceId === selfIdRef.current &&
            msg.event.heroClass &&
            msg.event.skillSlot
          ) {
            playSkillSound(
              msg.event.heroClass,
              msg.event.skillSlot,
              mutedRef.current,
              msg.event.skillId
            );
          }
        } else if (msg.type === 'chat:message') {
          setChat((prev) => [...prev.slice(-39), msg.entry]);
        } else if (msg.type === 'gacha:result') {
          setLastGachaResults(msg.entries);
          playLevelUpFanfare(mutedRef.current);
        } else if (msg.type === 'milestone:reward') {
          setLatestMilestone({ level: msg.level, summary: msg.summary, at: Date.now() });
          playLevelUpFanfare(mutedRef.current);
        } else if (msg.type === 'save:confirmed') {
          upsertLocalSave(msg.profile);
          setLastSavedAt(msg.profile.savedAt);
          if (joinInfoRef.current) {
            joinInfoRef.current = {
              ...joinInfoRef.current,
              saveId: msg.profile.saveId,
              savedProfile: msg.profile,
            };
          }
        } else if (msg.type === 'admin:result') {
          setAdminFeedback({ ok: msg.ok, message: msg.message, at: Date.now() });
        }
      };

      ws.onclose = () => {
        setConnected(false);
      };
    },
    []
  );

  // Reconnect if dropped while joined
  useEffect(() => {
    if (!joined || connected || !joinInfoRef.current) return;
    const id = window.setTimeout(() => {
      if (joinInfoRef.current) {
        connect(
          joinInfoRef.current.name,
          joinInfoRef.current.heroClass,
          joinInfoRef.current.initialSkills,
          joinInfoRef.current.saveId,
          joinInfoRef.current.savedProfile
        );
      }
    }, 2200);
    return () => window.clearTimeout(id);
  }, [joined, connected, connect]);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const sendMove = useCallback(
    (x: number, z: number, rotY: number) => {
      send({ type: 'player:move', x, z, rotY });
    },
    [send]
  );

  const castSkill = useCallback(
    (slot: 1 | 2 | 3 | 4, targetMobId?: string) => {
      const self = playersRef.current.find((p) => p.id === selfIdRef.current);
      if (!self || self.dead) return;
      const skillId = self.equippedSkills[slot - 1];
      const skill = SKILL_BY_ID[skillId];
      if (!skill) return;

      const scaled = getScaledSkillStats(skill, self.skillLevels[skill.id] ?? 1);
      const treeB = computeSkillTreeBonuses(self.skillTreeRanks);
      const gearTot = computeEquippedGearTotals(self.gearInventory, self.equippedGear);
      const houseCdr = (self.housing?.facilities?.aether_well || 0) * 0.025;
      const totalCdr = Math.min(
        0.65,
        treeB.cdrPct + houseCdr + (gearTot.activeAbilities.includes('chrono_cdr') ? 0.2 : 0)
      );
      const cdMs = Math.max(450, Math.round(scaled.cooldownSec * 1000 * (1 - totalCdr)));

      const now = Date.now();
      setCooldownEnds((prev) => {
        if ((prev[slot] || 0) > now) return prev;
        if (!self.godMode && self.mp < scaled.manaCost) return prev;
        send({ type: 'player:skill', slot, targetMobId });
        if (skill.kind === 'heal' || skill.kind === 'buff') {
          playSkillSound(self.heroClass, slot, mutedRef.current, skill.id);
        }
        return { ...prev, [slot]: now + cdMs };
      });
    },
    [send]
  );

  const equipSkill = useCallback(
    (slot: 1 | 2 | 3 | 4, skillId: string) => {
      send({ type: 'player:equip_skill', slot, skillId });
    },
    [send]
  );

  const upgradeSkill = useCallback(
    (skillId: string) => {
      send({ type: 'player:upgrade_skill', skillId });
    },
    [send]
  );

  const upgradeSkillNode = useCallback(
    (nodeId: string) => {
      send({ type: 'player:upgrade_skill_node', nodeId });
    },
    [send]
  );

  const resetSkillTree = useCallback(() => {
    send({ type: 'player:reset_skill_tree' });
  }, [send]);

  const usePotion = useCallback(
    (kind: 'hp' | 'mp') => {
      send({ type: 'player:potion', kind });
    },
    [send]
  );

  const claimQuest = useCallback(
    (questId: string) => {
      send({ type: 'player:quest_claim', questId });
    },
    [send]
  );

  const claimStory = useCallback(() => {
    send({ type: 'player:story_claim' });
  }, [send]);

  const upgradeWeapon = useCallback(() => {
    send({ type: 'player:upgrade_weapon' });
  }, [send]);

  const buyGear = useCallback(
    (templateId: string) => {
      send({ type: 'player:buy_gear', templateId });
    },
    [send]
  );

  const equipGear = useCallback(
    (uid: string) => {
      send({ type: 'player:equip_gear', uid });
    },
    [send]
  );

  const enhanceGear = useCallback(
    (uid: string) => {
      send({ type: 'player:enhance_gear', uid });
    },
    [send]
  );

  const sellGear = useCallback(
    (uid: string) => {
      send({ type: 'player:sell_gear', uid });
    },
    [send]
  );

  const pullGacha = useCallback(
    (count: 1 | 10) => {
      send({ type: 'player:gacha_pull', count });
    },
    [send]
  );

  const clearGachaResults = useCallback(() => {
    setLastGachaResults(null);
  }, []);

  const buyPotion = useCallback(
    (kind: 'hp' | 'mp') => {
      send({ type: 'player:buy_potion', kind });
    },
    [send]
  );

  const summonBoss = useCallback(
    (shrineId: string, bossId: string) => {
      send({ type: 'player:summon_boss', shrineId, bossId });
    },
    [send]
  );

  const teleport = useCallback(
    (destinationId: string) => {
      send({ type: 'player:teleport', destinationId });
    },
    [send]
  );

  const respawn = useCallback(() => {
    send({ type: 'player:respawn' });
  }, [send]);

  const sendChat = useCallback(
    (text: string) => {
      send({ type: 'chat:send', text });
    },
    [send]
  );

  const enterDungeon = useCallback(
    (dungeonId: string) => {
      send({ type: 'player:enter_dungeon', dungeonId });
    },
    [send]
  );

  const exitDungeon = useCallback(() => {
    send({ type: 'player:exit_dungeon' });
  }, [send]);

  const buyMount = useCallback(
    (mountId: string) => {
      send({ type: 'player:buy_mount', mountId });
    },
    [send]
  );

  const toggleMount = useCallback(
    (mountId?: string) => {
      let nextMountedState: boolean | null = null;
      const updateList = (list: NetPlayer[]) =>
        list.map((p) => {
          if (p.id !== selfIdRef.current) return p;
          if (!p.mounted && p.dead) return p;
          if (mountId) {
            if (!p.ownedMounts.includes(mountId)) return p;
            if (p.activeMountId === mountId && p.mounted) {
              nextMountedState = false;
              return { ...p, mounted: false };
            }
            nextMountedState = true;
            return { ...p, activeMountId: mountId, mounted: true };
          }
          const nextMountId = p.activeMountId ?? p.ownedMounts[0] ?? null;
          if (!nextMountId) return p;
          nextMountedState = !p.mounted;
          return { ...p, activeMountId: nextMountId, mounted: !p.mounted };
        });

      liveWorldRef.current.players = updateList(liveWorldRef.current.players);
      setPlayers((prev) => updateList(prev));
      if (nextMountedState !== null) {
        playMountSound(nextMountedState, mutedRef.current);
      }
      send({ type: 'player:toggle_mount', mountId });
    },
    [send]
  );

  const buyPet = useCallback(
    (petId: string) => {
      send({ type: 'player:buy_pet', petId });
    },
    [send]
  );

  const equipPet = useCallback(
    (petId: string | null) => {
      send({ type: 'player:equip_pet', petId });
    },
    [send]
  );

  const craftRecipe = useCallback(
    (recipeId: string) => {
      send({ type: 'player:craft', recipeId });
    },
    [send]
  );

  const gatherNode = useCallback(
    (nodeId: string) => {
      send({ type: 'player:gather_node', nodeId });
    },
    [send]
  );

  const enterHouse = useCallback(() => {
    send({ type: 'player:enter_house' });
  }, [send]);

  const exitHouse = useCallback(() => {
    send({ type: 'player:exit_house' });
  }, [send]);

  const upgradeHouse = useCallback(() => {
    send({ type: 'player:upgrade_house' });
  }, [send]);

  const upgradeFacility = useCallback(
    (facilityId: FacilityId) => {
      send({ type: 'player:upgrade_facility', facilityId });
    },
    [send]
  );

  const saveNow = useCallback(() => {
    send({ type: 'player:save_now' });
  }, [send]);

  const authAdmin = useCallback(
    (code: string) => {
      send({ type: 'admin:auth', code });
    },
    [send]
  );

  const sendAdminCommand = useCallback(
    (cmd: AdminCommand) => {
      send({ type: 'admin:command', cmd });
    },
    [send]
  );

  const clearAdminFeedback = useCallback(() => {
    setAdminFeedback(null);
  }, []);

  const clearMilestone = useCallback(() => {
    setLatestMilestone(null);
  }, []);

  return {
    connected,
    joined,
    selfId,
    players,
    mobs,
    shrines,
    resourceNodes,
    liveWorldRef,
    chat,
    combatEvents,
    cooldownEnds,
    lastGachaResults,
    lastSavedAt,
    adminFeedback,
    latestMilestone,
    connect,
    sendMove,
    castSkill,
    equipSkill,
    upgradeSkill,
    upgradeSkillNode,
    resetSkillTree,
    usePotion,
    claimQuest,
    claimStory,
    upgradeWeapon,
    buyGear,
    equipGear,
    enhanceGear,
    sellGear,
    pullGacha,
    clearGachaResults,
    buyPotion,
    summonBoss,
    teleport,
    respawn,
    sendChat,
    enterDungeon,
    exitDungeon,
    buyMount,
    toggleMount,
    buyPet,
    equipPet,
    craftRecipe,
    gatherNode,
    enterHouse,
    exitHouse,
    upgradeHouse,
    upgradeFacility,
    saveNow,
    authAdmin,
    sendAdminCommand,
    clearAdminFeedback,
    clearMilestone,
  };
}
