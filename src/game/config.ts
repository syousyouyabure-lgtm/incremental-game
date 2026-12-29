import { formatMinutes } from './format.ts';
import type {
  AdventurerJob,
  AdventurerTrait,
  BuffDef,
  BuffId,
  DungeonBiome,
  FacilityCategory,
  FacilityDef,
  FacilityId,
  JobDef,
  ResourceId,
} from './types.ts';

export const SAVE_VERSION = 5;
export const SAVE_KEY = 'lumber_labyrinth_save_v1';

export const OFFLINE_CAP_MINUTES = [0, 15, 30, 60, 120, 240, 480, 720];

export function getOfflineCapMinutesForLevel(lv: number): number {
  if (lv <= 0) return 0;
  if (lv < OFFLINE_CAP_MINUTES.length) {
    return OFFLINE_CAP_MINUTES[lv];
  }
  return (
    OFFLINE_CAP_MINUTES[OFFLINE_CAP_MINUTES.length - 1] +
    (lv - (OFFLINE_CAP_MINUTES.length - 1)) * 360
  );
}

export const FACILITY_CATEGORIES: { id: FacilityCategory; label: string }[] = [
  { id: 'production', label: '生産' },
  { id: 'combat', label: '戦闘' },
];

export const RESOURCE_META: Record<
  ResourceId,
  { name: string; icon: string; color: string; uncapped?: boolean }
> = {
  wood: { name: '木材', icon: 'sprites/icon_wood.png', color: '#8C5A2B' },
  food: { name: '食料', icon: 'sprites/icon_food.png', color: '#C84B31' },
  stone: { name: '石材', icon: 'sprites/icon_stone.png', color: '#6E757C' },
  iron: { name: '鉄鉱石', icon: 'sprites/icon_iron.png', color: '#537188' },
  crystal: {
    name: '魔晶石',
    icon: 'sprites/icon_crystal.png',
    color: '#199A96',
    uncapped: true,
  },
  treasure: {
    name: '宝物',
    icon: 'sprites/icon_treasure.png',
    color: '#C78A10',
    uncapped: true,
  },
};

export const RESOURCE_ORDER: ResourceId[] = [
  'wood',
  'food',
  'stone',
  'iron',
  'crystal',
  'treasure',
];

export const FACILITY_ORDER: FacilityId[] = [
  'cabin',
  'farm',
  'mine',
  'inn',
  'guild',
  'weaponShop',
  'armorShop',
  'arcaneLab',
];

export const FACILITIES: Record<FacilityId, FacilityDef> = {
  cabin: {
    id: 'cabin',
    name: '木こりの小屋',
    category: 'production',
    workerTitle: '木こり',
    description: '木こりが1人やってきて自動伐採を開始。強化するほど伐採効率が上がる（Lv1: 10秒に1回、タップ量は不変）。',
    sprite: 'sprites/cabin.png',
    scoreWeight: 1,
    baseCost: { wood: 10 },
    costGrowth: 1.22,
  },
  farm: {
    id: 'farm',
    name: '畑',
    category: 'production',
    workerTitle: '農夫',
    description: '遠征や呼び込みに使う食料を少しずつ生産する。',
    sprite: 'sprites/farm.png',
    scoreWeight: 1,
    baseCost: { wood: 18 },
    costGrowth: 1.25,
  },
  mine: {
    id: 'mine',
    name: '採掘場',
    category: 'production',
    workerTitle: '鉱夫',
    description: '石材と鉄鉱石を少しずつ掘り出す。',
    sprite: 'sprites/mine.png',
    scoreWeight: 2,
    baseCost: { wood: 80, food: 30 },
    costGrowth: 1.28,
  },
  inn: {
    id: 'inn',
    name: '宿屋',
    category: 'combat',
    workerTitle: '亭主',
    description: '冒険者が来訪する。滞在枠が増え来訪も早まる。',
    sprite: 'sprites/inn.png',
    scoreWeight: 3,
    baseCost: { wood: 75, food: 30, stone: 10 },
    costGrowth: 1.4,
  },
  weaponShop: {
    id: 'weaponShop',
    name: '武器屋',
    category: 'combat',
    workerTitle: '鍛冶師',
    description: '全冒険者の攻撃力(ATK)に共通倍率を上乗せする。',
    sprite: 'sprites/weapon_shop.png',
    scoreWeight: 3,
    baseCost: { wood: 120, stone: 35, iron: 12 },
    costGrowth: 1.35,
  },
  armorShop: {
    id: 'armorShop',
    name: '防具屋',
    category: 'combat',
    workerTitle: '防具職人',
    description: '全冒険者のHPと防御力(DEF)に共通倍率を上乗せする。',
    sprite: 'sprites/armor_shop.png',
    scoreWeight: 3,
    baseCost: { wood: 120, stone: 35, iron: 12 },
    costGrowth: 1.35,
  },
  guild: {
    id: 'guild',
    name: '冒険者ギルド',
    category: 'combat',
    workerTitle: '受付嬢',
    description: 'Lv1で無限迷宮を解放。Lv2〜4でパーティ最大人数を2→5人へ拡張（全4段階）。',
    sprite: 'sprites/guild.png',
    scoreWeight: 4,
    baseCost: { wood: 95, food: 40, stone: 18 },
    costGrowth: 1,
    maxLevel: 4,
    levelCosts: [
      { wood: 95, food: 40, stone: 18 },
      { wood: 300, food: 150, stone: 100, iron: 45 },
      { wood: 800, food: 450, stone: 300, iron: 150, crystal: 8 },
      { wood: 2000, food: 1200, stone: 800, iron: 400, crystal: 35 },
    ],
  },
  arcaneLab: {
    id: 'arcaneLab',
    name: '魔導工房',
    category: 'production',
    workerTitle: '魔導士',
    description: '魔晶石を精製し、全資源の生産と街の魅力を大きく底上げする。',
    sprite: 'sprites/arcane_lab.png',
    scoreWeight: 5,
    baseCost: { wood: 360, stone: 140, iron: 55, crystal: 4 },
    costGrowth: 1.55,
  },
};

export const JOB_ORDER: AdventurerJob[] = [
  'warrior',
  'swordsman',
  'cleric',
  'rogue',
  'mage',
];

export const JOBS: Record<AdventurerJob, JobDef> = {
  warrior: {
    id: 'warrior',
    name: '戦士',
    sprite: 'sprites/warrior.png',
    roleLabel: '盾役',
    passiveLabel: '狙われやすく被ダメ-15%',
    baseStats: { hp: 30, atk: 4.4, def: 3.1, spd: 0.9 },
  },
  swordsman: {
    id: 'swordsman',
    name: '剣士',
    sprite: 'sprites/swordsman.png',
    roleLabel: '単体火力',
    passiveLabel: '25%で1.8倍会心',
    baseStats: { hp: 22, atk: 6.4, def: 1.7, spd: 1.12 },
  },
  cleric: {
    id: 'cleric',
    name: '僧侶',
    sprite: 'sprites/cleric.png',
    roleLabel: '回復',
    passiveLabel: '味方のHP低下時に回復',
    baseStats: { hp: 22, atk: 3.5, def: 1.8, spd: 1.0 },
  },
  rogue: {
    id: 'rogue',
    name: '盗賊',
    sprite: 'sprites/rogue.png',
    roleLabel: '宝物＆手数',
    passiveLabel: '宝物獲得+12%/人',
    baseStats: { hp: 20, atk: 4.8, def: 1.4, spd: 1.45 },
  },
  mage: {
    id: 'mage',
    name: '魔術師',
    sprite: 'sprites/mage.png',
    roleLabel: '全体攻撃',
    passiveLabel: '敵全体に魔法ダメージ',
    baseStats: { hp: 18, atk: 5.0, def: 1.3, spd: 1.05 },
  },
};

export const ADVENTURER_NAMES: string[] = [
  'アレン', 'ルミナ', 'ガルド', 'セナ', 'ロイド', 'フィーネ', 'カイン', 'ミレイ',
  'バルト', 'ノエル', 'レオン', 'リリィ', 'ジル', 'ティナ', 'ハルト', 'アイラ',
  'クレイ', 'ソラ', 'ドラン', 'ユイ', 'マルス', 'メル', 'ヴォルフ', 'エリス',
  'トール', 'ナナ', 'ライガ', 'ヒカリ', 'オズ', 'ココ', 'ゼクス', 'リン',
];

export const ADVENTURER_TRAITS: AdventurerTrait[] = [
  { id: 'bold', label: '剛腕', description: 'ATK +14%', mult: { atk: 1.14 } },
  { id: 'sturdy', label: '頑強', description: 'HP +15%', mult: { hp: 1.15 } },
  { id: 'ironwall', label: '鉄壁', description: 'DEF +18%', mult: { def: 1.18 } },
  { id: 'swift', label: '俊足', description: 'SPD +15%', mult: { spd: 1.15 } },
  { id: 'lucky', label: '強運', description: '宝物 +8%', mult: { treasure: 0.08 } },
  { id: 'balanced', label: '不屈', description: '全ステ +6%', mult: { hp: 1.06, atk: 1.06, def: 1.06, spd: 1.06 } },
];

export const DUNGEON_BIOMES: DungeonBiome[] = [
  {
    id: 'cave',
    name: '緑の洞窟',
    bgTop: '#4B6B56',
    bgBottom: '#2B3F33',
    floorColor: '#6D6552',
    accent: '#81C784',
  },
  {
    id: 'ruins',
    name: '苔むす遺跡',
    bgTop: '#56645F',
    bgBottom: '#333C3A',
    floorColor: '#8B8574',
    accent: '#B5C99A',
  },
  {
    id: 'mine',
    name: '紅蓮の坑道',
    bgTop: '#6B4237',
    bgBottom: '#3D221D',
    floorColor: '#755348',
    accent: '#F59E42',
  },
  {
    id: 'ice',
    name: '蒼氷の回廊',
    bgTop: '#4A6E82',
    bgBottom: '#273D4D',
    floorColor: '#88A6B8',
    accent: '#7CE0F9',
  },
  {
    id: 'abyss',
    name: '星屑の深淵',
    bgTop: '#3C4766',
    bgBottom: '#21273A',
    floorColor: '#5B6275',
    accent: '#F0C75E',
  },
];

export const ENEMY_PREFIXES = ['迷宮の', '古の', '狂気の', '堅牢な', '俊敏な', '煌めく'];
export const GOBLIN_NAMES = ['ゴブリン', 'コボルド', 'オーク斥候', '洞窟の盗人', '石砕き'];
export const BOSS_NAMES = ['赤翼の小竜', '迷宮の番竜', '紅蓮のワイバーン', '古竜の幼体', '深淵の守護竜'];

export const BUFF_ORDER: BuffId[] = [
  'prodBoost',
  'tapBoost',
  'capBoost',
  'offlineBoost',
  'innSpeed',
  'floorRecovery',
  'adventurerPower',
  'shopSynergy',
  'eliteVisitor',
  'treasureMult',
  'dungeonSpeed',
  'foodEfficiency',
  'fastMode',
  'autoDispatch',
  'crystalFinder',
  'grandEmpire',
  'mythicAura',
];

export const BUFFS: Record<BuffId, BuffDef> = {
  prodBoost: {
    id: 'prodBoost',
    name: '豊穣の祝福',
    category: 'town',
    description: '全資源の自動生産量を恒久上昇。',
    maxLevel: 25,
    baseCost: 6,
    costGrowth: 2.1,
    effectLabel: (lv) => `生産 ×${(1 + lv * 0.15).toFixed(2)}`,
  },
  tapBoost: {
    id: 'tapBoost',
    name: '黄金の斧',
    category: 'town',
    description: '木を切るタップ量を +1 ずつ恒久強化。',
    maxLevel: 20,
    baseCost: 8,
    costGrowth: 2.2,
    effectLabel: (lv) => `タップ +${lv}`,
  },
  capBoost: {
    id: 'capBoost',
    name: '四次元の蔵',
    category: 'town',
    description: '倉庫を拡張し、木材・食料・石材・鉄鉱石の保管上限を恒久的に引き上げる（Lv1で街に倉庫が建つ）。',
    maxLevel: 25,
    baseCost: 6,
    costGrowth: 1.8,
    effectLabel: (lv) => `上限 ×${Math.pow(1.4, lv).toFixed(2)}`,
  },
  offlineBoost: {
    id: 'offlineBoost',
    name: '永遠の砂時計',
    category: 'town',
    description: 'オフライン進行できる時間上限を解放・延長する（初期0分・Lv1で街に時計塔が建つ）。',
    maxLevel: 12,
    baseCost: 8,
    costGrowth: 2.1,
    effectLabel: (lv) => `上限 ${formatMinutes(getOfflineCapMinutesForLevel(lv))}`,
  },
  innSpeed: {
    id: 'innSpeed',
    name: '旅人の道標',
    category: 'adventurer',
    description: '宿屋へ冒険者が訪れるペースを短縮。',
    maxLevel: 12,
    baseCost: 14,
    costGrowth: 2.3,
    effectLabel: (lv) => `来訪間隔 -${lv * 2}秒`,
  },
  floorRecovery: {
    id: 'floorRecovery',
    name: '隊長の旗印',
    category: 'adventurer',
    description: 'フロア突破時にパーティ全員のHPを追加回復する（基礎8%に上乗せ）。',
    maxLevel: 10,
    baseCost: 24,
    costGrowth: 2.5,
    effectLabel: (lv) => `突破回復 +${lv * 6}%（計${8 + lv * 6}%）`,
  },
  adventurerPower: {
    id: 'adventurerPower',
    name: '勇者の勲章',
    category: 'adventurer',
    description: '全冒険者の全ステータスを恒久強化。',
    maxLevel: 25,
    baseCost: 14,
    costGrowth: 2.4,
    effectLabel: (lv) => `全ステ ×${(1 + lv * 0.12).toFixed(2)}`,
  },
  shopSynergy: {
    id: 'shopSynergy',
    name: '匠の秘伝書',
    category: 'adventurer',
    description: '武器屋・防具屋の共通倍率効果を底上げ。',
    maxLevel: 20,
    baseCost: 32,
    costGrowth: 2.65,
    effectLabel: (lv) => `装備効果 ×${(1 + lv * 0.15).toFixed(2)}`,
  },
  eliteVisitor: {
    id: 'eliteVisitor',
    name: '名声の灯',
    category: 'adventurer',
    description: '来訪する冒険者のレベル帯を引き上げる（下限+1・上限+2ずつ上昇）。',
    maxLevel: 15,
    baseCost: 50,
    costGrowth: 3.0,
    effectLabel: (lv) => `来訪Lv帯 +${lv}〜+${lv * 2}`,
  },
  treasureMult: {
    id: 'treasureMult',
    name: '強欲の指輪',
    category: 'dungeon',
    description: '迷宮で獲得する宝物の量を恒久上昇。',
    maxLevel: 25,
    baseCost: 10,
    costGrowth: 2.35,
    effectLabel: (lv) => `宝物 ×${(1 + lv * 0.15).toFixed(2)}`,
  },
  dungeonSpeed: {
    id: 'dungeonSpeed',
    name: '韋駄天の靴',
    category: 'dungeon',
    description: '完全オート迷宮の進行・戦闘スピードを高速化。',
    maxLevel: 15,
    baseCost: 20,
    costGrowth: 2.55,
    effectLabel: (lv) => `速度 ×${(1 + lv * 0.15).toFixed(2)}`,
  },
  foodEfficiency: {
    id: 'foodEfficiency',
    name: '魔法の保存食',
    category: 'dungeon',
    description: '迷宮出撃時に消費する食料コストを削減。',
    maxLevel: 12,
    baseCost: 22,
    costGrowth: 2.55,
    effectLabel: (lv) => `食料 -${Math.round((1 - Math.pow(0.92, lv)) * 100)}%`,
  },
  fastMode: {
    id: 'fastMode',
    name: '高速探索の証',
    category: 'dungeon',
    description: '迷宮画面に「⚡高速モード」切替（約2.5倍速）を解放する。',
    maxLevel: 1,
    baseCost: 30,
    costGrowth: 1,
    effectLabel: (lv) => (lv >= 1 ? '解放済み（約2.5倍速切替）' : '未解放'),
  },
  autoDispatch: {
    id: 'autoDispatch',
    name: '自動遠征の鐘',
    category: 'dungeon',
    description: '全滅帰還後、食料がある限り自動で1Fへ再出撃する。',
    maxLevel: 1,
    baseCost: 45,
    costGrowth: 1,
    effectLabel: (lv) => (lv >= 1 ? '解放済み' : '未解放'),
  },
  crystalFinder: {
    id: 'crystalFinder',
    name: '蒼晶の羅針盤',
    category: 'dungeon',
    description: '迷宮で得られる魔晶石の量を増やす。',
    maxLevel: 20,
    baseCost: 70,
    costGrowth: 2.9,
    effectLabel: (lv) => `魔晶石 ×${(1 + lv * 0.25).toFixed(2)}`,
  },
  grandEmpire: {
    id: 'grandEmpire',
    name: '栄光の建国憲章',
    category: 'town',
    description: '来訪する冒険者のレベル帯を丸ごと引き上げる上位秘宝。',
    maxLevel: 15,
    baseCost: 350,
    costGrowth: 4.2,
    effectLabel: (lv) => `来訪Lv ×${Math.pow(1.25, lv).toFixed(2)}`,
  },
  mythicAura: {
    id: 'mythicAura',
    name: '世界樹の加護',
    category: 'dungeon',
    description: '街の全生産・冒険者全ステ・宝物獲得を同時に底上げする最上位秘宝。',
    maxLevel: 15,
    baseCost: 1400,
    costGrowth: 5.5,
    effectLabel: (lv) => `全領域 ×${Math.pow(1.25, lv).toFixed(2)}`,
  },
};
