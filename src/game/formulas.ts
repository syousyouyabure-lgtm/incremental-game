import {
  ADVENTURER_NAMES,
  ADVENTURER_TRAITS,
  BUFFS,
  CLOCKTOWER_MINUTES,
  FACILITIES,
  FACILITY_ORDER,
  JOBS,
  JOB_ORDER,
} from './config.ts';
import type {
  Adventurer,
  AdventurerGrade,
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
  // Starts with 1 woodcutter at the beginning tree before any cabin is built.
  let workers = 1;
  for (const id of FACILITY_ORDER) {
    workers += state.facilities[id];
  }
  return workers;
}

export function getFacilityCost(id: FacilityId, level: number): Partial<ResourceBag> {
  const def = FACILITIES[id];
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
  for (let i = 0; i < count; i++) {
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
  const running: Partial<ResourceBag> = {};
  let count = 0;
  for (let i = 0; i < limit; i++) {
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
  const lv = state.facilities.clocktower;
  let base = 0;
  if (lv < CLOCKTOWER_MINUTES.length) {
    base = CLOCKTOWER_MINUTES[lv];
  } else {
    base =
      CLOCKTOWER_MINUTES[CLOCKTOWER_MINUTES.length - 1] +
      (lv - (CLOCKTOWER_MINUTES.length - 1)) * 360;
  }
  return base + state.buffs.offlineBoost * 30;
}

export function getResourceCaps(state: GameState): ResourceBag {
  const wh = state.facilities.warehouse;
  const mult = (1 + wh * 0.6 + wh * wh * 0.08) * (1 + state.buffs.capBoost * 0.5);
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
  return Math.pow(1.75, state.buffs.mythicAura);
}

export function getAutoChopIntervalSec(state: GameState): number {
  const cabin = state.facilities.cabin;
  if (cabin <= 0) return Number.POSITIVE_INFINITY;
  return 10 / cabin;
}

export function getChopAmount(state: GameState): number {
  const cabin = state.facilities.cabin;
  const tapMult = 1 + state.buffs.tapBoost * 0.8;
  const mythic = getMythicAuraMult(state);
  const base = cabin <= 1 ? 1 : 1 + (cabin - 1) * 0.8 + Math.pow(cabin - 1, 1.35) * 0.35;
  return Math.max(1, Math.floor(base * tapMult * mythic));
}

export function getAutoChopYield(state: GameState): number {
  const labBonus = 1 + state.facilities.arcaneLab * 0.25;
  const prodBuff = 1 + state.buffs.prodBoost * 0.35;
  return Math.max(1, Math.floor(getChopAmount(state) * labBonus * prodBuff));
}

export function getProductionRates(state: GameState): ResourceBag {
  const f = state.facilities;
  const labBonus = 1 + f.arcaneLab * 0.25;
  const prodBuff = 1 + state.buffs.prodBoost * 0.35;
  const mythic = getMythicAuraMult(state);
  const globalMult = labBonus * prodBuff * mythic;

  const woodRate = f.cabin > 0 ? getAutoChopYield(state) / getAutoChopIntervalSec(state) : 0;
  const foodBase = f.farm > 0 ? f.farm * 2.0 * (1 + f.farm * 0.08) : 0;
  const stoneBase = f.mine > 0 ? f.mine * 1.4 * (1 + f.mine * 0.07) : 0;
  const ironBase = f.mine > 0 ? f.mine * 0.75 * (1 + f.mine * 0.06) : 0;
  const crystalBase = f.arcaneLab > 0 ? f.arcaneLab * 0.25 * (1 + f.arcaneLab * 0.1) : 0;

  return {
    wood: woodRate,
    food: foodBase * globalMult,
    stone: stoneBase * globalMult,
    iron: ironBase * globalMult,
    crystal: crystalBase * (1 + state.buffs.prodBoost * 0.25) * mythic,
    treasure: 0,
  };
}

export function getRosterCapacity(state: GameState): number {
  if (state.facilities.inn <= 0) return 0;
  return 5 + state.facilities.inn * 2;
}

export function getVisitorIntervalSec(state: GameState): number {
  if (state.facilities.inn <= 0) return Number.POSITIVE_INFINITY;
  return Math.max(6, 28 - state.facilities.inn * 2.2 - state.buffs.innSpeed * 2.5);
}

export function getSummonFoodCost(state: GameState): number {
  const score = getTownScore(state);
  return Math.max(15, Math.floor(20 + score * 2.2));
}

export function getPartyCapacity(state: GameState): number {
  return 2 + state.buffs.partySlot;
}

export function getWeaponMultiplier(state: GameState): number {
  const synergy = 1 + state.buffs.shopSynergy * 0.3;
  return 1 + state.facilities.weaponShop * 0.22 * synergy;
}

export function getArmorMultiplier(state: GameState): number {
  const synergy = 1 + state.buffs.shopSynergy * 0.3;
  return 1 + state.facilities.armorShop * 0.24 * synergy;
}

export function getAdventurerBuffMultiplier(state: GameState): number {
  return (1 + state.buffs.adventurerPower * 0.25) * getMythicAuraMult(state);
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
    spd: Number((adv.baseStats.spd * (1 + state.buffs.adventurerPower * 0.05)).toFixed(2)),
  };
}

export function getAdventurerEffectivePower(adv: Adventurer, state: GameState): number {
  const s = getAdventurerEffectiveStats(adv, state);
  return Math.round(s.hp * 0.45 + s.atk * 4.2 + s.def * 2.5 + s.spd * 12);
}

export function getVisitorBaseScale(state: GameState): number {
  const score = getTownScore(state);
  const grand = Math.pow(1.65, state.buffs.grandEmpire);
  return Math.pow(1.06, score) * (1 + 0.12 * score) * grand;
}

function gradeFromAvgRoll(avg: number): AdventurerGrade {
  if (avg >= 1.28) return '★';
  if (avg >= 1.15) return 'S';
  if (avg >= 1.05) return 'A';
  if (avg >= 0.94) return 'B';
  return 'C';
}

export function generateVisitor(
  state: GameState,
  idNumber: number,
  rng: RngFn = Math.random,
): Adventurer {
  const score = getTownScore(state);
  const scale = getVisitorBaseScale(state);
  const pick = <T,>(arr: T[]): T =>
    arr[Math.min(arr.length - 1, Math.max(0, Math.floor(rng() * arr.length)))];
  const job: AdventurerJob = pick(JOB_ORDER);
  const jobDef = JOBS[job];
  const name = pick(ADVENTURER_NAMES);
  const trait = pick(ADVENTURER_TRAITS);

  const minRoll = 0.78 + state.buffs.eliteVisitor * 0.06;
  const maxRoll = 1.32 + state.buffs.eliteVisitor * 0.1;
  const roll = () => minRoll + rng() * (maxRoll - minRoll);

  const rHp = roll();
  const rAtk = roll();
  const rDef = roll();
  const rSpd = 0.88 + rng() * 0.28 + state.buffs.eliteVisitor * 0.02;

  const baseStats: StatBlock = {
    hp: Math.max(10, Math.round(jobDef.baseStats.hp * scale * rHp * (trait.mult.hp ?? 1))),
    atk: Math.max(2, Math.round(jobDef.baseStats.atk * scale * rAtk * (trait.mult.atk ?? 1))),
    def: Math.max(1, Math.round(jobDef.baseStats.def * scale * rDef * (trait.mult.def ?? 1))),
    spd: Number((jobDef.baseStats.spd * rSpd * (trait.mult.spd ?? 1)).toFixed(2)),
  };

  const avg = (rHp + rAtk + rDef) / 3;
  const powerScore = Math.round(
    baseStats.hp * 0.45 + baseStats.atk * 4.2 + baseStats.def * 2.5 + baseStats.spd * 12,
  );

  return {
    id: `adv_${idNumber}`,
    name,
    job,
    grade: gradeFromAvgRoll(avg),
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
  const efficiency = Math.pow(0.88, state.buffs.foodEfficiency);
  const guildDiscount = Math.max(0.65, 1 - Math.max(0, state.facilities.guild - 1) * 0.04);
  return Math.max(5, Math.round((16 + count * 9) * efficiency * guildDiscount));
}

export function getPartyTreasureBonus(state: GameState): number {
  let bonus = 1 + state.buffs.treasureMult * 0.4;
  bonus *= getMythicAuraMult(state);
  const party = state.roster.filter((a) => state.partyIds.includes(a.id));
  let rogueAdd = 0;
  for (const member of party) {
    if (member.job === 'rogue') rogueAdd += 0.18;
    const tBonus = member.trait?.mult?.treasure;
    if (tBonus) rogueAdd += tBonus;
  }
  return bonus * (1 + rogueAdd);
}

export function getFloorBaseTreasure(floor: number): number {
  return Math.floor(8 * Math.pow(1.22, floor - 1) * (1 + 0.22 * floor));
}

export function getFloorBaseCrystal(floor: number): number {
  if (floor < 2) return 0;
  return Math.max(1, Math.floor(0.9 * Math.pow(1.13, floor - 2)));
}

export function getDungeonSpeedMultiplier(state: GameState): number {
  return (1 + state.buffs.dungeonSpeed * 0.25) * (1 + Math.max(0, state.facilities.guild - 1) * 0.06);
}
