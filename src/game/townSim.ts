import { FACILITIES, JOBS } from './config.ts';
import type { GameState } from './types.ts';

export const GRID_SIZE = 14;
export const TILE_W = 52;
export const TILE_H = 26;

export interface TileCoord {
  x: number;
  y: number;
}

export type TownBuildingId =
  | 'tree'
  | 'mine'
  | 'arcaneLab'
  | 'warehouse'
  | 'clocktower'
  | 'inn'
  | 'cabin'
  | 'guild'
  | 'weaponShop'
  | 'farm'
  | 'dungeonGate'
  | 'armorShop';

export interface TownBuildingDef {
  id: TownBuildingId;
  gx: number;
  gy: number;
  sprite: string;
  drawSize: number;
  door: TileCoord;
  label: string;
  isVisible: (state: GameState) => boolean;
  getLevel: (state: GameState) => number;
}

export type TownTileKind = 'grass' | 'grass2' | 'water' | 'dirt' | 'road';

export type TownPropKind = 'flower' | 'tuft' | 'bush' | 'fence' | 'lamp';

export interface TownProp {
  kind: TownPropKind;
  gx: number;
  gy: number;
  variant: number;
}

export type TownAgentKind =
  | 'woodcutter'
  | 'farmer'
  | 'miner'
  | 'innkeeper'
  | 'blacksmith'
  | 'receptionist'
  | 'alchemist'
  | 'adventurer';

export interface TownAgent {
  id: string;
  kind: TownAgentKind;
  sprite: string;
  sheet: string;
  label?: string;
  gx: number;
  gy: number;
  path: TileCoord[];
  facing: 1 | -1;
  state: 'idle' | 'walk' | 'work' | 'dungeon';
  timer: number;
  walkPhase: number;
  workPhase: number;
  animFrame: 0 | 1 | 2 | 3 | 4;
  home: TileCoord;
  workSpot: TileCoord;
  speed: number;
  emote: string | null;
  emoteTimer: number;
  actionFlash: number;
}

export function spriteToSheet(sprite: string): string {
  return sprite.replace(/\.png$/, '_sheet.png');
}

export interface TownParticle {
  id: number;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  ttl: number;
  maxTtl: number;
}

export interface TownFloatingText {
  id: number;
  wx: number;
  wy: number;
  text: string;
  color: string;
  bg?: boolean;
  ttl: number;
  maxTtl: number;
}

export interface TownSimState {
  agents: TownAgent[];
  particles: TownParticle[];
  floatingTexts: TownFloatingText[];
  treeBounce: number;
  elapsed: number;
  nextId: number;
  lastAutoChopCount: number;
  initializedAutoChop: boolean;
}

export type RngFn = () => number;

export function isoToWorld(gx: number, gy: number): { x: number; y: number } {
  return {
    x: (gx - gy) * (TILE_W / 2),
    y: (gx + gy) * (TILE_H / 2),
  };
}

export function worldToIso(wx: number, wy: number): { gx: number; gy: number } {
  return {
    gx: wx / TILE_W + wy / TILE_H,
    gy: wy / TILE_H - wx / TILE_W,
  };
}

export const TOWN_BUILDINGS: TownBuildingDef[] = [
  {
    id: 'tree',
    gx: 7,
    gy: 7,
    sprite: 'sprites/tree.png',
    drawSize: 80,
    door: { x: 6, y: 7 },
    label: 'はじまりの木',
    isVisible: () => true,
    getLevel: () => 0,
  },
  {
    id: 'mine',
    gx: 2,
    gy: 4,
    sprite: 'sprites/mine.png',
    drawSize: 64,
    door: { x: 3, y: 4 },
    label: FACILITIES.mine.name,
    isVisible: (s) => s.facilities.mine > 0,
    getLevel: (s) => s.facilities.mine,
  },
  {
    id: 'arcaneLab',
    gx: 5,
    gy: 1,
    sprite: 'sprites/arcane_lab.png',
    drawSize: 66,
    door: { x: 5, y: 2 },
    label: FACILITIES.arcaneLab.name,
    isVisible: (s) => s.facilities.arcaneLab > 0,
    getLevel: (s) => s.facilities.arcaneLab,
  },
  {
    id: 'warehouse',
    gx: 1,
    gy: 6,
    sprite: 'sprites/warehouse.png',
    drawSize: 60,
    door: { x: 2, y: 6 },
    label: '倉庫',
    isVisible: (s) => s.buffs.capBoost > 0,
    getLevel: (s) => s.buffs.capBoost,
  },
  {
    id: 'clocktower',
    gx: 5,
    gy: 4,
    sprite: 'sprites/clocktower.png',
    drawSize: 70,
    door: { x: 5, y: 5 },
    label: '時計塔',
    isVisible: (s) => s.buffs.offlineBoost > 0,
    getLevel: (s) => s.buffs.offlineBoost,
  },
  {
    id: 'inn',
    gx: 7,
    gy: 3,
    sprite: 'sprites/inn.png',
    drawSize: 68,
    door: { x: 7, y: 4 },
    label: FACILITIES.inn.name,
    isVisible: (s) => s.facilities.inn > 0,
    getLevel: (s) => s.facilities.inn,
  },
  {
    id: 'cabin',
    gx: 4,
    gy: 8,
    sprite: 'sprites/cabin.png',
    drawSize: 64,
    door: { x: 5, y: 8 },
    label: FACILITIES.cabin.name,
    isVisible: (s) => s.facilities.cabin > 0,
    getLevel: (s) => s.facilities.cabin,
  },
  {
    id: 'guild',
    gx: 10,
    gy: 3,
    sprite: 'sprites/guild.png',
    drawSize: 70,
    door: { x: 9, y: 4 },
    label: FACILITIES.guild.name,
    isVisible: (s) => s.facilities.guild > 0,
    getLevel: (s) => s.facilities.guild,
  },
  {
    id: 'weaponShop',
    gx: 9,
    gy: 6,
    sprite: 'sprites/weapon_shop.png',
    drawSize: 64,
    door: { x: 8, y: 6 },
    label: FACILITIES.weaponShop.name,
    isVisible: (s) => s.facilities.weaponShop > 0,
    getLevel: (s) => s.facilities.weaponShop,
  },
  {
    id: 'farm',
    gx: 5,
    gy: 11,
    sprite: 'sprites/farm.png',
    drawSize: 68,
    door: { x: 6, y: 10 },
    label: FACILITIES.farm.name,
    isVisible: (s) => s.facilities.farm > 0,
    getLevel: (s) => s.facilities.farm,
  },
  {
    id: 'dungeonGate',
    gx: 12,
    gy: 6,
    sprite: 'sprites/dungeon_gate.png',
    drawSize: 72,
    door: { x: 11, y: 6 },
    label: '無限迷宮の門',
    isVisible: (s) => s.facilities.guild > 0,
    getLevel: (s) => s.dungeon.bestFloor,
  },
  {
    id: 'armorShop',
    gx: 10,
    gy: 9,
    sprite: 'sprites/armor_shop.png',
    drawSize: 64,
    door: { x: 9, y: 8 },
    label: FACILITIES.armorShop.name,
    isVisible: (s) => s.facilities.armorShop > 0,
    getLevel: (s) => s.facilities.armorShop,
  },
];

export const TOWN_BUILDING_MAP: Record<TownBuildingId, TownBuildingDef> = TOWN_BUILDINGS.reduce(
  (acc, b) => {
    acc[b.id] = b;
    return acc;
  },
  {} as Record<TownBuildingId, TownBuildingDef>,
);

const POND_TILES: TileCoord[] = [
  { x: 2, y: 10 },
  { x: 2, y: 11 },
  { x: 3, y: 11 },
];

function inBounds(x: number, y: number): boolean {
  return x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE;
}

function setTileLine(
  tiles: TownTileKind[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  kind: TownTileKind,
): void {
  const dx = Math.sign(x1 - x0);
  const dy = Math.sign(y1 - y0);
  let x = x0;
  let y = y0;
  for (let i = 0; i < GRID_SIZE * 2; i++) {
    if (inBounds(x, y) && tiles[y][x] !== 'water') {
      tiles[y][x] = kind;
    }
    if (x === x1 && y === y1) break;
    if (x !== x1) x += dx;
    else if (y !== y1) y += dy;
  }
}

export function getTownTiles(state: GameState): TownTileKind[][] {
  const tiles: TownTileKind[][] = Array.from({ length: GRID_SIZE }, (_, y) =>
    Array.from({ length: GRID_SIZE }, (_, x) => ((x + y) % 2 === 0 ? 'grass' : 'grass2')),
  );

  for (const p of POND_TILES) {
    tiles[p.y][p.x] = 'water';
  }

  // Always present cozy dirt clearing around the Beginning Tree.
  const clearing: TileCoord[] = [
    { x: 6, y: 7 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ];
  for (const c of clearing) {
    tiles[c.y][c.x] = 'dirt';
  }

  const f = state.facilities;
  const hasAnyRoad =
    f.cabin > 0 ||
    f.farm > 0 ||
    f.mine > 0 ||
    f.inn > 0 ||
    f.guild > 0 ||
    f.weaponShop > 0 ||
    f.armorShop > 0 ||
    f.arcaneLab > 0 ||
    state.buffs.capBoost > 0 ||
    state.buffs.offlineBoost > 0;

  if (hasAnyRoad) {
    // Core avenues expand cleanly as town develops
    setTileLine(tiles, 6, 4, 6, 9, f.mine > 0 || f.inn > 0 ? 'road' : 'dirt');
    setTileLine(tiles, 4, 5, 8, 5, f.mine > 0 || f.inn > 0 ? 'road' : 'dirt');
  }

  if (f.cabin > 0) {
    setTileLine(tiles, 5, 8, 6, 8, 'dirt');
  }
  if (f.farm > 0) {
    setTileLine(tiles, 6, 9, 6, 10, 'dirt');
  }
  if (f.mine > 0) {
    setTileLine(tiles, 3, 4, 3, 5, 'road');
    setTileLine(tiles, 3, 5, 6, 5, 'road');
  }
  if (state.buffs.capBoost > 0) {
    setTileLine(tiles, 2, 6, 3, 6, 'road');
    setTileLine(tiles, 3, 5, 3, 6, 'road');
  }
  if (state.buffs.offlineBoost > 0) {
    tiles[5][5] = 'road';
  }
  if (f.arcaneLab > 0) {
    setTileLine(tiles, 5, 2, 5, 3, 'road');
    setTileLine(tiles, 5, 3, 6, 3, 'road');
    setTileLine(tiles, 6, 3, 6, 4, 'road');
  }
  if (f.inn > 0) {
    setTileLine(tiles, 6, 4, 7, 4, 'road');
    tiles[5][7] = 'road';
  }
  if (f.guild > 0) {
    setTileLine(tiles, 7, 4, 9, 4, 'road');
    setTileLine(tiles, 9, 4, 9, 5, 'road');
    setTileLine(tiles, 9, 5, 11, 5, 'road');
    setTileLine(tiles, 11, 5, 11, 6, 'road');
  }
  if (f.weaponShop > 0) {
    setTileLine(tiles, 8, 5, 8, 6, 'road');
  }
  if (f.armorShop > 0) {
    setTileLine(tiles, 8, 6, 8, 8, 'road');
    setTileLine(tiles, 8, 8, 9, 8, 'road');
  }

  return tiles;
}

export function getBlockedTiles(state: GameState): Set<string> {
  const blocked = new Set<string>();
  for (const b of TOWN_BUILDINGS) {
    if (b.isVisible(state)) {
      blocked.add(`${b.gx},${b.gy}`);
    }
  }
  return blocked;
}

function hashCoord(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) % 100;
}

export function getTownProps(state: GameState, tiles: TownTileKind[][]): TownProp[] {
  const blocked = getBlockedTiles(state);
  const props: TownProp[] = [];
  const lampSpots: TileCoord[] = [
    { x: 6, y: 4 },
    { x: 5, y: 5 },
    { x: 8, y: 5 },
    { x: 6, y: 9 },
  ];

  // Add subtle fences around farm when built.
  if (state.facilities.farm > 0) {
    const farmFences: TileCoord[] = [
      { x: 4, y: 11 },
      { x: 4, y: 12 },
      { x: 5, y: 12 },
    ];
    for (const fc of farmFences) {
      if (inBounds(fc.x, fc.y) && !blocked.has(`${fc.x},${fc.y}`) && tiles[fc.y][fc.x] !== 'water') {
        props.push({ kind: 'fence', gx: fc.x, gy: fc.y, variant: 0 });
      }
    }
  }

  // Add street lamps along paved avenues as town develops.
  const builtCount = TOWN_BUILDINGS.filter((b) => b.id !== 'tree' && b.isVisible(state)).length;
  if (builtCount >= 3) {
    for (const ls of lampSpots) {
      const adj = [
        { x: ls.x - 1, y: ls.y },
        { x: ls.x + 1, y: ls.y },
      ];
      const spot = adj.find(
        (c) => inBounds(c.x, c.y) && !blocked.has(`${c.x},${c.y}`) && tiles[c.y][c.x] !== 'road' && tiles[c.y][c.x] !== 'water',
      );
      if (spot && !props.some((p) => p.gx === spot.x && p.gy === spot.y)) {
        props.push({ kind: 'lamp', gx: spot.x, gy: spot.y, variant: 0 });
      }
    }
  }

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (blocked.has(`${x},${y}`)) continue;
      const t = tiles[y][x];
      if (t !== 'grass' && t !== 'grass2') continue;
      if (props.some((p) => p.gx === x && p.gy === y)) continue;

      const h = hashCoord(x, y);
      const isBorder = x === 0 || y === 0 || x === GRID_SIZE - 1 || y === GRID_SIZE - 1;
      if (isBorder && h < 34) {
        props.push({ kind: 'bush', gx: x, gy: y, variant: h % 2 });
      } else if (!isBorder && h < 14) {
        props.push({ kind: 'flower', gx: x, gy: y, variant: h % 3 });
      } else if (!isBorder && h >= 14 && h < 24) {
        props.push({ kind: 'tuft', gx: x, gy: y, variant: h % 2 });
      }
    }
  }

  return props;
}

export function findTilePath(
  tiles: TownTileKind[][],
  blocked: Set<string>,
  from: TileCoord,
  to: TileCoord,
): TileCoord[] {
  const sx = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(from.x)));
  const sy = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(from.y)));
  const tx = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(to.x)));
  const ty = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(to.y)));
  if (sx === tx && sy === ty) return [];

  const startKey = `${sx},${sy}`;
  const goalKey = `${tx},${ty}`;
  const visited = new Set<string>([startKey]);
  const parent = new Map<string, string>();
  const queue: TileCoord[] = [{ x: sx, y: sy }];
  const dirs: TileCoord[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curKey = `${cur.x},${cur.y}`;
    if (curKey === goalKey) break;

    for (const d of dirs) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (!inBounds(nx, ny)) continue;
      const nKey = `${nx},${ny}`;
      if (visited.has(nKey)) continue;
      if (nKey !== goalKey) {
        if (tiles[ny][nx] === 'water') continue;
        if (blocked.has(nKey)) continue;
      }
      visited.add(nKey);
      parent.set(nKey, curKey);
      queue.push({ x: nx, y: ny });
    }
  }

  if (!parent.has(goalKey)) {
    return [{ x: tx, y: ty }];
  }

  const path: TileCoord[] = [];
  let trace: string | undefined = goalKey;
  while (trace && trace !== startKey) {
    const [xs, ys] = trace.split(',');
    path.push({ x: Number(xs), y: Number(ys) });
    trace = parent.get(trace);
  }
  path.reverse();
  return path;
}

export function createTownSim(): TownSimState {
  return {
    agents: [],
    particles: [],
    floatingTexts: [],
    treeBounce: 0,
    elapsed: 0,
    nextId: 1,
    lastAutoChopCount: 0,
    initializedAutoChop: false,
  };
}

interface AgentSpec {
  id: string;
  kind: TownAgentKind;
  sprite: string;
  label?: string;
  home: TileCoord;
  workSpot: TileCoord;
  speed: number;
  inDungeon: boolean;
}

function getAgentSpecs(state: GameState): AgentSpec[] {
  const f = state.facilities;
  const specs: AgentSpec[] = [];

  // Always 1 initial woodcutter beside the Beginning Tree.
  const woodcutterCount = f.cabin <= 0 ? 1 : 1 + Math.min(2, f.cabin);
  for (let i = 0; i < woodcutterCount; i++) {
    const treeSpot =
      i === 0 ? { x: 6, y: 7 } : i === 1 ? { x: 6, y: 8 } : { x: 7, y: 8 };
    specs.push({
      id: `woodcutter_${i}`,
      kind: 'woodcutter',
      sprite: 'sprites/woodcutter.png',
      home: f.cabin > 0 ? TOWN_BUILDING_MAP.cabin.door : treeSpot,
      workSpot: treeSpot,
      speed: 1.35 + (i % 2) * 0.15,
      inDungeon: false,
    });
  }

  const farmerCount = Math.min(3, f.farm);
  for (let i = 0; i < farmerCount; i++) {
    specs.push({
      id: `farmer_${i}`,
      kind: 'farmer',
      sprite: 'sprites/farmer.png',
      home: i === 0 ? TOWN_BUILDING_MAP.farm.door : { x: 6, y: 9 },
      workSpot: TOWN_BUILDING_MAP.farm.door,
      speed: 1.2 + (i % 2) * 0.12,
      inDungeon: false,
    });
  }

  const minerCount = Math.min(3, f.mine);
  for (let i = 0; i < minerCount; i++) {
    specs.push({
      id: `miner_${i}`,
      kind: 'miner',
      sprite: 'sprites/miner.png',
      home: i === 0 ? TOWN_BUILDING_MAP.mine.door : { x: 4, y: 5 },
      workSpot: TOWN_BUILDING_MAP.mine.door,
      speed: 1.25 + (i % 2) * 0.1,
      inDungeon: false,
    });
  }

  if (f.inn > 0) {
    specs.push({
      id: 'innkeeper_0',
      kind: 'innkeeper',
      sprite: 'sprites/innkeeper.png',
      home: TOWN_BUILDING_MAP.inn.door,
      workSpot: { x: 6, y: 5 },
      speed: 1.15,
      inDungeon: false,
    });
  }

  if (f.weaponShop > 0) {
    specs.push({
      id: 'blacksmith_weapon',
      kind: 'blacksmith',
      sprite: 'sprites/blacksmith.png',
      home: TOWN_BUILDING_MAP.weaponShop.door,
      workSpot: { x: 7, y: 5 },
      speed: 1.2,
      inDungeon: false,
    });
  }
  if (f.armorShop > 0) {
    specs.push({
      id: 'blacksmith_armor',
      kind: 'blacksmith',
      sprite: 'sprites/blacksmith.png',
      home: TOWN_BUILDING_MAP.armorShop.door,
      workSpot: { x: 8, y: 6 },
      speed: 1.2,
      inDungeon: false,
    });
  }

  if (f.guild > 0) {
    specs.push({
      id: 'receptionist_0',
      kind: 'receptionist',
      sprite: 'sprites/receptionist.png',
      home: TOWN_BUILDING_MAP.guild.door,
      workSpot: { x: 8, y: 4 },
      speed: 1.2,
      inDungeon: false,
    });
  }

  const alchemistCount = Math.min(2, f.arcaneLab);
  for (let i = 0; i < alchemistCount; i++) {
    specs.push({
      id: `alchemist_${i}`,
      kind: 'alchemist',
      sprite: 'sprites/alchemist.png',
      home: TOWN_BUILDING_MAP.arcaneLab.door,
      workSpot: { x: 6, y: 4 },
      speed: 1.28,
      inDungeon: false,
    });
  }

  const inRunningDungeon = state.dungeon.status === 'running';
  const partySet = new Set(state.partyIds);

  const visibleRoster = state.roster.slice(0, 8);
  for (const adv of visibleRoster) {
    specs.push({
      id: `adv_${adv.id}`,
      kind: 'adventurer',
      sprite: JOBS[adv.job].sprite,
      label: adv.name,
      home: f.inn > 0 ? TOWN_BUILDING_MAP.inn.door : { x: 6, y: 5 },
      workSpot: f.guild > 0 ? TOWN_BUILDING_MAP.guild.door : { x: 6, y: 6 },
      speed: 1.48,
      inDungeon: inRunningDungeon && partySet.has(adv.id),
    });
  }

  const visibleVisitors = state.visitors.slice(0, 3);
  for (const vis of visibleVisitors) {
    specs.push({
      id: `vis_${vis.id}`,
      kind: 'adventurer',
      sprite: JOBS[vis.job].sprite,
      label: vis.name,
      home: f.inn > 0 ? TOWN_BUILDING_MAP.inn.door : { x: 6, y: 5 },
      workSpot: { x: 6, y: 5 },
      speed: 1.38,
      inDungeon: false,
    });
  }

  return specs;
}

export function syncTownSimAgents(sim: TownSimState, state: GameState): void {
  const specs = getAgentSpecs(state);
  const existing = new Map<string, TownAgent>();
  for (const a of sim.agents) {
    existing.set(a.id, a);
  }

  const gateDoor = TOWN_BUILDING_MAP.dungeonGate.door;
  const nextAgents: TownAgent[] = [];

  for (const spec of specs) {
    const prev = existing.get(spec.id);
    if (prev) {
      prev.sprite = spec.sprite;
      prev.sheet = spriteToSheet(spec.sprite);
      prev.label = spec.label;
      prev.home = spec.home;
      prev.workSpot = spec.workSpot;
      prev.speed = spec.speed;

      // Returning from dungeon emerges from the gate door!
      if (prev.state === 'dungeon' && !spec.inDungeon) {
        prev.gx = gateDoor.x;
        prev.gy = gateDoor.y;
        prev.path = [];
        prev.state = 'idle';
        prev.timer = 0.2;
        prev.emote = '♥';
        prev.emoteTimer = 1.6;
      } else if (spec.inDungeon && prev.state !== 'dungeon') {
        // Walk to dungeon gate before hiding inside.
        const distToGate = Math.hypot(prev.gx - gateDoor.x, prev.gy - gateDoor.y);
        if (distToGate < 0.25) {
          prev.state = 'dungeon';
          prev.path = [];
          prev.emote = null;
        } else if (prev.path.length === 0 || prev.path[prev.path.length - 1].x !== gateDoor.x || prev.path[prev.path.length - 1].y !== gateDoor.y) {
          const tiles = getTownTiles(state);
          const blocked = getBlockedTiles(state);
          prev.path = findTilePath(tiles, blocked, { x: prev.gx, y: prev.gy }, gateDoor);
          prev.state = 'walk';
          prev.emote = '⚔';
          prev.emoteTimer = 1.8;
        }
      }

      nextAgents.push(prev);
      continue;
    }

    const startX = spec.inDungeon ? gateDoor.x : spec.home.x;
    const startY = spec.inDungeon ? gateDoor.y : spec.home.y;
    nextAgents.push({
      id: spec.id,
      kind: spec.kind,
      sprite: spec.sprite,
      sheet: spriteToSheet(spec.sprite),
      label: spec.label,
      gx: startX,
      gy: startY,
      path: [],
      facing: 1,
      state: spec.inDungeon ? 'dungeon' : 'idle',
      timer: 0.4 + Math.random() * 1.6,
      walkPhase: Math.random() * 4,
      workPhase: Math.random() * 0.85,
      animFrame: 0,
      home: spec.home,
      workSpot: spec.workSpot,
      speed: spec.speed,
      emote: null,
      emoteTimer: 0,
      actionFlash: 0,
    });
  }

  sim.agents = nextAgents;
}

function getEmoteForAgent(agent: TownAgent, rng: RngFn): string {
  switch (agent.kind) {
    case 'woodcutter':
      return '🌲';
    case 'farmer':
      return '🌾';
    case 'miner':
      return '⛏';
    case 'innkeeper':
      return rng() < 0.5 ? '🍺' : '♪';
    case 'blacksmith':
      return rng() < 0.5 ? '⚔' : '🛡';
    case 'receptionist':
      return rng() < 0.5 ? '📜' : '♪';
    case 'alchemist':
      return '✨';
    case 'adventurer': {
      const pool = ['⚔', '🛡', '🍖', '💤', '♥', '♪'];
      return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
    }
  }
}

function pickDestination(
  agent: TownAgent,
  state: GameState,
  rng: RngFn,
): TileCoord {
  const f = state.facilities;
  if (agent.kind === 'woodcutter') {
    if (f.cabin <= 0) return agent.workSpot;
    return rng() < 0.55 ? agent.workSpot : agent.home;
  }
  if (agent.kind === 'farmer') {
    const spots: TileCoord[] = [TOWN_BUILDING_MAP.farm.door, { x: 6, y: 8 }];
    if (state.buffs.capBoost > 0) spots.push(TOWN_BUILDING_MAP.warehouse.door);
    return spots[Math.floor(rng() * spots.length)];
  }
  if (agent.kind === 'miner') {
    const spots: TileCoord[] = [TOWN_BUILDING_MAP.mine.door, { x: 5, y: 5 }];
    if (state.buffs.capBoost > 0) spots.push(TOWN_BUILDING_MAP.warehouse.door);
    if (f.weaponShop > 0) spots.push(TOWN_BUILDING_MAP.weaponShop.door);
    return spots[Math.floor(rng() * spots.length)];
  }
  if (agent.kind === 'alchemist') {
    const spots: TileCoord[] = [TOWN_BUILDING_MAP.arcaneLab.door, { x: 6, y: 5 }];
    if (state.buffs.offlineBoost > 0) spots.push(TOWN_BUILDING_MAP.clocktower.door);
    return spots[Math.floor(rng() * spots.length)];
  }
  if (agent.kind === 'innkeeper' || agent.kind === 'blacksmith' || agent.kind === 'receptionist') {
    return rng() < 0.65 ? agent.home : agent.workSpot;
  }

  // Adventurers stroll between built town attractions.
  const spots: TileCoord[] = [{ x: 6, y: 5 }, { x: 6, y: 6 }, { x: 6, y: 7 }];
  if (f.inn > 0) spots.push(TOWN_BUILDING_MAP.inn.door);
  if (f.guild > 0) spots.push(TOWN_BUILDING_MAP.guild.door);
  if (f.weaponShop > 0) spots.push(TOWN_BUILDING_MAP.weaponShop.door);
  if (f.armorShop > 0) spots.push(TOWN_BUILDING_MAP.armorShop.door);
  if (state.buffs.offlineBoost > 0) spots.push(TOWN_BUILDING_MAP.clocktower.door);
  return spots[Math.min(spots.length - 1, Math.floor(rng() * spots.length))];
}

function pushParticles(
  sim: TownSimState,
  wx: number,
  wy: number,
  count: number,
  colors: string[],
  rng: RngFn,
): void {
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * 0.85 + rng() * Math.PI * 0.7;
    const speed = 35 + rng() * 55;
    sim.particles.push({
      id: sim.nextId++,
      wx: wx + (rng() - 0.5) * 14,
      wy: wy + (rng() - 0.5) * 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 20,
      color: colors[Math.floor(rng() * colors.length)],
      size: rng() < 0.5 ? 3 : 4,
      ttl: 0.45 + rng() * 0.25,
      maxTtl: 0.7,
    });
  }
  if (sim.particles.length > 48) {
    sim.particles = sim.particles.slice(-48);
  }
}

export function triggerTreeChopEffect(
  sim: TownSimState,
  amount: number,
  rng: RngFn = Math.random,
): void {
  const tree = TOWN_BUILDING_MAP.tree;
  const wp = isoToWorld(tree.gx, tree.gy);
  sim.treeBounce = 0.22;
  pushParticles(sim, wp.x, wp.y - 26, 6, ['#b87d3b', '#8c5a2b', '#6cc452', '#e0bc80'], rng);
  sim.floatingTexts.push({
    id: sim.nextId++,
    wx: wp.x + (rng() - 0.5) * 18,
    wy: wp.y - 52,
    text: `+${Math.floor(amount)}`,
    color: '#fff6d0',
    ttl: 0.85,
    maxTtl: 0.85,
  });
  if (sim.floatingTexts.length > 16) {
    sim.floatingTexts = sim.floatingTexts.slice(-16);
  }
  // Swing nearby woodcutters (always swing woodcutter_0 if none are nearby).
  let swungAny = false;
  for (const a of sim.agents) {
    if (a.kind === 'woodcutter' && Math.hypot(a.gx - tree.gx, a.gy - tree.gy) < 2.2) {
      a.actionFlash = 0.34;
      a.animFrame = 3;
      a.facing = a.gx <= tree.gx ? 1 : -1;
      swungAny = true;
    }
  }
  if (!swungAny) {
    const primary = sim.agents.find((a) => a.id === 'woodcutter_0');
    if (primary) {
      primary.actionFlash = 0.34;
      primary.animFrame = 3;
      primary.facing = primary.gx <= tree.gx ? 1 : -1;
    }
  }
}

export function triggerBuildingTapEffect(
  sim: TownSimState,
  building: TownBuildingDef,
  state: GameState,
): void {
  const wp = isoToWorld(building.gx, building.gy);
  const lv = building.getLevel(state);
  const label = lv > 0 ? `${building.label} Lv.${lv}` : building.label;
  sim.floatingTexts.push({
    id: sim.nextId++,
    wx: wp.x,
    wy: wp.y - building.drawSize * 0.82,
    text: label,
    color: '#fff8e1',
    bg: true,
    ttl: 1.9,
    maxTtl: 1.9,
  });
  if (sim.floatingTexts.length > 16) {
    sim.floatingTexts = sim.floatingTexts.slice(-16);
  }
}

const WALK_CYCLE: ReadonlyArray<0 | 1 | 2> = [1, 0, 2, 0];

function emitWorkParticles(
  sim: TownSimState,
  agent: TownAgent,
  rng: RngFn,
): void {
  const wp = isoToWorld(agent.gx, agent.gy);
  const ox = wp.x + agent.facing * 10;
  const oy = wp.y - 10;
  switch (agent.kind) {
    case 'woodcutter': {
      const tree = TOWN_BUILDING_MAP.tree;
      if (Math.hypot(agent.gx - tree.gx, agent.gy - tree.gy) < 2.2) {
        pushParticles(sim, ox, oy, 2, ['#b87d3b', '#8c5a2b'], rng);
      }
      return;
    }
    case 'miner':
    case 'blacksmith':
      pushParticles(sim, ox, oy, 2, ['#ffd970', '#ff8c38'], rng);
      return;
    case 'farmer':
      pushParticles(sim, ox, oy + 4, 2, ['#8c5a2b', '#7ad45e'], rng);
      return;
    case 'alchemist':
      pushParticles(sim, ox, oy - 4, 2, ['#6cf5f0', '#b8fffa'], rng);
      return;
    default:
      return;
  }
}

function updateAgentAnimFrame(
  sim: TownSimState,
  agent: TownAgent,
  dt: number,
  rng: RngFn,
): void {
  if (agent.actionFlash > 0) {
    agent.animFrame = agent.actionFlash > 0.19 ? 3 : 4;
    return;
  }
  if (agent.state === 'walk') {
    agent.animFrame = WALK_CYCLE[Math.floor(agent.walkPhase) % 4];
    return;
  }
  if (agent.state === 'work') {
    if (agent.kind === 'adventurer') {
      if (agent.emoteTimer > 0.6) {
        agent.workPhase = (agent.workPhase + dt) % 0.85;
        agent.animFrame = agent.workPhase < 0.3 ? 0 : agent.workPhase < 0.55 ? 3 : 4;
      } else {
        agent.animFrame = 0;
      }
      return;
    }
    const prev = agent.workPhase;
    agent.workPhase = (agent.workPhase + dt) % 0.85;
    if (prev < 0.55 && agent.workPhase >= 0.55) {
      emitWorkParticles(sim, agent, rng);
    }
    agent.animFrame = agent.workPhase < 0.3 ? 0 : agent.workPhase < 0.55 ? 3 : 4;
    return;
  }
  agent.animFrame = 0;
}

export function stepTownSim(
  sim: TownSimState,
  state: GameState,
  dtSec: number,
  rng: RngFn = Math.random,
): void {
  const dt = Math.min(0.1, Math.max(0, dtSec));
  sim.elapsed += dt;
  if (sim.treeBounce > 0) {
    sim.treeBounce = Math.max(0, sim.treeBounce - dt);
  }

  // Trigger wood-chip bounce whenever auto-chop ticks up.
  if (!sim.initializedAutoChop) {
    sim.lastAutoChopCount = state.autoChopCount;
    sim.initializedAutoChop = true;
  } else if (state.autoChopCount > sim.lastAutoChopCount) {
    const delta = state.autoChopCount - sim.lastAutoChopCount;
    sim.lastAutoChopCount = state.autoChopCount;
    triggerTreeChopEffect(sim, delta, rng);
  }

  const tiles = getTownTiles(state);
  const blocked = getBlockedTiles(state);
  const inRunningDungeon = state.dungeon.status === 'running';
  const partySet = new Set(state.partyIds);
  const gateDoor = TOWN_BUILDING_MAP.dungeonGate.door;

  for (const agent of sim.agents) {
    if (agent.emoteTimer > 0) {
      agent.emoteTimer = Math.max(0, agent.emoteTimer - dt);
      if (agent.emoteTimer === 0) agent.emote = null;
    }
    if (agent.actionFlash > 0) {
      agent.actionFlash = Math.max(0, agent.actionFlash - dt);
    }
    if (agent.state === 'dungeon') continue;

    if (agent.path.length > 0) {
      agent.state = 'walk';
      const target = agent.path[0];
      const dgx = target.x - agent.gx;
      const dgy = target.y - agent.gy;
      const dist = Math.hypot(dgx, dgy);
      const step = agent.speed * dt;
      // Compute screen-horizontal direction so facing flips naturally.
      const screenDx = dgx - dgy;
      if (Math.abs(screenDx) > 0.01) {
        agent.facing = screenDx >= 0 ? 1 : -1;
      }
      agent.walkPhase += dt * 7.5;

      if (dist <= step) {
        agent.gx = target.x;
        agent.gy = target.y;
        agent.path.shift();
        if (agent.path.length === 0) {
          const isPartyMember =
            agent.kind === 'adventurer' &&
            agent.id.startsWith('adv_') &&
            inRunningDungeon &&
            partySet.has(agent.id.slice(4));
          if (isPartyMember && Math.hypot(agent.gx - gateDoor.x, agent.gy - gateDoor.y) < 0.35) {
            agent.state = 'dungeon';
            agent.emote = null;
          } else {
            agent.state = 'work';
            agent.workPhase = 0;
            agent.timer = 1.6 + rng() * 2.4;
            if (rng() < 0.65) {
              agent.emote = getEmoteForAgent(agent, rng);
              agent.emoteTimer = 1.6 + rng() * 0.8;
            }
          }
        }
      } else {
        agent.gx += (dgx / dist) * step;
        agent.gy += (dgy / dist) * step;
      }
    } else {
      // Idle or working at destination
      agent.timer -= dt;
      if (agent.kind === 'woodcutter' && state.facilities.cabin <= 0) {
        agent.state = 'idle';
        agent.facing = 1;
        agent.timer = 1.5;
        updateAgentAnimFrame(sim, agent, dt, rng);
        continue;
      }
      if (agent.timer <= 0) {
        const dest = pickDestination(agent, state, rng);
        const path = findTilePath(tiles, blocked, { x: agent.gx, y: agent.gy }, dest);
        if (path.length > 0) {
          agent.path = path;
          agent.state = 'walk';
        } else {
          agent.state = 'idle';
          agent.timer = 1.2 + rng() * 1.8;
        }
      }
    }

    updateAgentAnimFrame(sim, agent, dt, rng);

    // Safety clamp within grid bounds
    agent.gx = Math.max(0, Math.min(GRID_SIZE - 1, agent.gx));
    agent.gy = Math.max(0, Math.min(GRID_SIZE - 1, agent.gy));
  }

  for (const p of sim.particles) {
    p.wx += p.vx * dt;
    p.wy += p.vy * dt;
    p.vy += 180 * dt;
    p.ttl -= dt;
  }
  sim.particles = sim.particles.filter((p) => p.ttl > 0);

  for (const ft of sim.floatingTexts) {
    ft.wy -= (ft.bg ? 6 : 28) * dt;
    ft.ttl -= dt;
  }
  sim.floatingTexts = sim.floatingTexts.filter((ft) => ft.ttl > 0);
}
