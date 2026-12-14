/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CharacterSelectScreen } from './components/CharacterSelectScreen';
import { MmoHud } from './components/MmoHud';
import type { ActiveDrawer } from './components/MmoHud';
import { WorldCanvas } from './components/WorldCanvas';
import type {
  CombatCommand,
  JoystickInput,
  NearbyInteractable,
} from './components/WorldCanvas';
import { useMmoClient } from './hooks/useMmoClient';
import { zoneNameAt } from './shared/worldData';
import type { HeroClassId, SavedHeroProfile } from './shared/worldData';
import { configureAudio } from './game/audio';
import {
  DEFAULT_GAME_SETTINGS,
  loadGameSettings,
  saveGameSettings,
} from './shared/settings';
import type { GameSettings, KeybindAction } from './shared/settings';

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [capturingAction, setCapturingAction] = useState<KeybindAction | null>(null);
  const [selectedMobId, setSelectedMobId] = useState<string | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>(null);
  const [nearbyTarget, setNearbyTarget] = useState<NearbyInteractable>(null);
  const [activeShrineId, setActiveShrineId] = useState<string | null>(null);
  const [pendingSkillCmd, setPendingSkillCmd] = useState<CombatCommand | null>(null);
  const [targetNearestTrigger, setTargetNearestTrigger] = useState(0);
  const [dashTrigger, setDashTrigger] = useState(0);
  const [dashCooldownEnd, setDashCooldownEnd] = useState(0);
  const [comboState, setComboState] = useState<{ count: number; expiresAt: number } | null>(null);
  const [zoneBanner, setZoneBanner] = useState<{ name: string; at: number } | null>(null);
  const [showTouchControls, setShowTouchControls] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 1024;
  });

  useEffect(() => {
    configureAudio(settings.audio);
    saveGameSettings(settings);
  }, [settings]);

  const handleUpdateSettings = useCallback((updater: (prev: GameSettings) => GameSettings) => {
    setSettings((prev) => updater(prev));
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(structuredClone(DEFAULT_GAME_SETTINGS));
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      audio: { ...prev.audio, muted: !prev.audio.muted },
    }));
  }, []);

  const cmdSeqRef = useRef(0);
  const joystickRef = useRef<JoystickInput>({ dx: 0, dy: 0 });
  const lastZoneRef = useRef<string | null>(null);

  const client = useMmoClient(settings.audio.muted);

  const selfPlayer = useMemo(
    () => client.players.find((p) => p.id === client.selfId) ?? null,
    [client.players, client.selfId]
  );

  const selectedMob = useMemo(
    () =>
      client.mobs.find(
        (m) =>
          m.id === selectedMobId &&
          !m.dead &&
          (m.dungeonId ?? null) === (selfPlayer?.activeDungeonId ?? null)
      ) ?? null,
    [client.mobs, selectedMobId, selfPlayer?.activeDungeonId]
  );

  // Track active combat combo from self damage events
  useEffect(() => {
    if (!client.selfId || client.combatEvents.length === 0) return;
    let hits = 0;
    for (const evt of client.combatEvents) {
      if (evt.kind === 'damage' && evt.sourceId === client.selfId) {
        hits += 1;
      }
    }
    if (hits > 0) {
      const nowMs = Date.now();
      setComboState((prev) => {
        const base = prev && prev.expiresAt > nowMs ? prev.count : 0;
        return { count: base + hits, expiresAt: nowMs + 4500 };
      });
    }
  }, [client.combatEvents, client.selfId]);

  useEffect(() => {
    if (!comboState) return;
    const ms = Math.max(50, comboState.expiresAt - Date.now());
    const id = window.setTimeout(() => setComboState(null), ms);
    return () => window.clearTimeout(id);
  }, [comboState]);

  // Track Zone / Realm transitions for discovery banner
  const currentZoneName = selfPlayer
    ? zoneNameAt(selfPlayer.x, selfPlayer.z, selfPlayer.activeDungeonId, selfPlayer.inHouse)
    : null;

  useEffect(() => {
    if (!currentZoneName) {
      lastZoneRef.current = null;
      return;
    }
    if (lastZoneRef.current === null) {
      lastZoneRef.current = currentZoneName;
      return;
    }
    if (lastZoneRef.current !== currentZoneName) {
      lastZoneRef.current = currentZoneName;
      setZoneBanner({ name: currentZoneName, at: Date.now() });
    }
  }, [currentZoneName]);

  useEffect(() => {
    if (!zoneBanner) return;
    const id = window.setTimeout(() => setZoneBanner(null), 2700);
    return () => window.clearTimeout(id);
  }, [zoneBanner]);

  const handleEnterRealm = (
    name: string,
    heroClass: HeroClassId,
    initialSkills: [string, string, string, string],
    saveId?: string,
    savedProfile?: SavedHeroProfile
  ) => {
    client.connect(name, heroClass, initialSkills, saveId, savedProfile);
  };

  const handleRequestSkill = useCallback((slot: 1 | 2 | 3 | 4) => {
    cmdSeqRef.current += 1;
    setPendingSkillCmd({ seq: cmdSeqRef.current, slot });
  }, []);

  const handleCastSkillFromWorld = useCallback(
    (slot: 1 | 2 | 3 | 4, targetMobId?: string) => {
      client.castSkill(slot, targetMobId ?? selectedMobId ?? undefined);
    },
    [client.castSkill, selectedMobId]
  );

  const handleTargetNearest = useCallback(() => {
    setTargetNearestTrigger((n) => n + 1);
  }, []);

  const handleRequestDash = useCallback(() => {
    setDashTrigger((n) => n + 1);
  }, []);

  const handleDashCooldown = useCallback((endMs: number) => {
    setDashCooldownEnd(endMs);
  }, []);

  const handleToggleTouchControls = useCallback(() => {
    setShowTouchControls((v) => !v);
  }, []);

  const handleClearTarget = useCallback(() => {
    setSelectedMobId(null);
  }, []);

  const handleOpenInteractable = useCallback(
    (target: Exclude<NearbyInteractable, null>) => {
      if (target.kind === 'elder') {
        setActiveDrawer('quests');
      } else if (target.kind === 'smith') {
        setActiveDrawer('gear');
      } else if (target.kind === 'portal') {
        setActiveDrawer('portal');
      } else if (target.kind === 'dungeon_gate') {
        setActiveDrawer('dungeons');
      } else if (target.kind === 'dungeon_exit') {
        client.exitDungeon();
      } else if (target.kind === 'house_gate') {
        client.enterHouse();
      } else if (target.kind === 'house_exit') {
        client.exitHouse();
      } else if (target.kind === 'resource') {
        client.gatherNode(target.nodeId);
      } else if (target.kind === 'shrine') {
        setActiveShrineId(target.shrineId);
        setActiveDrawer('shrine');
      }
    },
    [client.exitDungeon, client.enterHouse, client.exitHouse, client.gatherNode]
  );

  if (!client.joined || !selfPlayer) {
    return <CharacterSelectScreen onEnterRealm={handleEnterRealm} />;
  }

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#090D16] touch-none">
      <WorldCanvas
        selfId={client.selfId}
        players={client.players}
        mobs={client.mobs}
        resourceNodes={client.resourceNodes}
        liveWorldRef={client.liveWorldRef}
        selectedMobId={selectedMob?.id ?? null}
        cooldownEnds={client.cooldownEnds}
        settings={settings}
        capturingKeybind={capturingAction !== null}
        combatEvents={client.combatEvents}
        pendingSkillCmd={pendingSkillCmd}
        targetNearestTrigger={targetNearestTrigger}
        dashTrigger={dashTrigger}
        joystickRef={joystickRef}
        onMoveSelf={client.sendMove}
        onSelectMob={setSelectedMobId}
        onCastSkill={handleCastSkillFromWorld}
        onDashCooldown={handleDashCooldown}
        onOpenInteractable={handleOpenInteractable}
        onNearbyChange={setNearbyTarget}
      />

      <MmoHud
        selfPlayer={selfPlayer}
        players={client.players}
        mobs={client.mobs}
        shrines={client.shrines}
        selectedMob={selectedMob}
        nearbyTarget={nearbyTarget}
        activeShrineId={activeShrineId}
        chat={client.chat}
        cooldownEnds={client.cooldownEnds}
        dashCooldownEnd={dashCooldownEnd}
        comboState={comboState}
        zoneBanner={zoneBanner}
        lastGachaResults={client.lastGachaResults}
        lastSavedAt={client.lastSavedAt}
        adminFeedback={client.adminFeedback}
        latestMilestone={client.latestMilestone}
        muted={settings.audio.muted}
        connected={client.connected}
        activeDrawer={activeDrawer}
        showTouchControls={showTouchControls}
        joystickRef={joystickRef}
        settings={settings}
        capturingAction={capturingAction}
        onSetCapturingAction={setCapturingAction}
        onUpdateSettings={handleUpdateSettings}
        onResetSettings={handleResetSettings}
        onToggleMute={handleToggleMute}
        onToggleTouchControls={handleToggleTouchControls}
        onSetDrawer={setActiveDrawer}
        onOpenInteractable={handleOpenInteractable}
        onRequestSkill={handleRequestSkill}
        onRequestDash={handleRequestDash}
        onTargetNearest={handleTargetNearest}
        onEquipSkill={client.equipSkill}
        onUpgradeSkill={client.upgradeSkill}
        onUpgradeSkillNode={client.upgradeSkillNode}
        onResetSkillTree={client.resetSkillTree}
        onUsePotion={client.usePotion}
        onClaimQuest={client.claimQuest}
        onClaimStory={client.claimStory}
        onUpgradeWeapon={client.upgradeWeapon}
        onBuyGear={client.buyGear}
        onEquipGear={client.equipGear}
        onEnhanceGear={client.enhanceGear}
        onSellGear={client.sellGear}
        onPullGacha={client.pullGacha}
        onClearGachaResults={client.clearGachaResults}
        onBuyPotion={client.buyPotion}
        onSummonBoss={client.summonBoss}
        onTeleport={client.teleport}
        onEnterDungeon={client.enterDungeon}
        onExitDungeon={client.exitDungeon}
        onBuyMount={client.buyMount}
        onToggleMount={client.toggleMount}
        onBuyPet={client.buyPet}
        onEquipPet={client.equipPet}
        onCraftRecipe={client.craftRecipe}
        onEnterHouse={client.enterHouse}
        onExitHouse={client.exitHouse}
        onUpgradeHouse={client.upgradeHouse}
        onUpgradeFacility={client.upgradeFacility}
        onSaveNow={client.saveNow}
        onAuthAdmin={client.authAdmin}
        onSendAdminCommand={client.sendAdminCommand}
        onClearAdminFeedback={client.clearAdminFeedback}
        onClearMilestone={client.clearMilestone}
        onRespawn={client.respawn}
        onSendChat={client.sendChat}
        onClearTarget={handleClearTarget}
      />
    </div>
  );
}
