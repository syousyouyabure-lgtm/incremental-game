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
  DungeonActorRef,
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
  targetId?: string,
): void {
  const id = state.nextFloatingId++;
  state.dungeon.floatingTexts = [
    ...state.dungeon.floatingTexts.slice(-7),
    { id, target, targetId, text, color, ttl: 0.9 },
  ];
}

function isFastModeActive(state: GameState): boolean {
  return state.buffs.fastMode >= 1 && state.dungeon.fastMode;
}

function getEffectiveDungeonSpeed(state: GameState): number {
  return getDungeonSpeedMultiplier(state) * (isFastModeActive(state) ? 2.5 : 1);
}

export function generateFloor(floorNumber: number, rng: RngFn = Math.random): DungeonFloor {
  const biomeIndex = Math.floor((floorNumber - 1) / 5) % DUNGEON_BIOMES.length;
  const biome = DUNGEON_BIOMES[biomeIndex];
  const isBossFloor = floorNumber % 5 === 0;
  const scale = Math.pow(1.2, floorNumber - 1) * (1 + 0.08 * (floorNumber - 1));
  const baseTreasure = getFloorBaseTreasure(floorNumber);
  const baseCrystal = getFloorBaseCrystal(floorNumber);

  const makeEnemy = (idx: number, isBoss: boolean): DungeonEnemy => {
    const prefix = ENEMY_PREFIXES[Math.floor(rng() * ENEMY_PREFIXES.length)];
    const pool = isBoss ? BOSS_NAMES : GOBLIN_NAMES;
    const baseName = pool[Math.floor(rng() * pool.length)];
    const jitter = 0.92 + rng() * 0.18;
    const hp = Math.max(12, Math.round((isBoss ? 112 : 36) * scale * jitter));
    const atk = Math.max(3, Math.round((isBoss ? 14.5 : 9.2) * scale * jitter));
    const def = Math.max(1, Math.round((isBoss ? 4.5 : 2.5) * scale * jitter));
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
      treasure: isBoss ? Math.max(1, Math.floor(baseTreasure * 0.9)) : Math.floor(baseTreasure * 0.2),
      crystal: isBoss && floorNumber >= 3 ? Math.max(1, baseCrystal) : 0,
      flashTimer: 0,
      attackTimer: 0,
      hitEffect: null,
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
        treasureBonus: Math.max(1, Math.floor(baseTreasure * 0.6)),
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
          treasureBonus: Math.max(1, Math.floor(baseTreasure * 0.45)),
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
      attackTimer: 0,
      hitEffect: null,
    };
  });
}

function enterCurrentRoom(state: GameState): void {
  const floor = state.dungeon.currentFloor;
  if (!floor) return;
  const room = floor.rooms[floor.currentRoomIndex];
  const speed = getEffectiveDungeonSpeed(state);

  state.dungeon.phase = 'combat';
  state.dungeon.turnQueue = [];
  state.dungeon.activeActor = null;

  if (!room) return;
  if (room.type === 'treasure') {
    state.dungeon.actionBanner = '宝箱を見つけた！';
    state.dungeon.turnTimer = Math.max(0.16, 0.65 / speed);
  } else if (room.type === 'shrine') {
    state.dungeon.actionBanner = '癒しの泉を見つけた！';
    state.dungeon.turnTimer = Math.max(0.16, 0.65 / speed);
  } else if (room.type === 'boss') {
    state.dungeon.actionBanner = `${room.enemies[0]?.name ?? 'ボス'} が立ちはだかる！`;
    state.dungeon.turnTimer = Math.max(0.18, 0.72 / speed);
  } else {
    state.dungeon.actionBanner = `${floor.floor}F 部屋 ${floor.currentRoomIndex + 1}：敵が現れた！`;
    state.dungeon.turnTimer = Math.max(0.16, 0.58 / speed);
  }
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
  state.dungeon.blitzMode = isFastModeActive(state);
  state.dungeon.phase = 'combat';
  state.dungeon.turnQueue = [];
  state.dungeon.activeActor = null;
  state.dungeon.actionSeq = 0;
  state.dungeon.floatingTexts = [];
  state.dungeon.securedRewards = { treasure: 0, crystal: 0 };
  state.dungeon.currentFloorPending = { treasure: 0, crystal: 0 };
  state.dungeon.autoRestartTimer = 0;
  state.dungeon.totalRuns += 1;
  enterCurrentRoom(state);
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
    state.dungeon.actionBanner = `${floorNum}Fで全滅（${clearedFloor}Fまで持ち帰り）`;
  } else {
    pushLog(
      state,
      `${floorNum}Fで撤退。${clearedFloor}Fまでの宝物 ${secured.treasure} を持ち帰った`,
    );
    state.dungeon.actionBanner = `${floorNum}Fで撤退（${clearedFloor}Fまで持ち帰り）`;
  }

  state.dungeon.status = 'idle';
  state.dungeon.currentFloor = null;
  state.dungeon.units = [];
  state.dungeon.currentFloorPending = { treasure: 0, crystal: 0 };
  state.dungeon.phase = 'combat';
  state.dungeon.turnQueue = [];
  state.dungeon.activeActor = null;
  state.dungeon.blitzMode = isFastModeActive(state);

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

function isActorAlive(
  state: GameState,
  room: DungeonRoom,
  ref: DungeonActorRef,
): boolean {
  if (ref.side === 'party') {
    return state.dungeon.units.some((u) => u.adventurerId === ref.id && u.hp > 0);
  }
  return room.enemies.some((e) => e.id === ref.id && e.hp > 0);
}

function buildRoundQueue(state: GameState, room: DungeonRoom): DungeonActorRef[] {
  const entries: { ref: DungeonActorRef; spd: number; sideOrder: number }[] = [];
  for (const u of state.dungeon.units) {
    if (u.hp > 0) {
      entries.push({
        ref: { side: 'party', id: u.adventurerId },
        spd: u.spd,
        sideOrder: 0,
      });
    }
  }
  for (const e of room.enemies) {
    if (e.hp > 0) {
      entries.push({
        ref: { side: 'enemy', id: e.id },
        spd: e.spd,
        sideOrder: 1,
      });
    }
  }
  entries.sort((a, b) => {
    if (b.spd !== a.spd) return b.spd - a.spd;
    return a.sideOrder - b.sideOrder;
  });
  return entries.map((e) => e.ref);
}

function shiftNextAliveActor(
  state: GameState,
  room: DungeonRoom,
): DungeonActorRef | null {
  while (state.dungeon.turnQueue.length > 0) {
    const candidate = state.dungeon.turnQueue.shift()!;
    if (isActorAlive(state, room, candidate)) {
      return candidate;
    }
  }
  return null;
}

function resolveNextAction(state: GameState, rng: RngFn): void {
  const floor = state.dungeon.currentFloor;
  if (!floor) return;
  const room = floor.rooms[floor.currentRoomIndex];
  if (!room) return;

  const speed = getEffectiveDungeonSpeed(state);
  const actionInterval = Math.max(0.14, 0.75 / speed);
  const victoryInterval = Math.max(0.18, 0.75 / speed);
  const moveInterval = Math.max(0.2, 0.85 / speed);

  if (state.dungeon.phase === 'victory') {
    state.dungeon.phase = 'moving';
    state.dungeon.activeActor = null;
    state.dungeon.turnTimer = moveInterval;
    state.dungeon.actionBanner =
      floor.currentRoomIndex + 1 < floor.rooms.length
        ? '次の部屋へ進んでいる…'
        : `${floor.floor + 1}Fへ進んでいる…`;
    return;
  }

  if (state.dungeon.phase === 'moving') {
    advanceRoomOrFloor(state, rng);
    return;
  }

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
    state.dungeon.actionBanner = `宝箱を開けた！ 宝物 +${tr}${cr > 0 ? ` / 魔晶石 +${cr}` : ''}`;
    state.dungeon.phase = 'victory';
    state.dungeon.activeActor = null;
    state.dungeon.turnQueue = [];
    state.dungeon.turnTimer = victoryInterval;
    state.dungeon.actionSeq += 1;
    return;
  }

  if (room.type === 'shrine') {
    for (const u of state.dungeon.units) {
      if (u.hp > 0) {
        const heal = Math.round(u.maxHp * room.healRatio);
        u.hp = Math.min(u.maxHp, u.hp + heal);
        u.flashTimer = 0.36;
        u.hitEffect = 'heal';
        pushFloat(state, 'party', `+${heal}`, '#7BE495', u.adventurerId);
      }
    }
    room.cleared = true;
    pushLog(state, `${floor.floor}F 癒しの泉でパーティのHPが回復した`);
    state.dungeon.actionBanner = '癒しの泉でパーティのHPが回復した！';
    state.dungeon.phase = 'victory';
    state.dungeon.activeActor = null;
    state.dungeon.turnQueue = [];
    state.dungeon.turnTimer = victoryInterval;
    state.dungeon.actionSeq += 1;
    return;
  }

  // Battle / Boss turn-by-turn resolution (1 actor per step)
  const aliveUnits = state.dungeon.units.filter((u) => u.hp > 0);
  const aliveEnemies = room.enemies.filter((e) => e.hp > 0);

  if (aliveUnits.length === 0) {
    finalizeRun(state, 'wipe');
    return;
  }
  if (aliveEnemies.length === 0) {
    state.dungeon.phase = 'victory';
    state.dungeon.activeActor = null;
    state.dungeon.turnQueue = [];
    state.dungeon.turnTimer = victoryInterval;
    return;
  }

  let actor = shiftNextAliveActor(state, room);
  if (!actor) {
    room.turnCount = (room.turnCount ?? 0) + 1;
    if (room.turnCount === 15) {
      pushLog(state, `${floor.floor}F 長期戦！敵が狂暴化した！`);
    }
    state.dungeon.turnQueue = buildRoundQueue(state, room);
    actor = shiftNextAliveActor(state, room);
  }
  if (!actor) return;

  state.dungeon.activeActor = actor;
  state.dungeon.actionSeq += 1;

  if (actor.side === 'party') {
    const unit = state.dungeon.units.find((u) => u.adventurerId === actor.id && u.hp > 0);
    if (!unit) {
      state.dungeon.turnTimer = 0.05;
      return;
    }
    unit.attackTimer = 0.42;

    if (unit.job === 'cleric') {
      const hasCritical = aliveUnits.some((u) => u.hp < u.maxHp * 0.55);
      const injured =
        (room.turnCount ?? 1) % 2 === 1 || hasCritical
          ? aliveUnits
              .filter((u) => u.hp < u.maxHp * 0.72)
              .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
          : undefined;
      if (injured) {
        const heal = Math.max(4, Math.round(unit.atk * 1.3 + injured.maxHp * 0.1));
        injured.hp = Math.min(injured.maxHp, injured.hp + heal);
        injured.flashTimer = 0.36;
        injured.hitEffect = 'heal';
        pushFloat(state, 'party', `+${heal}`, '#7BE495', injured.adventurerId);
        state.dungeon.actionBanner = `${unit.name}の回復！ ${injured.name}のHP +${heal}`;
        state.dungeon.turnTimer = actionInterval;
        return;
      }
    }

    let defeatedName: string | null = null;
    if (unit.job === 'mage') {
      let totalMagic = 0;
      for (const e of aliveEnemies) {
        const dmg = Math.max(1, Math.round(calcDamage(unit.atk * 0.85, e.def * 0.6)));
        e.hp = Math.max(0, e.hp - dmg);
        e.flashTimer = 0.34;
        e.hitEffect = 'magic';
        pushFloat(state, 'enemy', `-${dmg}`, '#9FE8FF', e.id);
        totalMagic += dmg;
      }
      state.dungeon.actionBanner = `${unit.name}の魔法攻撃！ 敵全体に計 ${totalMagic} ダメージ`;
    } else {
      const target = aliveEnemies[0];
      let atkPower = unit.atk;
      let isCrit = false;
      if (unit.job === 'swordsman' && rng() < 0.25) {
        atkPower *= 1.8;
        isCrit = true;
      } else if (unit.job === 'rogue') {
        atkPower *= 1 + Math.min(0.45, (unit.spd - 1) * 0.6);
      }
      const dmg = calcDamage(atkPower, target.def);
      target.hp = Math.max(0, target.hp - dmg);
      if (target.hp <= 0) {
        defeatedName = target.name;
      }
      target.flashTimer = 0.34;
      target.hitEffect = isCrit ? 'crit' : 'slash';
      pushFloat(
        state,
        'enemy',
        isCrit ? `会心 -${dmg}` : `-${dmg}`,
        isCrit ? '#FFE066' : '#FFF4D6',
        target.id,
      );
      state.dungeon.actionBanner = isCrit
        ? `${unit.name}の会心！ ${target.name}に ${dmg} ダメージ！`
        : `${unit.name}の攻撃！ ${target.name}に ${dmg} ダメージ`;
    }

    // Collect defeated enemy drops and enter victory pause so defeat animation finishes before marching.
    if (room.enemies.every((e) => e.hp <= 0)) {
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
      state.dungeon.turnQueue = [];
      state.dungeon.phase = 'victory';
      state.dungeon.turnTimer = victoryInterval;
      if (room.type === 'boss') {
        state.dungeon.actionBanner = `${unit.name}がBOSSを撃破！ 宝物 +${tr}`;
      } else if (unit.job === 'mage') {
        state.dungeon.actionBanner = `${unit.name}の魔法で敵を撃破！`;
      } else {
        state.dungeon.actionBanner = `${unit.name}の攻撃！ ${defeatedName ?? '敵'}を倒した！`;
      }
      return;
    }

    state.dungeon.turnTimer = actionInterval;
    return;
  }

  // Enemy actor turn
  const enemy = room.enemies.find((e) => e.id === actor.id && e.hp > 0);
  if (!enemy) {
    state.dungeon.turnTimer = 0.05;
    return;
  }
  enemy.attackTimer = 0.42;

  const turn = room.turnCount ?? 1;
  const enrageMult = turn >= 15 ? 1 + (turn - 14) * 0.2 : 1;

  // Warriors attract aggro ~60% of the time.
  const warriors = aliveUnits.filter((u) => u.job === 'warrior');
  let target = aliveUnits[Math.floor(rng() * aliveUnits.length)];
  if (warriors.length > 0 && rng() < 0.6) {
    target = warriors[Math.floor(rng() * warriors.length)];
  }
  let dmg = calcDamage(enemy.atk * enrageMult, target.def);
  if (target.job === 'warrior') {
    dmg = Math.max(1, Math.round(dmg * 0.85));
  }
  target.hp = Math.max(0, target.hp - dmg);
  target.flashTimer = 0.36;
  target.hitEffect = 'slash';
  pushFloat(state, 'party', `-${dmg}`, '#FF8A80', target.adventurerId);
  state.dungeon.actionBanner = `${enemy.name}の攻撃！ ${target.name}に ${dmg} ダメージ`;

  if (state.dungeon.units.every((u) => u.hp <= 0)) {
    finalizeRun(state, 'wipe');
    return;
  }

  state.dungeon.turnTimer = actionInterval;
}

function advanceRoomOrFloor(state: GameState, rng: RngFn): void {
  const floor = state.dungeon.currentFloor;
  if (!floor) return;

  if (floor.currentRoomIndex + 1 < floor.rooms.length) {
    floor.currentRoomIndex += 1;
    enterCurrentRoom(state);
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
  enterCurrentRoom(state);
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
    if (u.flashTimer > 0) {
      u.flashTimer = Math.max(0, u.flashTimer - dtSec);
      if (u.flashTimer === 0) u.hitEffect = null;
    }
    if (u.attackTimer > 0) {
      u.attackTimer = Math.max(0, u.attackTimer - dtSec);
    }
  }
  if (state.dungeon.currentFloor) {
    const room = state.dungeon.currentFloor.rooms[state.dungeon.currentFloor.currentRoomIndex];
    if (room) {
      for (const e of room.enemies) {
        if (e.flashTimer > 0) {
          e.flashTimer = Math.max(0, e.flashTimer - dtSec);
          if (e.flashTimer === 0) e.hitEffect = null;
        }
        if (e.attackTimer > 0) {
          e.attackTimer = Math.max(0, e.attackTimer - dtSec);
        }
      }
    }
  }
  state.dungeon.floatingTexts = state.dungeon.floatingTexts
    .map((f) => ({ ...f, ttl: f.ttl - dtSec }))
    .filter((f) => f.ttl > 0);

  state.dungeon.blitzMode = isFastModeActive(state);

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

  let remaining = dtSec;
  let safety = 0;

  while (remaining > 0 && state.dungeon.status === 'running' && safety < 160) {
    safety++;
    if (!state.dungeon.currentFloor) break;

    state.dungeon.turnTimer -= remaining;
    if (state.dungeon.turnTimer <= 0) {
      remaining = Math.abs(state.dungeon.turnTimer);
      resolveNextAction(state, rng);
    } else {
      remaining = 0;
    }
  }
}
