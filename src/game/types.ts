export type ResourceId = 'wood' | 'food' | 'stone' | 'iron' | 'crystal' | 'treasure';

export type FacilityId =
  | 'cabin'
  | 'farm'
  | 'mine'
  | 'inn'
  | 'weaponShop'
  | 'armorShop'
  | 'guild'
  | 'arcaneLab';

export type FacilityCategory = 'production' | 'combat';

export type AdventurerJob = 'warrior' | 'swordsman' | 'cleric' | 'rogue' | 'mage';

export type AdventurerGrade = 'C' | 'B' | 'A' | 'S' | '★';

export type TabId = 'town' | 'adventurers' | 'dungeon' | 'treasure';

export type BuyMode = '1' | '5' | 'max';

export type BuffCategory = 'town' | 'adventurer' | 'dungeon';

export type BuffId =
  | 'prodBoost'
  | 'tapBoost'
  | 'capBoost'
  | 'offlineBoost'
  | 'floorRecovery'
  | 'adventurerPower'
  | 'shopSynergy'
  | 'eliteVisitor'
  | 'innSpeed'
  | 'treasureMult'
  | 'dungeonSpeed'
  | 'foodEfficiency'
  | 'fastMode'
  | 'autoDispatch'
  | 'crystalFinder'
  | 'grandEmpire'
  | 'mythicAura';

export type ResourceBag = Record<ResourceId, number>;

export interface StatBlock {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface AdventurerTrait {
  id: string;
  label: string;
  description: string;
  mult: Partial<StatBlock> & { treasure?: number };
}

export interface Adventurer {
  id: string;
  name: string;
  job: AdventurerJob;
  grade: AdventurerGrade;
  trait: AdventurerTrait;
  arrivedTownScore: number;
  baseStats: StatBlock;
  powerScore: number;
}

export interface CombatUnit {
  adventurerId: string;
  name: string;
  job: AdventurerJob;
  maxHp: number;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  flashTimer: number;
  attackTimer: number;
  hitEffect?: 'slash' | 'magic' | 'heal' | null;
}

export interface DungeonEnemy {
  id: string;
  name: string;
  sprite: 'enemy_goblin' | 'enemy_boss';
  isBoss: boolean;
  maxHp: number;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  treasure: number;
  crystal: number;
  flashTimer: number;
  attackTimer: number;
  hitEffect?: 'slash' | 'magic' | 'crit' | null;
}

export type DungeonRoomType = 'battle' | 'treasure' | 'shrine' | 'boss';

export interface DungeonRoom {
  index: number;
  type: DungeonRoomType;
  cleared: boolean;
  enemies: DungeonEnemy[];
  treasureBonus: number;
  crystalBonus: number;
  healRatio: number;
  turnCount?: number;
}

export interface DungeonBiome {
  id: string;
  name: string;
  bgTop: string;
  bgBottom: string;
  floorColor: string;
  accent: string;
}

export interface DungeonFloor {
  floor: number;
  biome: DungeonBiome;
  rooms: DungeonRoom[];
  currentRoomIndex: number;
  isBossFloor: boolean;
}

export interface FloatingBattleText {
  id: number;
  target: 'party' | 'enemy' | 'banner';
  targetId?: string;
  text: string;
  color: string;
  ttl: number;
}

export interface DungeonActorRef {
  side: 'party' | 'enemy';
  id: string;
}

export type DungeonPhase = 'combat' | 'victory' | 'moving';

export interface DungeonRewards {
  treasure: number;
  crystal: number;
}

export interface DungeonResultSummary {
  outcome: 'wipe' | 'retreat';
  endedFloor: number;
  clearedFloor: number;
  secured: DungeonRewards;
  lost: DungeonRewards;
  timestamp: number;
}

export interface DungeonState {
  status: 'idle' | 'running';
  currentFloor: DungeonFloor | null;
  units: CombatUnit[];
  turnTimer: number;
  blitzMode: boolean;
  fastMode: boolean;
  phase: DungeonPhase;
  turnQueue: DungeonActorRef[];
  activeActor: DungeonActorRef | null;
  actionBanner: string;
  actionSeq: number;
  securedRewards: DungeonRewards;
  currentFloorPending: DungeonRewards;
  bestFloor: number;
  totalRuns: number;
  autoDispatch: boolean;
  autoRestartTimer: number;
  lastResult: DungeonResultSummary | null;
  logs: string[];
  floatingTexts: FloatingBattleText[];
}

export interface FacilityDef {
  id: FacilityId;
  name: string;
  category: FacilityCategory;
  workerTitle: string;
  description: string;
  sprite: string;
  scoreWeight: number;
  baseCost: Partial<ResourceBag>;
  costGrowth: number;
  maxLevel?: number;
  levelCosts?: Partial<ResourceBag>[];
  unlockHint?: string;
}

export interface BuffDef {
  id: BuffId;
  name: string;
  category: BuffCategory;
  description: string;
  maxLevel: number;
  baseCost: number;
  costGrowth: number;
  effectLabel: (level: number) => string;
}

export interface JobDef {
  id: AdventurerJob;
  name: string;
  sprite: string;
  roleLabel: string;
  passiveLabel: string;
  baseStats: StatBlock;
}

export interface UnlockedFlags {
  resources: Record<ResourceId, boolean>;
  facilities: Record<FacilityId, boolean>;
  tabs: Record<TabId, boolean>;
  buyModes: boolean;
}

export interface OfflineReport {
  elapsedSeconds: number;
  appliedSeconds: number;
  capMinutes: number;
  gains: Partial<ResourceBag>;
}

export interface GameState {
  version: number;
  createdAt: number;
  lastSavedAt: number;
  totalPlaySeconds: number;
  totalChops: number;
  autoChopTimer: number;
  autoChopCount: number;
  totalEarned: ResourceBag;
  resources: ResourceBag;
  facilities: Record<FacilityId, number>;
  buffs: Record<BuffId, number>;
  visitors: Adventurer[];
  visitorTimer: number;
  roster: Adventurer[];
  partyIds: string[];
  dungeon: DungeonState;
  unlocked: UnlockedFlags;
  nextEntityId: number;
  nextFloatingId: number;
}
