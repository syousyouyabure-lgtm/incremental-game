import {
  BOSS_NAMES,
  DUNGEON_BIOMES,
  ENEMY_PREFIXES,
  GOBLIN_NAMES,
} from './config.ts';
import {
  getAdventurerEffectiveStats,
  getDungeonSpeedMultiplier,
  getExpeditionFoodCost,
  getFloorBaseCrystal,
  getFloorBaseTreasure,
  getPartyTreasureBonus,
} from './formulas.ts';
import type { RngFn } from './formulas.ts';
import type {
  CombatUnit,
  DungeonEnemy,
  DungeonFloor,
  DungeonRoom,
  GameState,
} from './types.ts';

const MAX_LOGS = 20;

function pushLog(state: GameState, text: string): void {
  state.dungeon.logs = [text, ...state.dungeon.logs].slice(0, MAX_LOGS);
}

function pushFloat(
  state: GameState,
  target: 'party' | 'enemy' | 'banner',
  text: string,
  color: string,
): void {
  const id = state.nextFloatingId++;
  state.dungeon.floatingTexts = [
    ...state.dungeon.floatingTexts.slice(-6),
    { id, target, text, color, ttl: 0.9 },
  ];
}

export function generateFloor(floorNumber: number, rng: RngFn = Math.random): DungeonFloor {
  const biomeIndex = Math.floor((floorNumber - 1) / 5) % DUNGEON_BIOMES.length;
  const biome = DUNGEON_BIOMES[biomeIndex];
  const isBossFloor = floorNumber % 5 === 0;
  const scale = Math.pow(1.14, floorNumber - 1) * (1 + 0.06 * (floorNumber - 1));
  const baseTreasure = getFloorBaseTreasure(floorNumber);
  const baseCrystal = getFloorBaseCrystal(floorNumber);

  const makeEnemy = (idx: number, isBoss: boolean): DungeonEnemy => {
    const prefix = ENEMY_PREFIXES[Math.floor(rng() * ENEMY_PREFIXES.length)];
    const pool = isBoss ? BOSS_NAMES : GOBLIN_NAMES;
    const baseName = pool[Math.floor(rng() * pool.length)];
    const jitter = 0.92 + rng() * 0.18;
    const hp = Math.max(10, Math.round((isBoss ? 76 : 26) * scale * jitter));
    const atk = Math.max(2, Math.round((isBoss ? 10.5 : 6.8) * scale * jitter));
    const def = Math.max(1, Math.round((isBoss ? 3.2 : 1.8) * scale * jitter));
    const spd = Number(((isBoss ? 1.0 : 0.92) + rng() * 0.16).toFixed(2));
    return {
      id: `f${floorNumber}_e${idx}`,
      name: isBoss ? `【BOSS】${baseName}` : `${prefix}${baseName}`,
      sprite: isBoss ? 'enemy_boss' : 'enemy_goblin',
      isBoss,
      maxHp: hp,
      hp,
      atk,
      def,
      spd,
      treasure: Math.max(1, Math.floor(baseTreasure * (isBoss ? 1.15 : 0.25))),
      crystal: isBoss && floorNumber >= 3 ? Math.max(1, baseCrystal) : 0,
      flashTimer: 0,
    };
  };

  const rooms: DungeonRoom[] = [];
  const totalRooms = isBossFloor ? 4 : 3;

  for (let i = 0; i < totalRooms; i++) {
    if (isBossFloor && i === totalRooms - 1) {
      rooms.push({
        index: i,
        type: 'boss',
        cleared: false,
        enemies: [makeEnemy(i * 10, true)],
        treasureBonus: Math.floor(baseTreasure * 0.5),
        crystalBonus: floorNumber >= 3 ? Math.max(1, baseCrystal) : 0,
        healRatio: 0,
        turnCount: 0,
      });
      continue;
    }

    if (i === 1) {
      const roll = rng();
      if (roll < 0.38) {
        rooms.push({
          index: i,
          type: 'treasure',
          cleared: false,
          enemies: [],
          treasureBonus: Math.max(2, Math.floor(baseTreasure * 0.45)),
          crystalBonus: floorNumber >= 3 && rng() < 0.5 ? Math.max(1, Math.ceil(baseCrystal * 0.6)) : 0,
          healRatio: 0,
          turnCount: 0,
        });
        continue;
      }
      if (roll < 0.62) {
        rooms.push({
          index: i,
          type: 'shrine',
          cleared: false,
          enemies: [],
          treasureBonus: 0,
          crystalBonus: 0,
          healRatio: 0.38,
          turnCount: 0,
        });
        continue;
      }
    }

    const enemyCount = floorNumber >= 3 && rng() < 0.65 ? 2 : 1;
    const enemies = Array.from({ length: enemyCount }, (_, k) => makeEnemy(i * 10 + k, false));
    rooms.push({
      index: i,
      type: 'battle',
      cleared: false,
      enemies,
      treasureBonus: 0,
      crystalBonus: 0,
      healRatio: 0,
      turnCount: 0,
    });
  }

  return {
    floor: floorNumber,
    biome,
    rooms,
    currentRoomIndex: 0,
    isBossFloor,
  };
}

export function buildPartyCombatUnits(state: GameState): CombatUnit[] {
  const members = state.roster.filter((a) => state.partyIds.includes(a.id));
  return members.map((adv) => {
    const s = getAdventurerEffectiveStats(adv, state);
    return {
      adventurerId: adv.id,
      name: adv.name,
      job: adv.job,
      maxHp: s.hp,
      hp: s.hp,
      atk: s.atk,
      def: s.def,
      spd: s.spd,
      flashTimer: 0,
    };
  });
}

export function startDungeonRun(
  state: GameState,
  rng: RngFn = Math.random,
): { ok: boolean; reason?: string } {
  if (state.facilities.guild <= 0) {
    return { ok: false, reason: '冒険者ギルドを建設すると出撃できます。' };
  }
  if (state.dungeon.status === 'running') {
    return { ok: false, reason: 'すでに迷宮を探索中です。' };
  }
  const units = buildPartyCombatUnits(state);
  if (units.length === 0) {
    return { ok: false, reason: 'パーティに冒険者を1人以上編成してください。' };
  }
  const foodCost = getExpeditionFoodCost(state, units.length);
  if (state.resources.food < foodCost) {
    return { ok: false, reason: `食料が足りません（必要: ${foodCost}）。` };
  }

  state.resources.food -= foodCost;
  state.dungeon.status = 'running';
  state.dungeon.units = units;
  state.dungeon.currentFloor = generateFloor(1, rng);
  state.dungeon.turnTimer = 0.25;
  state.dungeon.blitzMode = false;
  state.dungeon.securedRewards = { treasure: 0, crystal: 0 };
  state.dungeon.currentFloorPending = { treasure: 0, crystal: 0 };
  state.dungeon.autoRestartTimer = 0;
  state.dungeon.totalRuns += 1;
  pushLog(state, `1F「${state.dungeon.currentFloor.biome.name}」へ出撃（食料 -${foodCost}）`);
  return { ok: true };
}

function finalizeRun(
  state: GameState,
  outcome: 'wipe' | 'retreat',
): void {
  const floorNum = state.dungeon.currentFloor?.floor ?? 1;
  const clearedFloor = Math.max(0, floorNum - 1);
  const secured = { ...state.dungeon.securedRewards };
  const lost = { ...state.dungeon.currentFloorPending };

  state.resources.treasure += secured.treasure;
  state.totalEarned.treasure += secured.treasure;
  state.resources.crystal += secured.crystal;
  state.totalEarned.crystal += secured.crystal;

  if (clearedFloor > state.dungeon.bestFloor) {
    state.dungeon.bestFloor = clearedFloor;
  }

  if (secured.treasure > 0) {
    state.unlocked.resources.treasure = true;
    state.unlocked.tabs.treasure = true;
  }
  if (secured.crystal > 0) {
    state.unlocked.resources.crystal = true;
  }

  state.dungeon.lastResult = {
    outcome,
    endedFloor: floorNum,
    clearedFloor,
    secured,
    lost,
    timestamp: Date.now(),
  };

  if (outcome === 'wipe') {
    pushLog(
      state,
      `${floorNum}Fで全滅… ${clearedFloor}Fまでの宝物 ${secured.treasure} を持ち帰った（${floorNum}F未確保 ${lost.treasure} は喪失）`,
    );
    pushFloat(state, 'banner', `帰還! +${secured.treasure} 宝物`, '#F6C453');
  } else {
    pushLog(
      state,
      `${floorNum}Fで撤退。${clearedFloor}Fまでの宝物 ${secured.treasure} を持ち帰った`,
    );
  }

  state.dungeon.status = 'idle';
  state.dungeon.currentFloor = null;
  state.dungeon.units = [];
  state.dungeon.currentFloorPending = { treasure: 0, crystal: 0 };
  state.dungeon.blitzMode = false;

  if (outcome === 'wipe' && state.buffs.autoDispatch >= 1 && state.dungeon.autoDispatch) {
    state.dungeon.autoRestartTimer = 1.2;
  } else {
    state.dungeon.autoRestartTimer = 0;
  }
}

export function retreatDungeon(state: GameState): void {
  if (state.dungeon.status !== 'running') return;
  finalizeRun(state, 'retreat');
}

function calcDamage(atk: number, def: number): number {
  const reduced = atk - def * 0.45;
  const floorDmg = atk * 0.18;
  return Math.max(1, Math.round(Math.max(reduced, floorDmg)));
}

function isTrivialRoom(units: CombatUnit[], room: DungeonRoom): boolean {
  if (room.enemies.length === 0) return true;
  const partyAtk = units.reduce((acc, u) => acc + (u.hp > 0 ? u.atk : 0), 0);
  const totalEnemyHp = room.enemies.reduce((acc, e) => acc + (e.hp > 0 ? e.hp : 0), 0);
  const totalEnemyAtk = room.enemies.reduce((acc, e) => acc + (e.hp > 0 ? e.atk : 0), 0);
  const avgDef =
    units.reduce((acc, u) => acc + (u.hp > 0 ? u.def : 0), 0) /
    Math.max(1, units.filter((u) => u.hp > 0).length);
  return partyAtk >= totalEnemyHp * 1.15 && totalEnemyAtk <= avgDef * 1.8;
}

function resolveTurn(state: GameState, rng: RngFn): void {
  const floor = state.dungeon.currentFloor;
  if (!floor) return;
  const room = floor.rooms[floor.currentRoomIndex];
  const treasureMult = getPartyTreasureBonus(state);
  const crystalMult = 1 + state.buffs.crystalFinder * 0.25;

  if (room.type === 'treasure') {
    const tr = Math.max(1, Math.floor(room.treasureBonus * treasureMult));
    const cr = Math.floor(room.crystalBonus * crystalMult);
    state.dungeon.currentFloorPending.treasure += tr;
    state.dungeon.currentFloorPending.crystal += cr;
    room.cleared = true;
    pushLog(state, `${floor.floor}F 宝箱を発見！ 宝物 +${tr}${cr > 0 ? ` / 魔晶石 +${cr}` : ''}`);
    pushFloat(state, 'enemy', `宝箱 +${tr}`, '#F6C453');
    advanceRoomOrFloor(state, rng);
    return;
  }

  if (room.type === 'shrine') {
    for (const u of state.dungeon.units) {
      if (u.hp > 0) {
        u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * room.healRatio));
      }
    }
    room.cleared = true;
    pushLog(state, `${floor.floor}F 癒しの泉でパーティのHPが回復した`);
    pushFloat(state, 'party', '回復！', '#7BE495');
    advanceRoomOrFloor(state, rng);
    return;
  }

  // Battle / Boss combat turn
  const aliveUnits = state.dungeon.units.filter((u) => u.hp > 0);
  const aliveEnemies = room.enemies.filter((e) => e.hp > 0);

  if (aliveUnits.length === 0) {
    finalizeRun(state, 'wipe');
    return;
  }
  if (aliveEnemies.length === 0) {
    room.cleared = true;
    advanceRoomOrFloor(state, rng);
    return;
  }

  room.turnCount = (room.turnCount ?? 0) + 1;
  const turn = room.turnCount;

  // Party actions (faster units strike naturally)
  let totalDealt = 0;
  for (const unit of aliveUnits) {
    const currentEnemies = room.enemies.filter((e) => e.hp > 0);
    if (currentEnemies.length === 0) break;

    if (unit.job === 'cleric' && turn % 2 === 1) {
      const injured = aliveUnits
        .filter((u) => u.hp > 0 && u.hp < u.maxHp * 0.72)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (injured) {
        const heal = Math.max(4, Math.round(unit.atk * 1.3 + injured.maxHp * 0.1));
        injured.hp = Math.min(injured.maxHp, injured.hp + heal);
        pushFloat(state, 'party', `+${heal}`, '#7BE495');
        continue;
      }
    }

    if (unit.job === 'mage') {
      for (const e of currentEnemies) {
        const dmg = Math.max(1, Math.round(calcDamage(unit.atk * 0.85, e.def * 0.6)));
        e.hp = Math.max(0, e.hp - dmg);
        e.flashTimer = 0.18;
        totalDealt += dmg;
      }
      continue;
    }

    const target = currentEnemies[0];
    let atkPower = unit.atk;
    if (unit.job === 'swordsman' && rng() < 0.25) {
      atkPower *= 1.8;
    } else if (unit.job === 'rogue') {
      atkPower *= 1 + Math.min(0.45, (unit.spd - 1) * 0.6);
    }
    const dmg = calcDamage(atkPower, target.def);
    target.hp = Math.max(0, target.hp - dmg);
    target.flashTimer = 0.18;
    totalDealt += dmg;
  }

  if (totalDealt > 0) {
    pushFloat(state, 'enemy', `-${totalDealt}`, '#FFF4D6');
  }

  // Collect defeated enemy drops into currentFloorPending (not yet secured!)
  const stillAlive = room.enemies.filter((e) => e.hp > 0);
  if (stillAlive.length === 0) {
    const tr = room.enemies.reduce(
      (acc, e) => acc + Math.floor(e.treasure * treasureMult),
      Math.floor(room.treasureBonus * treasureMult),
    );
    const cr = room.enemies.reduce(
      (acc, e) => acc + Math.floor(e.crystal * crystalMult),
      Math.floor(room.crystalBonus * crystalMult),
    );
    state.dungeon.currentFloorPending.treasure += tr;
    state.dungeon.currentFloorPending.crystal += cr;
    room.cleared = true;
    if (room.type === 'boss') {
      pushLog(state, `${floor.floor}F BOSS撃破！ 未確保宝物 +${tr}`);
    }
    advanceRoomOrFloor(state, rng);
    return;
  }

  // Enemy counter-attacks (enrage from turn 15 prevents infinite stalemates)
  if (turn === 15) {
    pushLog(state, `${floor.floor}F 長期戦！敵が狂暴化した！`);
  }
  const enrageMult = turn >= 15 ? 1 + (turn - 14) * 0.2 : 1;
  let totalTaken = 0;
  for (const enemy of stillAlive) {
    const targets = state.dungeon.units.filter((u) => u.hp > 0);
    if (targets.length === 0) break;

    // Warriors attract aggro ~60% of the time.
    const warriors = targets.filter((u) => u.job === 'warrior');
    let target = targets[Math.floor(rng() * targets.length)];
    if (warriors.length > 0 && rng() < 0.6) {
      target = warriors[Math.floor(rng() * warriors.length)];
    }
    let dmg = calcDamage(enemy.atk * enrageMult, target.def);
    if (target.job === 'warrior') {
      dmg = Math.max(1, Math.round(dmg * 0.85));
    }
    target.hp = Math.max(0, target.hp - dmg);
    target.flashTimer = 0.2;
    totalTaken += dmg;
  }

  if (totalTaken > 0) {
    pushFloat(state, 'party', `-${totalTaken}`, '#FF8A80');
  }

  if (state.dungeon.units.every((u) => u.hp <= 0)) {
    finalizeRun(state, 'wipe');
  }
}

function advanceRoomOrFloor(state: GameState, rng: RngFn): void {
  const floor = state.dungeon.currentFloor;
  if (!floor) return;

  if (floor.currentRoomIndex + 1 < floor.rooms.length) {
    floor.currentRoomIndex += 1;
    return;
  }

  // Floor cleared! Move pending rewards into securedRewards + floor clear bonus.
  const treasureMult = getPartyTreasureBonus(state);
  const crystalMult = 1 + state.buffs.crystalFinder * 0.25;
  const clearTreasure = Math.max(
    1,
    Math.floor(getFloorBaseTreasure(floor.floor) * 0.55 * treasureMult),
  );
  const clearCrystal = Math.floor(getFloorBaseCrystal(floor.floor) * 0.5 * crystalMult);

  state.dungeon.securedRewards.treasure += state.dungeon.currentFloorPending.treasure + clearTreasure;
  state.dungeon.securedRewards.crystal += state.dungeon.currentFloorPending.crystal + clearCrystal;
  state.dungeon.currentFloorPending = { treasure: 0, crystal: 0 };

  if (floor.floor > state.dungeon.bestFloor) {
    state.dungeon.bestFloor = floor.floor;
  }

  // Breather heal between floors (base 8% + floorRecovery +6%/Lv).
  const healRatio = Math.min(1, 0.08 + state.buffs.floorRecovery * 0.06);
  for (const u of state.dungeon.units) {
    if (u.hp > 0) {
      u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * healRatio));
    }
  }

  const nextFloorNum = floor.floor + 1;
  state.dungeon.currentFloor = generateFloor(nextFloorNum, rng);
  pushLog(
    state,
    `${floor.floor}F突破！（確保宝物 計${state.dungeon.securedRewards.treasure}）→ ${nextFloorNum}Fへ`,
  );
}

export function stepDungeon(
  state: GameState,
  dtSec: number,
  rng: RngFn = Math.random,
): void {
  // Decay visual timers
  for (const u of state.dungeon.units) {
    if (u.flashTimer > 0) u.flashTimer = Math.max(0, u.flashTimer - dtSec);
  }
  if (state.dungeon.currentFloor) {
    const room = state.dungeon.currentFloor.rooms[state.dungeon.currentFloor.currentRoomIndex];
    if (room) {
      for (const e of room.enemies) {
        if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - dtSec);
      }
    }
  }
  state.dungeon.floatingTexts = state.dungeon.floatingTexts
    .map((f) => ({ ...f, ttl: f.ttl - dtSec }))
    .filter((f) => f.ttl > 0);

  if (state.dungeon.status === 'idle') {
    if (
      state.buffs.autoDispatch >= 1 &&
      state.dungeon.autoDispatch &&
      state.dungeon.autoRestartTimer > 0
    ) {
      state.dungeon.autoRestartTimer -= dtSec;
      if (state.dungeon.autoRestartTimer <= 0) {
        const started = startDungeonRun(state, rng);
        if (!started.ok) {
          state.dungeon.autoRestartTimer = 0;
        }
      }
    }
    return;
  }

  const speedMult = getDungeonSpeedMultiplier(state);
  let remaining = dtSec;
  let safety = 0;

  while (remaining > 0 && state.dungeon.status === 'running' && safety < 120) {
    safety++;
    const floor = state.dungeon.currentFloor;
    if (!floor) break;
    const room = floor.rooms[floor.currentRoomIndex];
    const trivial = isTrivialRoom(state.dungeon.units, room);
    state.dungeon.blitzMode = trivial;

    const baseInterval = trivial ? 0.22 : 0.72;
    const stepInterval = Math.max(0.08, baseInterval / speedMult);

    state.dungeon.turnTimer -= remaining;
    if (state.dungeon.turnTimer <= 0) {
      remaining = Math.abs(state.dungeon.turnTimer);
      resolveTurn(state, rng);
      state.dungeon.turnTimer = stepInterval;
    } else {
      remaining = 0;
    }
  }
}
