import { BUFFS, FACILITY_ORDER, SAVE_VERSION } from './config.ts';
import { startDungeonRun, stepDungeon } from './dungeon.ts';
import {
  canAfford,
  generateVisitor,
  getAdventurerEffectivePower,
  getAutoChopIntervalSec,
  getAutoChopYield,
  getBuffCost,
  getBulkFacilityCost,
  getChopAmount,
  getMaxAffordableCount,
  getOfflineCapMinutes,
  getPartyCapacity,
  getProductionRates,
  getRemainingFacilityLevels,
  getResourceCaps,
  getRosterCapacity,
  getSummonFoodCost,
  getVisitorIntervalSec,
} from './formulas.ts';
import type { RngFn } from './formulas.ts';
import type {
  BuffId,
  FacilityId,
  GameState,
  OfflineReport,
  ResourceBag,
  ResourceId,
} from './types.ts';

function emptyBag(): ResourceBag {
  return { wood: 0, food: 0, stone: 0, iron: 0, crystal: 0, treasure: 0 };
}

export function createInitialState(nowMs = Date.now()): GameState {
  return {
    version: SAVE_VERSION,
    createdAt: nowMs,
    lastSavedAt: nowMs,
    totalPlaySeconds: 0,
    totalChops: 0,
    autoChopTimer: 0,
    autoChopCount: 0,
    totalEarned: emptyBag(),
    resources: emptyBag(),
    facilities: {
      cabin: 0,
      farm: 0,
      mine: 0,
      inn: 0,
      weaponShop: 0,
      armorShop: 0,
      guild: 0,
      arcaneLab: 0,
    },
    buffs: {
      prodBoost: 0,
      tapBoost: 0,
      capBoost: 0,
      offlineBoost: 0,
      floorRecovery: 0,
      adventurerPower: 0,
      shopSynergy: 0,
      eliteVisitor: 0,
      innSpeed: 0,
      treasureMult: 0,
      dungeonSpeed: 0,
      foodEfficiency: 0,
      fastMode: 0,
      autoDispatch: 0,
      crystalFinder: 0,
      grandEmpire: 0,
      mythicAura: 0,
    },
    visitors: [],
    visitorTimer: 0,
    roster: [],
    partyIds: [],
    dungeon: {
      status: 'idle',
      currentFloor: null,
      units: [],
      turnTimer: 0,
      blitzMode: false,
      fastMode: false,
      phase: 'combat',
      turnQueue: [],
      activeActor: null,
      actionBanner: '',
      actionSeq: 0,
      securedRewards: { treasure: 0, crystal: 0 },
      currentFloorPending: { treasure: 0, crystal: 0 },
      bestFloor: 0,
      totalRuns: 0,
      autoDispatch: false,
      autoRestartTimer: 0,
      lastResult: null,
      logs: [],
      floatingTexts: [],
    },
    unlocked: {
      resources: {
        wood: true,
        food: false,
        stone: false,
        iron: false,
        crystal: false,
        treasure: false,
      },
      facilities: {
        cabin: true,
        farm: true,
        mine: false,
        inn: false,
        weaponShop: false,
        armorShop: false,
        guild: false,
        arcaneLab: false,
      },
      tabs: {
        town: true,
        adventurers: false,
        dungeon: false,
        treasure: false,
      },
      buyModes: false,
    },
    nextEntityId: 1,
    nextFloatingId: 1,
  };
}

export function addResource(state: GameState, id: ResourceId, amount: number): number {
  if (amount <= 0) return 0;
  const caps = getResourceCaps(state);
  const cap = caps[id];
  const prev = state.resources[id];
  const next = Number.isFinite(cap) ? Math.min(cap, prev + amount) : prev + amount;
  const gained = Math.max(0, next - prev);
  state.resources[id] = next;
  if (gained > 0) {
    state.totalEarned[id] += gained;
  }
  return gained;
}

export function syncUnlocks(state: GameState): void {
  const f = state.facilities;
  const e = state.totalEarned;
  const u = state.unlocked;

  if (f.farm > 0 || state.resources.food > 0) u.resources.food = true;
  if (f.mine > 0 || state.resources.stone > 0) u.resources.stone = true;
  if (f.mine > 0 || state.resources.iron > 0) u.resources.iron = true;
  if (f.arcaneLab > 0 || state.resources.crystal > 0 || e.crystal > 0) u.resources.crystal = true;
  if (state.resources.treasure > 0 || e.treasure > 0) u.resources.treasure = true;

  if (f.cabin >= 2 || e.wood >= 50) u.facilities.mine = true;
  if (f.cabin >= 2 || f.mine >= 1) u.buyModes = true;

  if (f.mine >= 1 || e.stone >= 10) {
    u.facilities.inn = true;
    u.facilities.weaponShop = true;
    u.facilities.armorShop = true;
    u.facilities.guild = true;
    u.tabs.adventurers = true;
  }

  if (f.guild >= 1) {
    u.tabs.dungeon = true;
  }

  if (e.treasure >= 1 || state.resources.treasure >= 1 || state.dungeon.bestFloor >= 1) {
    u.tabs.treasure = true;
    u.resources.treasure = true;
  }

  if (state.dungeon.bestFloor >= 2 || e.crystal >= 1 || e.treasure >= 10) {
    u.facilities.arcaneLab = true;
  }
}

export function chopTree(state: GameState): number {
  const amount = getChopAmount(state);
  state.totalChops += 1;
  const gained = addResource(state, 'wood', amount);
  syncUnlocks(state);
  return gained;
}

export function upgradeFacility(
  state: GameState,
  id: FacilityId,
  countRequest: number | 'max',
): { ok: boolean; purchased: number } {
  const remaining = getRemainingFacilityLevels(id, state.facilities[id]);
  if (remaining <= 0) return { ok: false, purchased: 0 };

  const maxBuy =
    countRequest === 'max'
      ? Math.max(0, getMaxAffordableCount(state, id))
      : Math.min(remaining, Math.max(1, countRequest));
  if (maxBuy <= 0) return { ok: false, purchased: 0 };

  const cost = getBulkFacilityCost(id, state.facilities[id], maxBuy);
  if (!canAfford(state.resources, cost)) return { ok: false, purchased: 0 };

  for (const [res, amt] of Object.entries(cost) as [ResourceId, number][]) {
    state.resources[res] -= amt;
  }
  const prevLv = state.facilities[id];
  state.facilities[id] += maxBuy;

  if (id === 'cabin' && prevLv === 0) {
    state.autoChopTimer = 0;
  }

  // Immediate welcome visitors when inn is first built!
  if (id === 'inn' && prevLv === 0 && state.visitors.length === 0) {
    state.visitors.push(generateVisitor(state, state.nextEntityId++));
    state.visitors.push(generateVisitor(state, state.nextEntityId++));
    state.visitorTimer = getVisitorIntervalSec(state);
  }

  syncUnlocks(state);
  return { ok: true, purchased: maxBuy };
}

export function summonVisitor(
  state: GameState,
  rng: RngFn = Math.random,
): { ok: boolean; reason?: string } {
  if (state.facilities.inn <= 0) {
    return { ok: false, reason: '先に宿屋を建設してください。' };
  }
  const maxVisitors = 4;
  const cost = getSummonFoodCost(state);
  if (state.resources.food < cost) {
    return { ok: false, reason: `食料が足りません（必要: ${cost}）。` };
  }
  state.resources.food -= cost;
  if (state.visitors.length >= maxVisitors) {
    state.visitors.shift();
  }
  state.visitors.push(generateVisitor(state, state.nextEntityId++, rng));
  state.visitorTimer = getVisitorIntervalSec(state);
  return { ok: true };
}

export function recruitVisitor(
  state: GameState,
  visitorId: string,
  replaceId?: string,
): { ok: boolean; needsReplace?: boolean; reason?: string } {
  const idx = state.visitors.findIndex((v) => v.id === visitorId);
  if (idx === -1) return { ok: false, reason: '来訪者が見つかりません。' };

  const cap = getRosterCapacity(state);
  if (state.roster.length >= cap) {
    if (!replaceId) {
      return { ok: false, needsReplace: true, reason: '滞在枠が満杯です。入れ替える仲間を選んでください。' };
    }
    const rIdx = state.roster.findIndex((a) => a.id === replaceId);
    if (rIdx === -1) return { ok: false, reason: '入れ替え対象が見つかりません。' };
    state.roster.splice(rIdx, 1);
    state.partyIds = state.partyIds.filter((pid) => pid !== replaceId);
  }

  const [visitor] = state.visitors.splice(idx, 1);
  state.roster.push(visitor);

  // Auto-add to party if there is an open slot and dungeon isn't actively mid-run.
  if (state.partyIds.length < getPartyCapacity(state)) {
    state.partyIds.push(visitor.id);
  }
  return { ok: true };
}

export function dismissVisitor(state: GameState, visitorId: string): void {
  state.visitors = state.visitors.filter((v) => v.id !== visitorId);
}

export function dismissAdventurer(state: GameState, advId: string): void {
  state.roster = state.roster.filter((a) => a.id !== advId);
  state.partyIds = state.partyIds.filter((pid) => pid !== advId);
}

export function togglePartyMember(
  state: GameState,
  advId: string,
): { ok: boolean; reason?: string } {
  if (!state.roster.some((a) => a.id === advId)) {
    return { ok: false, reason: '冒険者が見つかりません。' };
  }
  if (state.partyIds.includes(advId)) {
    state.partyIds = state.partyIds.filter((pid) => pid !== advId);
    return { ok: true };
  }
  if (state.partyIds.length >= getPartyCapacity(state)) {
    return { ok: false, reason: `編成枠は最大${getPartyCapacity(state)}人です。` };
  }
  state.partyIds.push(advId);
  return { ok: true };
}

export function autoSelectBestParty(state: GameState): void {
  const cap = getPartyCapacity(state);
  const sorted = [...state.roster].sort(
    (a, b) => getAdventurerEffectivePower(b, state) - getAdventurerEffectivePower(a, state),
  );
  state.partyIds = sorted.slice(0, cap).map((a) => a.id);
}

export function buyBuff(state: GameState, id: BuffId): { ok: boolean } {
  const def = BUFFS[id];
  const lv = state.buffs[id];
  if (lv >= def.maxLevel) return { ok: false };
  const cost = getBuffCost(id, lv);
  if (state.resources.treasure < cost) return { ok: false };
  state.resources.treasure -= cost;
  state.buffs[id] = lv + 1;
  if (id === 'fastMode' && lv === 0) {
    state.dungeon.fastMode = true;
    state.dungeon.blitzMode = true;
  }
  if (id === 'autoDispatch' && lv === 0) {
    state.dungeon.autoDispatch = true;
  }
  syncUnlocks(state);
  return { ok: true };
}

export function toggleFastMode(state: GameState): void {
  if (state.buffs.fastMode < 1) return;
  state.dungeon.fastMode = !state.dungeon.fastMode;
  state.dungeon.blitzMode = state.dungeon.fastMode;
}

export function toggleAutoDispatch(state: GameState): void {
  if (state.buffs.autoDispatch < 1) return;
  state.dungeon.autoDispatch = !state.dungeon.autoDispatch;
  if (state.dungeon.autoDispatch && state.dungeon.status === 'idle') {
    startDungeonRun(state);
  }
}

export function tickGame(
  state: GameState,
  dtSec: number,
  rng: RngFn = Math.random,
): void {
  if (dtSec <= 0) return;
  state.totalPlaySeconds += dtSec;

  // Town production (wood uses discrete auto-click timer; other resources produce continuously)
  const rates = getProductionRates(state);
  for (const id of Object.keys(rates) as ResourceId[]) {
    if (id === 'wood') continue;
    if (rates[id] > 0) {
      addResource(state, id, rates[id] * dtSec);
    }
  }

  if (state.facilities.cabin <= 0) {
    state.autoChopTimer = 0;
  } else {
    const interval = getAutoChopIntervalSec(state);
    state.autoChopTimer += dtSec;
    if (state.autoChopTimer >= interval) {
      const hits = Math.floor(state.autoChopTimer / interval);
      state.autoChopTimer -= hits * interval;
      addResource(state, 'wood', hits * getAutoChopYield(state));
      state.autoChopCount += hits;
    }
  }

  // Inn visitor arrivals
  if (state.facilities.inn > 0) {
    const interval = getVisitorIntervalSec(state);
    state.visitorTimer -= dtSec;
    if (state.visitorTimer <= 0) {
      state.visitorTimer = interval;
      if (state.visitors.length < 4) {
        state.visitors.push(generateVisitor(state, state.nextEntityId++, rng));
      } else {
        // Rotate oldest visitor so fresh higher-town-score adventurers keep appearing!
        state.visitors.shift();
        state.visitors.push(generateVisitor(state, state.nextEntityId++, rng));
      }
    }
  }

  // Auto dungeon loop
  stepDungeon(state, dtSec, rng);

  syncUnlocks(state);
}

export function simulateOfflineProgress(
  state: GameState,
  nowMs: number,
): OfflineReport | null {
  const elapsedSeconds = Math.max(0, (nowMs - state.lastSavedAt) / 1000);
  const capMinutes = getOfflineCapMinutes(state);
  state.lastSavedAt = nowMs;

  if (capMinutes <= 0 || elapsedSeconds < 30) {
    return null;
  }

  const capSeconds = capMinutes * 60;
  const appliedSeconds = Math.min(elapsedSeconds, capSeconds);
  const rates = getProductionRates(state);
  const gains: Partial<ResourceBag> = {};

  for (const id of Object.keys(rates) as ResourceId[]) {
    if (rates[id] > 0) {
      const gained = addResource(state, id, rates[id] * appliedSeconds);
      if (gained >= 1) {
        gains[id] = gained;
      }
    }
  }

  // Also advance visitor timer modestly so at least one visitor may greet the player.
  if (state.facilities.inn > 0) {
    const interval = getVisitorIntervalSec(state);
    const visits = Math.min(4 - state.visitors.length, Math.floor(appliedSeconds / interval));
    for (let i = 0; i < visits; i++) {
      state.visitors.push(generateVisitor(state, state.nextEntityId++));
    }
  }

  syncUnlocks(state);
  if (Object.keys(gains).length === 0) return null;

  return {
    elapsedSeconds,
    appliedSeconds,
    capMinutes,
    gains,
  };
}

export function countBuiltFacilities(state: GameState): number {
  let count = 0;
  for (const id of FACILITY_ORDER) {
    if (state.facilities[id] > 0) count++;
  }
  return count;
}
