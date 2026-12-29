import { describe, expect, it } from 'vitest';
import { BGM_TRACKS, getTownBgmTier, midiToFreq, selectBgmTrack } from '../bgm.ts';
import { startDungeonRun, stepDungeon } from '../dungeon.ts';
import {
  autoSelectBestParty,
  buyBuff,
  chopTree,
  createInitialState,
  recruitVisitor,
  simulateOfflineProgress,
  tickGame,
  toggleFastMode,
  upgradeFacility,
} from '../engine.ts';
import {
  generateVisitor,
  getAdventurerEffectiveStats,
  getArmorMultiplier,
  getAutoChopIntervalSec,
  getAutoChopYield,
  getBuffCost,
  getChopAmount,
  getExpeditionFoodCost,
  getFacilityCost,
  getLevelStatScale,
  getOfflineCapMinutes,
  getPartyCapacity,
  getProductionRates,
  getResourceCaps,
  getTotalWorkers,
  getTownScore,
  getVisitorLevelRange,
  getWeaponMultiplier,
  rollVisitorLevel,
} from '../formulas.ts';
import { formatNumber, formatRate } from '../format.ts';
import { exportSaveString, importSaveString, mergeSaveWithDefaults } from '../storage.ts';
import {
  GRID_SIZE,
  createTownSim,
  isoToWorld,
  stepTownSim,
  syncTownSimAgents,
  triggerTreeChopEffect,
  worldToIso,
} from '../townSim.ts';

function fixedRng(val = 0.5): () => number {
  return () => val;
}

describe('core game engine rules', () => {
  it('starts with 0 NPC workers, manual-only wood (0/s), 0 offline minutes, and only town tab unlocked', () => {
    const state = createInitialState(1000);
    expect(getTotalWorkers(state)).toBe(0);
    expect(getProductionRates(state).wood).toBe(0);
    expect(getAutoChopIntervalSec(state)).toBe(Number.POSITIVE_INFINITY);
    expect(getOfflineCapMinutes(state)).toBe(0);
    expect(state.unlocked.tabs.town).toBe(true);
    expect(state.unlocked.tabs.adventurers).toBe(false);
    expect(state.unlocked.tabs.dungeon).toBe(false);
    expect(state.unlocked.tabs.treasure).toBe(false);
    expect(state.unlocked.resources.wood).toBe(true);
    expect(state.unlocked.resources.food).toBe(false);

    tickGame(state, 30, fixedRng());
    expect(state.resources.wood).toBe(0);
    expect(state.autoChopCount).toBe(0);

    const gained = chopTree(state);
    expect(gained).toBe(1);
    expect(state.resources.wood).toBe(1);
  });

  it('starts discrete auto-chopping at 10s/chop from cabin Lv.1 and speeds up without boosting tap', () => {
    const state = createInitialState(1000);
    expect(getChopAmount(state)).toBe(1);
    for (let i = 0; i < 10; i++) {
      chopTree(state);
    }
    expect(state.resources.wood).toBe(10);
    expect(upgradeFacility(state, 'cabin', 1).ok).toBe(true);
    expect(state.resources.wood).toBe(0);
    expect(getChopAmount(state)).toBe(1);
    expect(getAutoChopIntervalSec(state)).toBe(10);
    expect(getAutoChopYield(state)).toBe(1);
    expect(getProductionRates(state).wood).toBeCloseTo(0.1, 5);

    tickGame(state, 9.9, fixedRng());
    expect(state.resources.wood).toBe(0);
    expect(state.autoChopCount).toBe(0);

    tickGame(state, 0.2, fixedRng());
    expect(state.resources.wood).toBe(1);
    expect(state.autoChopCount).toBe(1);

    // Upgrade to cabin Lv.2 -> 5s interval, still +1 yield and +1 manual tap
    state.resources.wood = 100;
    expect(upgradeFacility(state, 'cabin', 1).ok).toBe(true);
    expect(getChopAmount(state)).toBe(1);
    expect(getAutoChopIntervalSec(state)).toBe(5);
    expect(getAutoChopYield(state)).toBe(1);
    expect(getProductionRates(state).wood).toBeCloseTo(0.2, 5);
    state.resources.wood = 0;
    state.autoChopTimer = 0;
    tickGame(state, 5.1, fixedRng());
    expect(state.resources.wood).toBe(1);
    expect(state.autoChopCount).toBe(2);

    // Tap amount only rises via tapBoost buff
    state.resources.treasure = 20;
    expect(buyBuff(state, 'tapBoost').ok).toBe(true);
    expect(getChopAmount(state)).toBe(2);
  });

  it('grants zero offline progress at offlineBoost Lv 0 and scales 15m -> 30m -> 60m', () => {
    const state = createInitialState(0);
    state.lastSavedAt = 0;
    const none = simulateOfflineProgress(state, 3600 * 1000);
    expect(none).toBeNull();
    expect(state.resources.wood).toBe(0);
    expect(getResourceCaps(state).wood).toBe(200);

    // Upgrade capBoost to Lv 2 and verify multiplicative scaling (Math.floor(200 * 1.4^2) = 391)
    state.resources.treasure = 1000;
    expect(buyBuff(state, 'capBoost').ok).toBe(true);
    expect(buyBuff(state, 'capBoost').ok).toBe(true);
    expect(getResourceCaps(state).wood).toBe(Math.floor(200 * Math.pow(1.4, 2)));

    // Upgrade offlineBoost to Lv 1 (15m cap) with cabin still 0 -> no offline wood yet
    state.buffs.capBoost = 5;
    state.resources.wood = 1000;
    state.resources.food = 1000;
    expect(buyBuff(state, 'offlineBoost').ok).toBe(true);
    expect(getOfflineCapMinutes(state)).toBe(15);

    state.resources.wood = 0;
    state.lastSavedAt = 0;
    const noCabinReport = simulateOfflineProgress(state, 2 * 3600 * 1000);
    expect(noCabinReport).toBeNull();
    expect(state.resources.wood).toBe(0);

    // Build cabin Lv.1 -> offline wood gains match 15m cap
    state.facilities.cabin = 1;
    state.lastSavedAt = 0;
    const report = simulateOfflineProgress(state, 2 * 3600 * 1000);
    expect(report).not.toBeNull();
    expect(report!.appliedSeconds).toBe(15 * 60);
    expect(state.resources.wood).toBeCloseTo(90, 5);

    expect(buyBuff(state, 'offlineBoost').ok).toBe(true);
    expect(getOfflineCapMinutes(state)).toBe(30);
    expect(buyBuff(state, 'offlineBoost').ok).toBe(true);
    expect(getOfflineCapMinutes(state)).toBe(60);
  });

  it('rolls weighted arrival levels from town score, lifts ranges with buffs, and multiplies shop bonuses globally', () => {
    const state = createInitialState(1000);
    state.facilities.inn = 1;
    const earlyRange = getVisitorLevelRange(state);
    expect(earlyRange).toEqual({ min: 1, max: 5 });
    const earlyVisitor = generateVisitor(state, 1, fixedRng(0.5));
    expect(earlyVisitor.level).toBeGreaterThanOrEqual(earlyRange.min);
    expect(earlyVisitor.level).toBeLessThanOrEqual(earlyRange.max);

    // Weighted rarity: higher levels must occur strictly less often than lower levels
    expect(rollVisitorLevel(1, 5, fixedRng(0.01))).toBe(1);
    expect(rollVisitorLevel(1, 5, fixedRng(0.99))).toBe(5);
    const counts = new Map<number, number>();
    for (let i = 0; i < 1000; i++) {
      const lv = rollVisitorLevel(1, 5, fixedRng(i / 1000));
      counts.set(lv, (counts.get(lv) ?? 0) + 1);
    }
    expect(counts.get(1)!).toBeGreaterThan(counts.get(2)!);
    expect(counts.get(2)!).toBeGreaterThan(counts.get(3)!);
    expect(counts.get(3)!).toBeGreaterThan(counts.get(4)!);
    expect(counts.get(4)!).toBeGreaterThan(counts.get(5)!);
    expect(counts.get(5)!).toBeGreaterThan(0);

    // Grow town significantly (grounded Town Score ~39)
    state.facilities.cabin = 5;
    state.facilities.farm = 5;
    state.facilities.mine = 4;
    state.facilities.weaponShop = 3;
    state.facilities.armorShop = 3;
    expect(getTownScore(state)).toBeGreaterThan(earlyVisitor.arrivedTownScore);
    const lateRange = getVisitorLevelRange(state);
    expect(lateRange.min).toBeGreaterThan(earlyRange.min);
    expect(lateRange.max).toBeGreaterThan(earlyRange.max);

    const lateVisitor = generateVisitor(state, 2, fixedRng(0.5));
    expect(lateVisitor.level).toBeGreaterThan(earlyVisitor.level);
    expect(getLevelStatScale(lateVisitor.level)).toBeLessThan(6);
    expect(lateVisitor.baseStats.hp).toBeGreaterThan(earlyVisitor.baseStats.hp);
    expect(lateVisitor.baseStats.atk).toBeGreaterThan(earlyVisitor.baseStats.atk);

    // eliteVisitor & grandEmpire buffs raise arrival level range
    state.buffs.eliteVisitor = 2;
    const eliteRange = getVisitorLevelRange(state);
    expect(eliteRange.min).toBeGreaterThan(lateRange.min);
    expect(eliteRange.max).toBeGreaterThan(lateRange.max);
    state.buffs.grandEmpire = 1;
    const grandRange = getVisitorLevelRange(state);
    expect(grandRange.min).toBeGreaterThan(eliteRange.min);
    expect(grandRange.max).toBeGreaterThan(eliteRange.max);

    // Shop multipliers scale at +10%/Lv and apply globally
    const wMult = getWeaponMultiplier(state);
    const aMult = getArmorMultiplier(state);
    expect(wMult).toBeCloseTo(1.3, 5);
    expect(aMult).toBeCloseTo(1.3, 5);

    const earlyBoosted = getAdventurerEffectiveStats(earlyVisitor, state);
    const lateBoosted = getAdventurerEffectiveStats(lateVisitor, state);
    expect(earlyBoosted.atk).toBeGreaterThan(earlyVisitor.baseStats.atk);
    expect(lateBoosted.atk - lateVisitor.baseStats.atk).toBeGreaterThan(
      earlyBoosted.atk - earlyVisitor.baseStats.atk,
    );
  });

  it('always starts dungeon at 1F and banks only cleared floors (1F..N-1F) on wipe', () => {
    const state = createInitialState(1000);
    state.buffs.capBoost = 5;
    state.facilities.mine = 2;
    state.facilities.inn = 2;
    state.facilities.guild = 1;
    state.facilities.weaponShop = 1;
    state.facilities.armorShop = 1;
    state.resources.food = 500;

    // Recruit two adventurers
    state.visitors.push(generateVisitor(state, state.nextEntityId++, fixedRng(0.5)));
    state.visitors.push(generateVisitor(state, state.nextEntityId++, fixedRng(0.5)));
    expect(recruitVisitor(state, state.visitors[0].id).ok).toBe(true);
    expect(recruitVisitor(state, state.visitors[0].id).ok).toBe(true);
    autoSelectBestParty(state);

    const foodBefore = state.resources.food;
    const cost = getExpeditionFoodCost(state, state.partyIds.length);
    const started = startDungeonRun(state, fixedRng(0.1));
    expect(started.ok).toBe(true);
    expect(state.resources.food).toBe(foodBefore - cost);
    expect(state.dungeon.currentFloor?.floor).toBe(1);

    // Simulate until party wipes (step carefully so we catch the first wipe result)
    let ticks = 0;
    while (state.dungeon.status === 'running' && ticks < 2000) {
      stepDungeon(state, 0.25, fixedRng(0.1));
      ticks++;
    }

    expect(state.dungeon.status).toBe('idle');
    expect(state.dungeon.lastResult).not.toBeNull();
    const res = state.dungeon.lastResult!;
    expect(res.outcome).toBe('wipe');
    expect(res.clearedFloor).toBe(res.endedFloor - 1);
    expect(res.clearedFloor).toBeGreaterThanOrEqual(1);
    expect(res.endedFloor).toBeLessThanOrEqual(5);
    expect(res.secured.treasure).toBeLessThanOrEqual(12);
    expect(state.resources.treasure).toBe(res.secured.treasure);
    expect(state.totalEarned.treasure).toBe(res.secured.treasure);
    expect(state.resources.treasure).toBeGreaterThan(0);

    // Town, facilities, shops, and adventurers are never lost
    expect(state.facilities.guild).toBe(1);
    expect(state.facilities.weaponShop).toBe(1);
    expect(state.roster.length).toBe(2);
    expect(state.unlocked.tabs.treasure).toBe(true);
  });

  it('caps guild at 4 tiers for party expansion, escalates floorRecovery, and supports auto-dispatch', () => {
    const innLv1 = getFacilityCost('inn', 0);
    const guildLv1 = getFacilityCost('guild', 0);
    const weaponLv1 = getFacilityCost('weaponShop', 0);
    expect(innLv1.iron).toBeUndefined();
    expect(innLv1.wood ?? 0).toBeLessThan(guildLv1.wood ?? 0);
    expect(innLv1.food ?? 0).toBeLessThan(guildLv1.food ?? 0);
    expect(innLv1.stone ?? 0).toBeLessThan(guildLv1.stone ?? 0);
    expect(guildLv1.iron).toBeUndefined();
    expect(guildLv1.wood ?? 0).toBeLessThan(weaponLv1.wood ?? 0);
    expect(guildLv1.stone ?? 0).toBeLessThan(weaponLv1.stone ?? 0);

    const guildState = createInitialState(1000);
    guildState.resources = {
      wood: 100_000,
      food: 100_000,
      stone: 100_000,
      iron: 100_000,
      crystal: 10_000,
      treasure: 0,
    };
    expect(getPartyCapacity(guildState)).toBe(2);
    expect(upgradeFacility(guildState, 'guild', 1).ok).toBe(true);
    expect(guildState.facilities.guild).toBe(1);
    expect(getPartyCapacity(guildState)).toBe(2);
    expect(upgradeFacility(guildState, 'guild', 1).ok).toBe(true);
    expect(guildState.facilities.guild).toBe(2);
    expect(getPartyCapacity(guildState)).toBe(3);
    expect(upgradeFacility(guildState, 'guild', 1).ok).toBe(true);
    expect(guildState.facilities.guild).toBe(3);
    expect(getPartyCapacity(guildState)).toBe(4);
    expect(upgradeFacility(guildState, 'guild', 'max')).toEqual({ ok: true, purchased: 1 });
    expect(guildState.facilities.guild).toBe(4);
    expect(getPartyCapacity(guildState)).toBe(5);
    expect(upgradeFacility(guildState, 'guild', 1)).toEqual({ ok: false, purchased: 0 });
    expect(upgradeFacility(guildState, 'guild', 'max')).toEqual({ ok: false, purchased: 0 });

    const state = createInitialState(1000);
    expect(getBuffCost('floorRecovery', 0)).toBeLessThan(getBuffCost('floorRecovery', 1));
    expect(getBuffCost('floorRecovery', 2)).toBeGreaterThan(getBuffCost('floorRecovery', 1) * 2);

    state.resources.treasure = 10_000;
    expect(buyBuff(state, 'floorRecovery').ok).toBe(true);
    expect(state.buffs.floorRecovery).toBe(1);

    expect(buyBuff(state, 'autoDispatch').ok).toBe(true);
    expect(state.dungeon.autoDispatch).toBe(true);

    // Set up a run that wipes and auto-restarts
    state.facilities.inn = 1;
    state.facilities.guild = 1;
    state.resources.food = 200;
    state.visitors.push(generateVisitor(state, state.nextEntityId++, fixedRng(0.5)));
    recruitVisitor(state, state.visitors[0].id);
    expect(startDungeonRun(state, fixedRng(0.1)).ok).toBe(true);

    let wipedOnce = false;
    let restarted = false;
    for (let i = 0; i < 600; i++) {
      stepDungeon(state, 0.25, fixedRng(0.1));
      if (!wipedOnce && state.dungeon.lastResult?.outcome === 'wipe') {
        wipedOnce = true;
      }
      if (wipedOnce && state.dungeon.status === 'running' && state.dungeon.totalRuns >= 2) {
        restarted = true;
        break;
      }
    }
    expect(wipedOnce).toBe(true);
    expect(restarted).toBe(true);
    expect(state.dungeon.currentFloor?.floor).toBe(1);
  });

  it('round-trips full game state via export/import save string', () => {
    const state = createInitialState(12345);
    state.resources.wood = 456;
    state.resources.treasure = 78;
    state.facilities.cabin = 3;
    state.buffs.offlineBoost = 2;
    state.buffs.prodBoost = 2;
    const encoded = exportSaveString(state);
    const restored = importSaveString(encoded);
    expect(restored).not.toBeNull();
    expect(restored!.resources.wood).toBe(456);
    expect(restored!.resources.treasure).toBe(78);
    expect(restored!.facilities.cabin).toBe(3);
    expect(restored!.buffs.offlineBoost).toBe(2);
    expect(restored!.buffs.prodBoost).toBe(2);
    expect(getOfflineCapMinutes(restored!)).toBe(30);
    expect(restored!.unlocked.tabs.treasure).toBe(true);
  });

  it('recovers missing adventurer trait cleanly when loading legacy/partial saves', () => {
    const state = createInitialState(12345);
    state.facilities.inn = 1;
    const adv = generateVisitor(state, 1, fixedRng(0.5));
    const partial = {
      ...state,
      roster: [{ ...adv, trait: undefined }],
      partyIds: [adv.id],
    };
    const encoded = btoa(
      String.fromCharCode(...new TextEncoder().encode(JSON.stringify(partial))),
    );
    const restored = importSaveString(encoded);
    expect(restored).not.toBeNull();
    expect(restored!.roster[0].trait).toBeDefined();
    expect(restored!.roster[0].trait.mult).toBeDefined();
  });

  it('formats values below 1000 as floored integers while keeping decimal rates', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(0.9)).toBe('0');
    expect(formatNumber(-0.4)).toBe('0');
    expect(formatNumber(9.6)).toBe('9');
    expect(formatNumber(123.9)).toBe('123');
    expect(formatNumber(1250)).toBe('1.25K');
    expect(formatRate(0.1)).toBe('0.1/s');
  });

  it('rejects old save versions so incompatible v1/v2/v3/v4 saves reset cleanly', () => {
    const state = createInitialState(1000);
    expect(mergeSaveWithDefaults({ ...state, version: 1 })).toBeNull();
    expect(mergeSaveWithDefaults({ ...state, version: 2 })).toBeNull();
    expect(mergeSaveWithDefaults({ ...state, version: 3 })).toBeNull();
    expect(mergeSaveWithDefaults({ ...state, version: 4 })).toBeNull();
  });

  it('projects isometric coords round-trip, spawns townsfolk, sends party to dungeon, and walks safely', () => {
    const wp = isoToWorld(7, 7);
    expect(wp.x).toBe(0);
    expect(wp.y).toBe(182);
    const iso = worldToIso(wp.x, wp.y);
    expect(iso.gx).toBeCloseTo(7, 5);
    expect(iso.gy).toBeCloseTo(7, 5);

    const state = createInitialState(1000);
    const sim = createTownSim();
    syncTownSimAgents(sim, state);
    expect(sim.agents.length).toBe(0);

    state.facilities.cabin = 1;
    syncTownSimAgents(sim, state);
    expect(sim.agents.length).toBe(1);
    expect(sim.agents[0].kind).toBe('woodcutter');

    // Grow town with all buildings upgraded past Lv.1 and verify worker counts remain 1 per facility
    state.facilities.cabin = 5;
    state.facilities.farm = 4;
    state.facilities.mine = 3;
    state.facilities.inn = 1;
    state.facilities.guild = 1;
    state.facilities.weaponShop = 1;
    state.facilities.armorShop = 1;
    state.facilities.arcaneLab = 2;
    state.buffs.capBoost = 5;
    state.resources.food = 500;
    state.visitors.push(generateVisitor(state, state.nextEntityId++, fixedRng(0.5)));
    state.visitors.push(generateVisitor(state, state.nextEntityId++, fixedRng(0.5)));
    expect(recruitVisitor(state, state.visitors[0].id).ok).toBe(true);
    expect(recruitVisitor(state, state.visitors[0].id).ok).toBe(true);
    autoSelectBestParty(state);

    expect(getTotalWorkers(state)).toBe(8);
    syncTownSimAgents(sim, state);
    const countKind = (kind: string) => sim.agents.filter((a) => a.kind === kind).length;
    expect(countKind('woodcutter')).toBe(1);
    expect(countKind('farmer')).toBe(1);
    expect(countKind('miner')).toBe(1);
    expect(countKind('innkeeper')).toBe(1);
    expect(countKind('blacksmith')).toBe(2);
    expect(countKind('receptionist')).toBe(1);
    expect(countKind('alchemist')).toBe(1);
    expect(countKind('adventurer')).toBeGreaterThanOrEqual(2);

    // Step simulation and verify valid bounds
    for (let i = 0; i < 60; i++) {
      stepTownSim(sim, state, 0.1, fixedRng(0.2));
    }
    for (const a of sim.agents) {
      expect(Number.isFinite(a.gx)).toBe(true);
      expect(Number.isFinite(a.gy)).toBe(true);
      expect(a.gx).toBeGreaterThanOrEqual(0);
      expect(a.gx).toBeLessThanOrEqual(GRID_SIZE - 1);
      expect(a.gy).toBeGreaterThanOrEqual(0);
      expect(a.gy).toBeLessThanOrEqual(GRID_SIZE - 1);
    }

    // Starting dungeon sends party members walking toward dungeon gate and eventually inside
    expect(startDungeonRun(state, fixedRng(0.2)).ok).toBe(true);
    syncTownSimAgents(sim, state);
    for (let i = 0; i < 200; i++) {
      stepTownSim(sim, state, 0.1, fixedRng(0.2));
    }
    const partyAgents = sim.agents.filter((a) =>
      state.partyIds.includes(a.id.replace(/^adv_/, '')),
    );
    expect(partyAgents.length).toBeGreaterThan(0);
    expect(partyAgents.some((a) => a.state === 'dungeon')).toBe(true);
  });

  it('cycles 5-frame chop, walk, and work animations cleanly', () => {
    const state = createInitialState(1000);
    state.facilities.cabin = 1;
    const sim = createTownSim();
    syncTownSimAgents(sim, state);

    // Woodcutter stands beside the Beginning Tree.
    const wc = sim.agents[0];
    expect(wc.sheet).toBe('sprites/woodcutter_sheet.png');
    wc.gx = wc.workSpot.x;
    wc.gy = wc.workSpot.y;

    // Manual tree tap bounces the tree without swinging woodcutters.
    triggerTreeChopEffect(sim, 1, fixedRng(0.2));
    expect(sim.treeBounce).toBeGreaterThan(0);
    expect(wc.actionFlash).toBe(0);
    expect(wc.animFrame).toBe(0);

    // Auto-chop swings nearby woodcutter: windup (3) -> strike (4) -> idle (0).
    triggerTreeChopEffect(sim, 1, fixedRng(0.2), true);
    expect(wc.animFrame).toBe(3);
    stepTownSim(sim, state, 0.08, fixedRng(0.2));
    expect(wc.animFrame).toBe(3);
    stepTownSim(sim, state, 0.1, fixedRng(0.2));
    expect(wc.animFrame).toBe(4);
    stepTownSim(sim, state, 0.1, fixedRng(0.2));
    stepTownSim(sim, state, 0.1, fixedRng(0.2));
    expect(wc.animFrame).toBe(0);

    // Walking and working frames on farmer
    state.facilities.farm = 1;
    syncTownSimAgents(sim, state);
    const farmer = sim.agents.find((a) => a.kind === 'farmer')!;
    farmer.path = [{ x: 6, y: 10 }, { x: 6, y: 9 }];
    farmer.state = 'walk';
    farmer.walkPhase = 0;
    const walkFrames = new Set<number>();
    for (let i = 0; i < 12; i++) {
      stepTownSim(sim, state, 0.06, fixedRng(0.2));
      walkFrames.add(farmer.animFrame);
    }
    expect(walkFrames.has(1)).toBe(true);
    expect(walkFrames.has(2)).toBe(true);

    // Working farmer cycles through windup (3) and strike (4)
    farmer.path = [];
    farmer.state = 'work';
    farmer.workPhase = 0;
    farmer.timer = 5;
    const workFrames = new Set<number>();
    for (let i = 0; i < 18; i++) {
      stepTownSim(sim, state, 0.05, fixedRng(0.2));
      workFrames.add(farmer.animFrame);
    }
    expect(workFrames.has(3)).toBe(true);
    expect(workFrames.has(4)).toBe(true);
  });

  it('keeps fast mode locked by default, resolves 1-by-1 SPD-ordered turns, and unlocks fastMode buff', () => {
    const state = createInitialState(1000);
    state.facilities.inn = 1;
    state.facilities.guild = 1;
    state.resources.food = 500;
    state.resources.treasure = 100;

    // Give modest stats so 1F enemy survives at least two individual actions.
    state.roster.push(
      {
        id: 'u1',
        name: 'アルト',
        job: 'warrior',
        level: 3,
        trait: { id: 'plain', label: '堅実', description: '', mult: {} },
        arrivedTownScore: 1,
        baseStats: { hp: 140, atk: 8, def: 8, spd: 1.4 },
        powerScore: 100,
      },
      {
        id: 'u2',
        name: 'リナ',
        job: 'rogue',
        level: 3,
        trait: { id: 'plain', label: '堅実', description: '', mult: {} },
        arrivedTownScore: 1,
        baseStats: { hp: 100, atk: 7, def: 5, spd: 1.25 },
        powerScore: 95,
      },
    );
    state.partyIds = ['u1', 'u2'];

    expect(startDungeonRun(state, fixedRng(0.4)).ok).toBe(true);
    expect(state.buffs.fastMode).toBe(0);
    expect(state.dungeon.fastMode).toBe(false);
    expect(state.dungeon.blitzMode).toBe(false);

    // Toggle does nothing before unlocking fastMode buff.
    toggleFastMode(state);
    expect(state.dungeon.fastMode).toBe(false);
    expect(state.dungeon.blitzMode).toBe(false);

    // Step just past room entry delay -> exactly one actor acts!
    stepDungeon(state, 0.7, fixedRng(0.4));
    const room = state.dungeon.currentFloor!.rooms[0];
    const actingParties = state.dungeon.units.filter((u) => u.attackTimer > 0);
    const actingEnemies = room.enemies.filter((e) => e.attackTimer > 0);
    expect(actingParties.length + actingEnemies.length).toBe(1);
    expect(state.dungeon.activeActor).not.toBeNull();
    expect(state.dungeon.actionBanner.length).toBeGreaterThan(0);
    const seq1 = state.dungeon.actionSeq;
    const firstActor = `${state.dungeon.activeActor!.side}:${state.dungeon.activeActor!.id}`;

    // Single party attack must not simultaneously damage party units.
    const partyDamaged = state.dungeon.units.some((u) => u.hp < u.maxHp);
    const enemyDamaged = room.enemies.some((e) => e.hp < e.maxHp);
    expect(partyDamaged && enemyDamaged).toBe(false);

    // Step one more action interval -> next actor acts.
    stepDungeon(state, 0.8, fixedRng(0.4));
    expect(state.dungeon.actionSeq).toBe(seq1 + 1);
    const secondActor = `${state.dungeon.activeActor!.side}:${state.dungeon.activeActor!.id}`;
    expect(secondActor).not.toBe(firstActor);
    const normalTurnTimer = state.dungeon.turnTimer;

    // Unlock fastMode via treasure buff -> enables fast mode (~2.5x speed).
    expect(buyBuff(state, 'fastMode').ok).toBe(true);
    expect(state.dungeon.fastMode).toBe(true);
    expect(state.dungeon.blitzMode).toBe(true);

    // Verify fast mode schedules noticeably shorter intervals than normal speed.
    const stateFast = createInitialState(1000);
    stateFast.facilities.inn = 1;
    stateFast.facilities.guild = 1;
    stateFast.resources.food = 500;
    stateFast.resources.treasure = 100;
    stateFast.roster = state.roster.map((a) => ({ ...a }));
    stateFast.partyIds = ['u1', 'u2'];
    expect(buyBuff(stateFast, 'fastMode').ok).toBe(true);
    expect(startDungeonRun(stateFast, fixedRng(0.4)).ok).toBe(true);
    stepDungeon(stateFast, 0.3, fixedRng(0.4));
    expect(stateFast.dungeon.actionSeq).toBeGreaterThanOrEqual(1);
    expect(stateFast.dungeon.turnTimer).toBeLessThan(normalTurnTimer);

    // Toggle OFF and back ON cleanly.
    toggleFastMode(state);
    expect(state.dungeon.fastMode).toBe(false);
    expect(state.dungeon.blitzMode).toBe(false);
    toggleFastMode(state);
    expect(state.dungeon.fastMode).toBe(true);
    expect(state.dungeon.blitzMode).toBe(true);
  });

  it('selects town/dungeon/boss BGM tracks, scales town layers, and defines valid 64-step loops', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
    expect(midiToFreq(60)).toBeCloseTo(261.63, 2);

    expect(getTownBgmTier(0)).toBe(0);
    expect(getTownBgmTier(1)).toBe(1);
    expect(getTownBgmTier(7)).toBe(1);
    expect(getTownBgmTier(8)).toBe(2);

    const state = createInitialState(1000);
    state.facilities.inn = 1;
    state.facilities.guild = 1;
    state.resources.food = 500;
    state.visitors.push(generateVisitor(state, state.nextEntityId++, fixedRng(0.5)));
    expect(recruitVisitor(state, state.visitors[0].id).ok).toBe(true);
    autoSelectBestParty(state);

    // Idle dungeon always plays town theme
    expect(selectBgmTrack(null, state.dungeon)).toBe('town');
    expect(selectBgmTrack('dungeon', state.dungeon)).toBe('town');

    // Start run -> plays dungeon only when dungeon overlay is open
    expect(startDungeonRun(state, fixedRng(0.5)).ok).toBe(true);
    expect(selectBgmTrack(null, state.dungeon)).toBe('town');
    expect(selectBgmTrack('town', state.dungeon)).toBe('town');
    expect(selectBgmTrack('adventurers', state.dungeon)).toBe('town');
    expect(selectBgmTrack('treasure', state.dungeon)).toBe('town');
    expect(selectBgmTrack('dungeon', state.dungeon)).toBe('dungeon');

    // Boss room switches to boss BGM when dungeon overlay is open
    const room = state.dungeon.currentFloor!.rooms[0];
    room.type = 'boss';
    expect(selectBgmTrack('dungeon', state.dungeon)).toBe('boss');
    expect(selectBgmTrack('town', state.dungeon)).toBe('town');

    // All 3 BGM compositions have valid 64-step loops
    for (const id of ['town', 'dungeon', 'boss'] as const) {
      const track = BGM_TRACKS[id];
      expect(track.steps).toBe(64);
      expect(track.bpm).toBeGreaterThan(0);
      expect(track.lead.length).toBe(64);
      expect(track.harmony.length).toBe(64);
      expect(track.arp.length).toBe(64);
      expect(track.bass.length).toBe(64);
      expect(track.drums.length).toBe(64);
      expect(track.lead.some((n) => n !== null)).toBe(true);
      expect(track.arp.some((n) => n !== null)).toBe(true);
      expect(track.bass.some((n) => n !== null)).toBe(true);
    }
  });

  it('pauses in victory phase after defeating an enemy before marching to the next room', () => {
    const state = createInitialState(1000);
    state.facilities.inn = 1;
    state.facilities.guild = 1;
    state.resources.food = 500;
    state.roster.push({
      id: 'hero',
      name: 'アルト',
      job: 'swordsman',
      level: 5,
      trait: { id: 'bold', label: '剛腕', description: 'ATK+14%', mult: { atk: 1.14 } },
      arrivedTownScore: 5,
      baseStats: { hp: 200, atk: 120, def: 30, spd: 1.5 },
      powerScore: 500,
    });
    state.partyIds = ['hero'];

    expect(startDungeonRun(state, fixedRng(0.5)).ok).toBe(true);
    expect(state.dungeon.phase).toBe('combat');

    // Step past room entry -> lethal blow enters victory pause, NOT moving!
    stepDungeon(state, 0.7, fixedRng(0.5));
    expect(state.dungeon.phase).toBe('victory');
    expect(state.dungeon.actionBanner).toContain('倒した');
    expect(state.dungeon.currentFloor!.currentRoomIndex).toBe(0);

    // Mid-victory: still paused in victory phase so dissolve animation finishes cleanly
    stepDungeon(state, 0.4, fixedRng(0.5));
    expect(state.dungeon.phase).toBe('victory');

    // After victory interval finishes -> transitions to moving phase!
    stepDungeon(state, 0.5, fixedRng(0.5));
    expect(state.dungeon.phase).toBe('moving');
    expect(state.dungeon.actionBanner).toBe('次の部屋へ進んでいる…');
    expect(state.dungeon.currentFloor!.currentRoomIndex).toBe(0);

    // After moving interval finishes -> enters room 2 in combat phase!
    stepDungeon(state, 1.0, fixedRng(0.5));
    expect(state.dungeon.currentFloor!.currentRoomIndex).toBe(1);
    expect(state.dungeon.phase).toBe('combat');
  });
});
