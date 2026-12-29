import { useEffect, useRef, useState } from 'react';
import { AdventurerTab } from './components/AdventurerTab.tsx';
import { BottomNav } from './components/BottomNav.tsx';
import { DungeonTab } from './components/DungeonTab.tsx';
import { OfflineModal, SettingsModal } from './components/Modals.tsx';
import { TopHud } from './components/TopHud.tsx';
import { TownScene } from './components/TownScene.tsx';
import { TownTab } from './components/TownTab.tsx';
import { TreasureTab } from './components/TreasureTab.tsx';
import { BUFFS, BUFF_ORDER } from './game/config.ts';
import { retreatDungeon, startDungeonRun } from './game/dungeon.ts';
import {
  autoSelectBestParty,
  buyBuff,
  chopTree,
  createInitialState,
  dismissAdventurer,
  dismissVisitor,
  recruitVisitor,
  simulateOfflineProgress,
  summonVisitor,
  tickGame,
  toggleAutoDispatch,
  toggleFastMode,
  togglePartyMember,
  upgradeFacility,
} from './game/engine.ts';
import {
  getBgmVolume,
  getTownBgmTier,
  isBgmEnabled,
  selectBgmTrack,
  setBgmDesiredState,
  setBgmEnabled,
  setBgmSuspended,
  setBgmVolume,
  stopBgm,
  syncBgmAudioState,
  unlockAndStartBgm,
} from './game/bgm.ts';
import { getBuffCost, getPartyCapacity, getTownScore } from './game/formulas.ts';
import {
  isMuted,
  isSfxEnabled,
  playBossClearFanfare,
  playBuild,
  playChop,
  playClick,
  playDungeonWipeJingle,
  playFirstBuildFanfare,
  playRecruit,
  playTreasure,
  setMuted,
  setSfxEnabled,
  unlockAudioContext,
} from './game/sfx.ts';
import {
  clearStorage,
  exportSaveString,
  importSaveString,
  loadFromStorage,
  saveToStorage,
} from './game/storage.ts';
import type {
  BuffId,
  BuyMode,
  FacilityId,
  GameState,
  OfflineReport,
  TabId,
} from './game/types.ts';

const OVERLAY_TITLES: Record<TabId, string> = {
  town: '建設',
  adventurers: '冒険者',
  dungeon: '無限迷宮',
  treasure: '宝物',
};

function cloneViewState(src: GameState): GameState {
  return {
    ...src,
    resources: { ...src.resources },
    totalEarned: { ...src.totalEarned },
    facilities: { ...src.facilities },
    buffs: { ...src.buffs },
    visitors: [...src.visitors],
    roster: [...src.roster],
    partyIds: [...src.partyIds],
    dungeon: {
      ...src.dungeon,
      units: src.dungeon.units.map((u) => ({ ...u })),
      turnQueue: src.dungeon.turnQueue.map((a) => ({ ...a })),
      activeActor: src.dungeon.activeActor ? { ...src.dungeon.activeActor } : null,
      securedRewards: { ...src.dungeon.securedRewards },
      currentFloorPending: { ...src.dungeon.currentFloorPending },
      logs: [...src.dungeon.logs],
      floatingTexts: [...src.dungeon.floatingTexts],
      currentFloor: src.dungeon.currentFloor
        ? {
            ...src.dungeon.currentFloor,
            rooms: src.dungeon.currentFloor.rooms.map((r) => ({
              ...r,
              enemies: r.enemies.map((e) => ({ ...e })),
            })),
          }
        : null,
    },
    unlocked: {
      resources: { ...src.unlocked.resources },
      facilities: { ...src.unlocked.facilities },
      tabs: { ...src.unlocked.tabs },
      buyModes: src.unlocked.buyModes,
    },
  };
}

export default function App() {
  const initialRef = useRef<{ state: GameState; report: OfflineReport | null } | null>(null);
  if (!initialRef.current) {
    const loaded = loadFromStorage();
    if (loaded) {
      const report = simulateOfflineProgress(loaded, Date.now());
      initialRef.current = { state: loaded, report };
    } else {
      initialRef.current = { state: createInitialState(Date.now()), report: null };
    }
  }

  const stateRef = useRef<GameState>(initialRef.current.state);
  const [view, setView] = useState<GameState>(() => cloneViewState(stateRef.current));
  const [activeOverlay, setActiveOverlay] = useState<TabId | null>(null);
  const [buyMode, setBuyMode] = useState<BuyMode>('1');
  const [muted, setMutedState] = useState<boolean>(() => isMuted());
  const [bgmEnabled, setBgmEnabledState] = useState<boolean>(() => isBgmEnabled());
  const [bgmVolume, setBgmVolumeState] = useState<number>(() => getBgmVolume());
  const [sfxEnabled, setSfxEnabledState] = useState<boolean>(() => isSfxEnabled());
  const [showSettings, setShowSettings] = useState(false);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(
    initialRef.current.report,
  );
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastResultTsRef = useRef<number | null>(
    initialRef.current.state.dungeon.lastResult?.timestamp ?? null,
  );
  const lastTopLogRef = useRef<string>(initialRef.current.state.dungeon.logs[0] ?? '');

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2000);
  };

  const commit = (shouldSave = false) => {
    setView(cloneViewState(stateRef.current));
    if (shouldSave) saveToStorage(stateRef.current);
  };

  // Unlock shared Web Audio context & start BGM on the first user gesture.
  useEffect(() => {
    const handleFirstGesture = () => {
      unlockAudioContext();
      unlockAndStartBgm();
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      stopBgm();
    };
  }, []);

  // Keep desired BGM track (town / dungeon / boss) and town arrangement tier synced.
  const currentRoomType = view.dungeon.currentFloor
    ? view.dungeon.currentFloor.rooms[view.dungeon.currentFloor.currentRoomIndex]?.type ?? null
    : null;
  const currentTownScore = getTownScore(view);
  useEffect(() => {
    setBgmDesiredState(
      selectBgmTrack(activeOverlay, view.dungeon),
      getTownBgmTier(currentTownScore),
    );
  }, [activeOverlay, view.dungeon.status, currentRoomType, currentTownScore]);

  // Play boss-clear fanfare and dungeon-wipe jingle on newly arrived events.
  const topLog = view.dungeon.logs[0] ?? '';
  const latestResultTs = view.dungeon.lastResult?.timestamp ?? null;
  const latestResultOutcome = view.dungeon.lastResult?.outcome ?? null;
  useEffect(() => {
    if (topLog && topLog !== lastTopLogRef.current) {
      if (topLog.includes('BOSS撃破！')) {
        playBossClearFanfare();
      }
      lastTopLogRef.current = topLog;
    }
  }, [topLog]);
  useEffect(() => {
    if (latestResultTs !== null && latestResultTs !== lastResultTsRef.current) {
      if (latestResultOutcome === 'wipe') {
        playDungeonWipeJingle();
      }
      lastResultTsRef.current = latestResultTs;
    }
  }, [latestResultTs, latestResultOutcome]);

  useEffect(() => {
    let lastMs = performance.now();
    let saveAccum = 0;

    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(2.0, Math.max(0.05, (now - lastMs) / 1000));
      lastMs = now;
      tickGame(stateRef.current, dt);
      setView(cloneViewState(stateRef.current));

      saveAccum += dt;
      if (saveAccum >= 5) {
        saveAccum = 0;
        saveToStorage(stateRef.current);
      }
    }, 100);

    const handleBeforeUnload = () => saveToStorage(stateRef.current);
    const handleVisibility = () => {
      const hidden = document.visibilityState === 'hidden';
      setBgmSuspended(hidden);
      if (hidden) {
        saveToStorage(stateRef.current);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibility);
      saveToStorage(stateRef.current);
    };
  }, []);

  const handleChop = (): number => {
    const gained = chopTree(stateRef.current);
    playChop();
    commit(false);
    return gained;
  };

  const handleUpgrade = (id: FacilityId, count: number | 'max') => {
    const prevLv = stateRef.current.facilities[id];
    const res = upgradeFacility(stateRef.current, id, count);
    if (res.ok) {
      if (prevLv === 0) {
        playFirstBuildFanfare();
      } else {
        playBuild();
      }
      commit(true);
      if (id === 'guild') {
        if (stateRef.current.facilities.guild === res.purchased) {
          notify('無限迷宮が解放されました！');
        } else {
          notify(
            `冒険者ギルドLv.${stateRef.current.facilities.guild}！最大${getPartyCapacity(stateRef.current)}人パーティで出撃可能！`,
          );
        }
      } else if (id === 'inn' && stateRef.current.facilities.inn === res.purchased) {
        notify('宿屋が建ち、冒険者がやってきました！');
      }
    }
  };

  const handleSummon = () => {
    const res = summonVisitor(stateRef.current);
    if (res.ok) {
      playRecruit();
      commit(true);
      notify('新しい冒険者が宿屋を訪れました！');
    } else if (res.reason) {
      notify(res.reason);
    }
  };

  const handleRecruit = (visitorId: string, replaceId?: string) => {
    const res = recruitVisitor(stateRef.current, visitorId, replaceId);
    if (res.ok) {
      playRecruit();
      commit(true);
      notify('冒険者を仲間に迎えました！');
    } else if (res.reason) {
      notify(res.reason);
    }
  };

  const handleDismissVisitor = (visitorId: string) => {
    dismissVisitor(stateRef.current, visitorId);
    playClick();
    commit(true);
  };

  const handleDismissAdventurer = (advId: string) => {
    dismissAdventurer(stateRef.current, advId);
    playClick();
    commit(true);
  };

  const handleToggleParty = (advId: string) => {
    const res = togglePartyMember(stateRef.current, advId);
    if (res.ok) {
      playClick();
      commit(true);
    } else if (res.reason) {
      notify(res.reason);
    }
  };

  const handleAutoSelectParty = () => {
    autoSelectBestParty(stateRef.current);
    playClick();
    commit(true);
    notify('戦力の高い順におすすめ編成しました');
  };

  const handleStartDungeon = () => {
    const res = startDungeonRun(stateRef.current);
    if (res.ok) {
      playBuild();
      commit(true);
    } else if (res.reason) {
      notify(res.reason);
    }
  };

  const handleRetreatDungeon = () => {
    retreatDungeon(stateRef.current);
    playClick();
    commit(true);
  };

  const handleToggleFastMode = () => {
    toggleFastMode(stateRef.current);
    playClick();
    commit(true);
  };

  const handleToggleAutoDispatch = () => {
    toggleAutoDispatch(stateRef.current);
    playClick();
    commit(true);
  };

  const handleBuyBuff = (id: BuffId) => {
    const res = buyBuff(stateRef.current, id);
    if (res.ok) {
      playTreasure();
      commit(true);
      if (id === 'offlineBoost' && stateRef.current.buffs.offlineBoost === 1) {
        notify('街に時計塔が建ち、オフライン進行が解放されました！');
      } else if (id === 'capBoost' && stateRef.current.buffs.capBoost === 1) {
        notify('街に倉庫が建ち、資源の保管上限が広がりました！');
      } else if (id === 'fastMode' && stateRef.current.buffs.fastMode === 1) {
        notify('迷宮の「⚡高速モード」が解放されました！');
      } else {
        notify(`「${BUFFS[id].name}」を強化しました！`);
      }
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
    syncBgmAudioState();
    if (!next) {
      unlockAndStartBgm();
    }
  };

  const handleToggleBgm = () => {
    const next = !bgmEnabled;
    setBgmEnabled(next);
    setBgmEnabledState(next);
    if (next && !muted) {
      unlockAndStartBgm();
    }
  };

  const handleChangeBgmVolume = (vol: number) => {
    setBgmVolume(vol);
    setBgmVolumeState(vol);
  };

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    setSfxEnabledState(next);
    if (next && !muted) {
      playClick();
    }
  };

  const handleImport = (encoded: string): boolean => {
    const imported = importSaveString(encoded);
    if (!imported) return false;
    stateRef.current = imported;
    lastResultTsRef.current = imported.dungeon.lastResult?.timestamp ?? null;
    lastTopLogRef.current = imported.dungeon.logs[0] ?? '';
    saveToStorage(stateRef.current);
    setActiveOverlay(null);
    setView(cloneViewState(stateRef.current));
    notify('セーブデータを読み込みました');
    return true;
  };

  const handleReset = () => {
    clearStorage();
    stateRef.current = createInitialState(Date.now());
    lastResultTsRef.current = null;
    lastTopLogRef.current = '';
    saveToStorage(stateRef.current);
    setActiveOverlay(null);
    setView(cloneViewState(stateRef.current));
    notify('最初からやり直しました');
  };

  const hasVisitorAlert = view.visitors.length > 0 && view.roster.length === 0;
  const hasTreasureAlert =
    view.unlocked.tabs.treasure &&
    BUFF_ORDER.some(
      (id) =>
        view.buffs[id] < BUFFS[id].maxLevel &&
        view.resources.treasure >= getBuffCost(id, view.buffs[id]),
    );

  return (
    <div className="app-shell">
      <TopHud
        state={view}
        muted={muted}
        onToggleMute={handleToggleMute}
        onOpenSettings={() => setShowSettings(true)}
        onOpenDungeon={() => setActiveOverlay('dungeon')}
      />

      <main className="town-viewport">
        <TownScene
          state={view}
          onChop={handleChop}
          hasOverlay={activeOverlay !== null}
        />

        {activeOverlay !== null && (
          <div className="overlay-layer">
            <div
              className="overlay-scrim"
              onClick={() => {
                playClick();
                setActiveOverlay(null);
              }}
              aria-label="街画面へ戻る"
            />
            <section
              className="overlay-sheet"
              id={`overlay-${activeOverlay}`}
              role="dialog"
              aria-label={OVERLAY_TITLES[activeOverlay]}
            >
              <div className="overlay-sheet-header">
                <h2 className="overlay-sheet-title">{OVERLAY_TITLES[activeOverlay]}</h2>
                <button
                  type="button"
                  id="overlay-close-btn"
                  className="btn btn-sm"
                  aria-label="閉じる"
                  onClick={() => {
                    playClick();
                    setActiveOverlay(null);
                  }}
                >
                  ×
                </button>
              </div>
              <div className="overlay-sheet-body">
                {activeOverlay === 'town' && (
                  <TownTab
                    state={view}
                    buyMode={buyMode}
                    onChangeBuyMode={setBuyMode}
                    onUpgrade={handleUpgrade}
                  />
                )}
                {activeOverlay === 'adventurers' && (
                  <AdventurerTab
                    state={view}
                    onSummon={handleSummon}
                    onRecruit={handleRecruit}
                    onDismissVisitor={handleDismissVisitor}
                    onDismissAdventurer={handleDismissAdventurer}
                    onToggleParty={handleToggleParty}
                    onAutoSelectParty={handleAutoSelectParty}
                  />
                )}
                {activeOverlay === 'dungeon' && (
                  <DungeonTab
                    state={view}
                    onStart={handleStartDungeon}
                    onRetreat={handleRetreatDungeon}
                    onToggleFastMode={handleToggleFastMode}
                    onToggleAutoDispatch={handleToggleAutoDispatch}
                    onJumpToAdventurers={() => setActiveOverlay('adventurers')}
                  />
                )}
                {activeOverlay === 'treasure' && (
                  <TreasureTab state={view} onBuyBuff={handleBuyBuff} />
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      <BottomNav
        state={view}
        activeTab={activeOverlay}
        onSelect={(tab) => {
          playClick();
          setActiveOverlay((prev) => (prev === tab ? null : tab));
        }}
        hasVisitorAlert={hasVisitorAlert}
        hasTreasureAlert={hasTreasureAlert}
      />

      {offlineReport && (
        <OfflineModal report={offlineReport} onClose={() => setOfflineReport(null)} />
      )}

      {showSettings && (
        <SettingsModal
          exportText={exportSaveString(stateRef.current)}
          bgmEnabled={bgmEnabled}
          bgmVolume={bgmVolume}
          sfxEnabled={sfxEnabled}
          onToggleBgm={handleToggleBgm}
          onChangeBgmVolume={handleChangeBgmVolume}
          onToggleSfx={handleToggleSfx}
          onClose={() => setShowSettings(false)}
          onManualSave={() => {
            saveToStorage(stateRef.current);
            notify('セーブしました！');
          }}
          onImport={handleImport}
          onReset={handleReset}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
