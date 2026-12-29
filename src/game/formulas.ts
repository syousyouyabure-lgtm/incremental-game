import {
  ADVENTURER_NAMES,
  ADVENTURER_TRAITS,
  BUFFS,
  FACILITIES,
  FACILITY_ORDER,
  JOBS,
  JOB_ORDER,
  getOfflineCapMinutesForLevel,
} from './config.ts';
import type {
  Adventurer,
  AdventurerJob,
  BuffId,
  FacilityId,
  GameState,
  ResourceBag,
  ResourceId,
  StatBlock,
} from './types.ts';

export type RngFn = () => number;

export function getTownScore(state: GameState): number {
  let score = 0;
  for (const id of FACILITY_ORDER) {
    score += state.facilities[id] * FACILITIES[id].scoreWeight;
  }
  return score;
}

export function getTotalWorkers(state: GameState): number {
  // Each built facility (Lv >= 1) brings 1 resident worker; further upgrades improve their efficiency.
  let workers = 0;
  for (const id of FACILITY_ORDER) {
    if (state.facilities[id] > 0) {
      workers += 1;
    }
  }
  return workers;
}

export function getRemainingFacilityLevels(id: FacilityId, currentLevel: number): number {
  const max = FACILITIES[id].maxLevel;
  if (max === undefined) return Number.POSITIVE_INFINITY;
  return Math.max(0, max - currentLevel);
}

export function getFacilityCost(id: FacilityId, level: number): Partial<ResourceBag> {
  const def = FACILITIES[id];
  if (def.maxLevel !== undefined && level >= def.maxLevel) return {};
  if (def.levelCosts && def.levelCosts[level]) {
    return { ...def.levelCosts[level] };
  }
  const scale = Math.pow(def.costGrowth, level);
  const cost: Partial<ResourceBag> = {};
  for (const [res, base] of Object.entries(def.baseCost) as [ResourceId, number][]) {
    cost[res] = Math.floor(base * scale);
  }
  return cost;
}

export function getBulkFacilityCost(
  id: FacilityId,
  startLevel: number,
  count: number,
): Partial<ResourceBag> {
  const total: Partial<ResourceBag> = {};
  const actualCount = Math.min(count, getRemainingFacilityLevels(id, startLevel));
  for (let i = 0; i < actualCount; i++) {
    const step = getFacilityCost(id, startLevel + i);
    for (const [res, amount] of Object.entries(step) as [ResourceId, number][]) {
      total[res] = (total[res] ?? 0) + amount;
    }
  }
  return total;
}

export function canAfford(resources: ResourceBag, cost: Partial<ResourceBag>): boolean {
  for (const [res, amount] of Object.entries(cost) as [ResourceId, number][]) {
    if ((resources[res] ?? 0) < amount) return false;
  }
  return true;
}

export function getMaxAffordableCount(
  state: GameState,
  id: FacilityId,
  limit = 100,
): number {
  const start = state.facilities[id];
  const cap = Math.min(limit, getRemainingFacilityLevels(id, start));
  const running: Partial<ResourceBag> = {};
  let count = 0;
  for (let i = 0; i < cap; i++) {
    const step = getFacilityCost(id, start + i);
    let ok = true;
    for (const [res, amount] of Object.entries(step) as [ResourceId, number][]) {
      if ((running[res] ?? 0) + amount > state.resources[res]) {
        ok = false;
        break;
      }
    }
    if (!ok) break;
    for (const [res, amount] of Object.entries(step) as [ResourceId, number][]) {
      running[res] = (running[res] ?? 0) + amount;
    }
    count++;
  }
  return count;
}

export function getOfflineCapMinutes(state: GameState): number {
  return getOfflineCapMinutesForLevel(state.buffs.offlineBoost);
}

export function getResourceCaps(state: GameState): ResourceBag {
  const mult = Math.pow(1.4, state.buffs.capBoost);
  return {
    wood: Math.floor(200 * mult),
    food: Math.floor(150 * mult),
    stone: Math.floor(100 * mult),
    iron: Math.floor(60 * mult),
    crystal: Number.POSITIVE_INFINITY,
    treasure: Number.POSITIVE_INFINITY,
  };
}

export function getMythicAuraMult(state: GameState): number {
  return Math.pow(1.25, state.buffs.mythicAura);
}

export function getGlobalProdMultiplier(state: GameState): number {
  const labBonus = 1 + state.facilities.arcaneLab * 0.1;
  const prodBuff = 1 + state.buffs.prodBoost * 0.15;
  return labBonus * prodBuff * getMythicAuraMult(state);
}

function getAutoChopRate(state: GameState): number {
  if (state.facilities.cabin <= 0) return 0;
  return state.facilities.cabin * 0.1 * getGlobalProdMultiplier(state);
}

export function getAutoChopIntervalSec(state: GameState): number {
  if (state.facilities.cabin <= 0) return Number.POSITIVE_INFINITY;
  const rawRate = getAutoChopRate(state);
  if (rawRate <= 5) return 1 / rawRate;
  return 0.2;
}

export function getChopAmount(state: GameState): number {
  return Math.max(1, Math.floor((1 + state.buffs.tapBoost) * getMythicAuraMult(state)));
}

export function getAutoChopYield(state: GameState): number {
  if (state.facilities.cabin <= 0) return 0;
  const rawRate = getAutoChopRate(state);
  if (rawRate <= 5) return 1;
  return rawRate * 0.2;
}

export function getProductionRates(state: GameState): ResourceBag {
  const f = state.facilities;
  const globalMult = getGlobalProdMultiplier(state);
  const mythic = getMythicAuraMult(state);

  const woodRate = f.cabin > 0 ? getAutoChopYield(state) / getAutoChopIntervalSec(state) : 0;
  const foodBase = f.farm * 0.25;
  const stoneBase = f.mine * 0.15;
  const ironBase = f.mine * 0.08;
  const crystalBase = f.arcaneLab * 0.05;

  return {
    wood: woodRate,
    food: foodBase * globalMult,
    stone: stoneBase * globalMult,
    iron: ironBase * globalMult,
    crystal: crystalBase * (1 + state.buffs.prodBoost * 0.1) * mythic,
    treasure: 0,
  };
}

export function getRosterCapacity(state: GameState): number {
  if (state.facilities.inn <= 0) return 0;
  return 5 + state.facilities.inn * 2;
}

export function getVisitorIntervalSec(state: GameState): number {
  if (state.facilities.inn <= 0) return Number.POSITIVE_INFINITY;
  return Math.max(8, 30 - state.facilities.inn * 2.0 - state.buffs.innSpeed * 2.0);
}

export function getSummonFoodCost(state: GameState): number {
  const score = getTownScore(state);
  return Math.max(10, Math.floor(12 + score * 0.8));
}

export function getPartyCapacity(state: GameState): number {
  return Math.min(5, Math.max(2, state.facilities.guild + 1));
}

export function getWeaponMultiplier(state: GameState): number {
  const synergy = 1 + state.buffs.shopSynergy * 0.15;
  return 1 + state.facilities.weaponShop * 0.1 * synergy;
}

export function getArmorMultiplier(state: GameState): number {
  const synergy = 1 + state.buffs.shopSynergy * 0.15;
  return 1 + state.facilities.armorShop * 0.1 * synergy;
}

export function getAdventurerBuffMultiplier(state: GameState): number {
  return (1 + state.buffs.adventurerPower * 0.12) * getMythicAuraMult(state);
}

export function getAdventurerEffectiveStats(
  adv: Adventurer,
  state: GameState,
): StatBlock {
  const atkShop = getWeaponMultiplier(state);
  const defShop = getArmorMultiplier(state);
  const buffMult = getAdventurerBuffMultiplier(state);
  return {
    hp: Math.max(1, Math.round(adv.baseStats.hp * defShop * buffMult)),
    atk: Math.max(1, Math.round(adv.baseStats.atk * atkShop * buffMult)),
    def: Math.max(0, Math.round(adv.baseStats.def * defShop * buffMult)),
    spd: Number((adv.baseStats.spd * (1 + state.buffs.adventurerPower * 0.03)).toFixed(2)),
  };
}

export function getAdventurerEffectivePower(adv: Adventurer, state: GameState): number {
  const s = getAdventurerEffectiveStats(adv, state);
  return Math.round(s.hp * 0.45 + s.atk * 4.2 + s.def * 2.5 + s.spd * 12);
}

export function getVisitorLevelRange(state: GameState): { min: number; max: number } {
  const score = getTownScore(state);
  const elite = state.buffs.eliteVisitor;
  const grandMult = Math.pow(1.25, state.buffs.grandEmpire);
  const rawMin = Math.max(1, Math.floor(score / 4) - 1);
  const span = Math.min(8, 4 + Math.floor(score / 25)) + elite;
  const min = Math.max(1, Math.round((rawMin + elite) * grandMult));
  const max = Math.max(min + 1, Math.round((rawMin + elite + span) * grandMult));
  return { min, max };
}

export function rollVisitorLevel(
  min: number,
  max: number,
  rng: RngFn = Math.random,
): number {
  const span = Math.max(0, max - min);
  if (span === 0) return min;
  const weights: number[] = [];
  let totalWeight = 0;
  for (let i = 0; i <= span; i++) {
    const w = Math.pow(0.55, i);
    weights.push(w);
    totalWeight += w;
  }
  let roll = Math.min(0.999999999, Math.max(0, rng())) * totalWeight;
  for (let i = 0; i <= span; i++) {
    roll -= weights[i];
    if (roll <= 0) return min + i;
  }
  return max;
}

export function getLevelStatScale(level: number): number {
  const n = Math.max(0, level - 1);
  return 1 + 0.24 * n + (Math.pow(1.07, n) - 1) * 0.45;
}

export function generateVisitor(
  state: GameState,
  idNumber: number,
  rng: RngFn = Math.random,
): Adventurer {
  const score = getTownScore(state);
  const { min, max } = getVisitorLevelRange(state);
  const level = rollVisitorLevel(min, max, rng);
  const scale = getLevelStatScale(level);
  const pick = <T,>(arr: T[]): T =>
    arr[Math.min(arr.length - 1, Math.max(0, Math.floor(rng() * arr.length)))];
  const job: AdventurerJob = pick(JOB_ORDER);
  const jobDef = JOBS[job];
  const name = pick(ADVENTURER_NAMES);
  const trait = pick(ADVENTURER_TRAITS);

  const rollStat = () => 0.9 + rng() * 0.22;
  const rHp = rollStat();
  const rAtk = rollStat();
  const rDef = rollStat();
  const rSpd = 0.92 + rng() * 0.18;

  const baseStats: StatBlock = {
    hp: Math.max(10, Math.round(jobDef.baseStats.hp * scale * rHp * (trait.mult.hp ?? 1))),
    atk: Math.max(2, Math.round(jobDef.baseStats.atk * scale * rAtk * (trait.mult.atk ?? 1))),
    def: Math.max(1, Math.round(jobDef.baseStats.def * scale * rDef * (trait.mult.def ?? 1))),
    spd: Number((jobDef.baseStats.spd * rSpd * (trait.mult.spd ?? 1)).toFixed(2)),
  };

  const powerScore = Math.round(
    baseStats.hp * 0.45 + baseStats.atk * 4.2 + baseStats.def * 2.5 + baseStats.spd * 12,
  );

  return {
    id: `adv_${idNumber}`,
    name,
    job,
    level,
    trait,
    arrivedTownScore: score,
    baseStats,
    powerScore,
  };
}

export function getBuffCost(id: BuffId, level: number): number {
  const def = BUFFS[id];
  return Math.floor(def.baseCost * Math.pow(def.costGrowth, level));
}

export function getExpeditionFoodCost(state: GameState, partyCount?: number): number {
  const count = partyCount ?? Math.max(1, state.partyIds.length);
  const efficiency = Math.pow(0.92, state.buffs.foodEfficiency);
  const guildDiscount = Math.max(0.7, 1 - Math.max(0, state.facilities.guild - 1) * 0.05);
  return Math.max(5, Math.round((10 + count * 5) * efficiency * guildDiscount));
}

export function getPartyTreasureBonus(state: GameState): number {
  let bonus = 1 + state.buffs.treasureMult * 0.15;
  bonus *= getMythicAuraMult(state);
  const party = state.roster.filter((a) => state.partyIds.includes(a.id));
  let rogueAdd = 0;
  for (const member of party) {
    if (member.job === 'rogue') rogueAdd += 0.12;
    const tBonus = member.trait?.mult?.treasure;
    if (tBonus) rogueAdd += tBonus;
  }
  return bonus * (1 + rogueAdd);
}

export function getFloorBaseTreasure(floor: number): number {
  return Math.max(1, Math.floor(1.1 * Math.pow(1.2, floor - 1) + 0.15 * floor));
}

export function getFloorBaseCrystal(floor: number): number {
  if (floor < 3) return 0;
  return Math.max(1, Math.floor(0.8 * Math.pow(1.1, floor - 3)));
}

export function getDungeonSpeedMultiplier(state: GameState): number {
  return (1 + state.buffs.dungeonSpeed * 0.15) * (1 + Math.max(0, state.facilities.guild - 1) * 0.06);
}
