import { useState } from 'react';
import {
  FACILITIES,
  FACILITY_CATEGORIES,
  FACILITY_ORDER,
  RESOURCE_META,
} from '../game/config.ts';
import { formatMinutes, formatNumber } from '../game/format.ts';
import {
  canAfford,
  getArmorMultiplier,
  getAutoChopIntervalSec,
  getAutoChopYield,
  getBulkFacilityCost,
  getChopAmount,
  getFacilityCost,
  getMaxAffordableCount,
  getOfflineCapMinutes,
  getPartyCapacity,
  getRemainingFacilityLevels,
  getTotalWorkers,
  getTownScore,
  getWeaponMultiplier,
} from '../game/formulas.ts';
import type {
  BuyMode,
  FacilityCategory,
  FacilityId,
  GameState,
  ResourceId,
} from '../game/types.ts';
import { TownScene } from './TownScene.tsx';

interface TownTabProps {
  state: GameState;
  buyMode: BuyMode;
  onChangeBuyMode: (mode: BuyMode) => void;
  onChop: () => number;
  onUpgrade: (id: FacilityId, count: number | 'max') => void;
}

function getFacilityEffectLabel(id: FacilityId, state: GameState): string {
  const lv = state.facilities[id];
  switch (id) {
    case 'cabin': {
      if (lv <= 0) return '建設で木こり+1人（10秒ごとに自動伐採を開始！）';
      const interval = getAutoChopIntervalSec(state);
      const yieldAmt = getAutoChopYield(state);
      if (interval >= 1) {
        return `木こり +${lv}人・${interval.toFixed(1).replace(/\.0$/, '')}秒ごとに自動伐採 (+${formatNumber(yieldAmt)})`;
      }
      return `木こり +${lv}人・毎秒 ${(1 / interval).toFixed(1)}回 自動伐採 (+${formatNumber(yieldAmt)})`;
    }
    case 'farm':
      return lv > 0 ? `農夫 ${lv}人が食料を栽培中` : '食料の自動生産を開始';
    case 'warehouse':
      return lv > 0 ? `保管上限拡大中（Lv.${lv}）` : '資源上限を拡張';
    case 'clocktower':
      return `現在のオフライン上限: ${formatMinutes(getOfflineCapMinutes(state))}`;
    case 'mine':
      return lv > 0 ? `鉱夫 ${lv}人が採掘中` : '石材・鉄鉱石の生産＆冒険者解放';
    case 'inn':
      return lv > 0 ? `滞在枠 ${5 + lv * 2}人` : '冒険者の来訪がスタート！';
    case 'weaponShop':
      return `全ATK ×${getWeaponMultiplier(state).toFixed(2)}`;
    case 'armorShop':
      return `全HP/DEF ×${getArmorMultiplier(state).toFixed(2)}`;
    case 'guild': {
      if (lv <= 0) return 'Lv1で無限迷宮を解放（最大2人編成）';
      const cap = getPartyCapacity(state);
      const maxLv = FACILITIES.guild.maxLevel ?? 4;
      if (lv >= maxLv) {
        return `最大${cap}人編成・進行+${(lv - 1) * 6}%・食料-${(lv - 1) * 5}%（最大Lv）`;
      }
      return `最大${cap}人編成・進行+${(lv - 1) * 6}%（次Lvで${cap + 1}人）`;
    }
    case 'arcaneLab':
      return lv > 0 ? `全資源生産 +${lv * 10}%` : '魔晶石と全生産を少し強化';
  }
}

export function TownTab({
  state,
  buyMode,
  onChangeBuyMode,
  onChop,
  onUpgrade,
}: TownTabProps) {
  const [activeCategory, setActiveCategory] = useState<FacilityCategory>('production');
  const chopAmt = getChopAmount(state);
  const score = getTownScore(state);
  const workers = getTotalWorkers(state);
  const visibleFacilities = FACILITY_ORDER.filter((id) => state.unlocked.facilities[id]);
  const unlockedCategories = FACILITY_CATEGORIES.filter((cat) =>
    visibleFacilities.some((id) => FACILITIES[id].category === cat.id),
  );
  const currentCategory: FacilityCategory = unlockedCategories.some(
    (cat) => cat.id === activeCategory,
  )
    ? activeCategory
    : (unlockedCategories[0]?.id ?? 'production');
  const categoryFacilities = visibleFacilities.filter(
    (id) => FACILITIES[id].category === currentCategory,
  );

  return (
    <>
      <TownScene state={state} onChop={onChop} />

      <button type="button" id="chop-tree-btn" className="chop-cta" onClick={() => onChop()}>
        <img src="/sprites/icon_wood.png" alt="" className="pixel" />
        <span>木を切る (+{formatNumber(chopAmt)})</span>
      </button>

      <div className="summary-strip">
        <div className="summary-stats">
          <span>街発展度: {score}</span>
          <span>住民: {workers}人</span>
        </div>
      </div>

      <div className="section-heading">
        <h2 className="section-heading-title">施設の建設・強化</h2>
        {state.unlocked.buyModes && (
          <div className="buy-mode-group" role="group" aria-label="施設の一括強化切替">
            <span className="buy-mode-label">一括</span>
            {(['1', '5', 'max'] as BuyMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                id={`buymode-${mode}`}
                className={`buy-mode-btn${buyMode === mode ? ' active' : ''}`}
                onClick={() => onChangeBuyMode(mode)}
              >
                {mode === 'max' ? 'MAX' : `×${mode}`}
              </button>
            ))}
          </div>
        )}
      </div>

      {unlockedCategories.length >= 2 && (
        <div className="facility-cat-tabs" role="tablist" aria-label="施設カテゴリ">
          {unlockedCategories.map((cat) => {
            const affordableCount = visibleFacilities.filter(
              (id) =>
                FACILITIES[id].category === cat.id &&
                getRemainingFacilityLevels(id, state.facilities[id]) > 0 &&
                canAfford(state.resources, getFacilityCost(id, state.facilities[id])),
            ).length;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={currentCategory === cat.id}
                id={`facility-cat-${cat.id}`}
                className={`facility-cat-btn${currentCategory === cat.id ? ' active' : ''}`}
                onClick={() => setActiveCategory(cat.id)}
              >
                <span>{cat.label}</span>
                {affordableCount > 0 && (
                  <span className="facility-cat-badge">{affordableCount}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="card-list">
        {categoryFacilities.map((id) => {
          const def = FACILITIES[id];
          const lv = state.facilities[id];
          const remaining = getRemainingFacilityLevels(id, lv);
          const isMaxed = remaining <= 0;
          const buyCount = isMaxed
            ? 0
            : buyMode === 'max'
              ? Math.max(1, getMaxAffordableCount(state, id))
              : buyMode === '5'
                ? Math.min(5, remaining)
                : 1;
          const cost = isMaxed ? {} : getBulkFacilityCost(id, lv, buyCount);
          const affordable =
            !isMaxed &&
            (buyMode === 'max'
              ? getMaxAffordableCount(state, id) > 0
              : canAfford(state.resources, cost));

          return (
            <div key={id} id={`facility-card-${id}`} className="pixel-card facility-card">
              <div className="facility-icon-wrap">
                <img src={def.sprite} alt={def.name} className="pixel" />
              </div>

              <div className="facility-info">
                <div className="facility-title-row">
                  <span className="facility-name">{def.name}</span>
                  <span className="lv-pill">
                    {def.maxLevel !== undefined ? `Lv.${lv}/${def.maxLevel}` : `Lv.${lv}`}
                  </span>
                </div>
                <p className="facility-desc">{def.description}</p>
                <div className="facility-meta">{getFacilityEffectLabel(id, state)}</div>
              </div>

              <div className="facility-buy-col">
                {isMaxed ? (
                  <button
                    type="button"
                    id={`upgrade-${id}`}
                    className="btn btn-sm"
                    disabled
                  >
                    MAX
                  </button>
                ) : (
                  <>
                    <div className="cost-pills">
                      {(Object.entries(cost) as [ResourceId, number][]).map(([resId, amt]) => {
                        const short = state.resources[resId] < amt;
                        return (
                          <span
                            key={resId}
                            className={`cost-pill${short ? ' short' : ''}`}
                            title={RESOURCE_META[resId].name}
                          >
                            <img
                              src={RESOURCE_META[resId].icon}
                              alt={RESOURCE_META[resId].name}
                              className="pixel"
                            />
                            {formatNumber(amt)}
                          </span>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      id={`upgrade-${id}`}
                      className={`btn btn-sm ${lv === 0 ? 'btn-orange' : 'btn-green'}`}
                      disabled={!affordable}
                      onClick={() => onUpgrade(id, buyMode === 'max' ? 'max' : buyCount)}
                    >
                      {lv === 0 ? '建設' : `+${buyCount}`}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
