import { useState } from 'react';
import { BUFFS, BUFF_ORDER } from '../game/config.ts';
import { formatNumber } from '../game/format.ts';
import { getBuffCost } from '../game/formulas.ts';
import type { BuffCategory, BuffId, GameState } from '../game/types.ts';

interface TreasureTabProps {
  state: GameState;
  onBuyBuff: (id: BuffId) => void;
}

const FILTER_LABELS: { id: 'all' | BuffCategory; label: string }[] = [
  { id: 'all', label: 'すべて' },
  { id: 'town', label: '街' },
  { id: 'adventurer', label: '冒険者' },
  { id: 'dungeon', label: '迷宮' },
];

export function TreasureTab({ state, onBuyBuff }: TreasureTabProps) {
  const [filter, setFilter] = useState<'all' | BuffCategory>('all');

  if (!state.unlocked.tabs.treasure) {
    return (
      <div className="empty-note">
        無限迷宮で「宝物」を1つ以上持ち帰ると、恒常バフを解放できるようになります。
      </div>
    );
  }

  const items = BUFF_ORDER.filter(
    (id) => filter === 'all' || BUFFS[id].category === filter,
  );

  return (
    <>
      <div className="treasure-banner">
        <div className="treasure-banner-main">
          <img src="/sprites/icon_treasure.png" alt="宝物" className="pixel" />
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#6b4209' }}>所持宝物</div>
            <div className="treasure-amount">{formatNumber(state.resources.treasure)}</div>
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: '11px', color: '#5c3b0a', fontWeight: 700 }}>
          累計獲得: {formatNumber(state.totalEarned.treasure)}
          <br />
          最高到達: {state.dungeon.bestFloor}F
        </div>
      </div>

      <div className="filter-row">
        {FILTER_LABELS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`buy-mode-btn${filter === f.id ? ' active' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="card-list">
        {items.map((id) => {
          const def = BUFFS[id];
          const lv = state.buffs[id];
          const maxed = lv >= def.maxLevel;
          const cost = getBuffCost(id, lv);
          const affordable = !maxed && state.resources.treasure >= cost;

          return (
            <div
              key={id}
              id={`buff-card-${id}`}
              className={`pixel-card buff-card${maxed ? ' maxed' : ''}`}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="facility-title-row">
                  <span className="facility-name">{def.name}</span>
                  <span className="lv-pill">
                    Lv.{lv}/{def.maxLevel}
                  </span>
                </div>
                <p className="facility-desc">{def.description}</p>
                <div className="facility-meta">{def.effectLabel(lv)}</div>
              </div>

              <div className="facility-buy-col">
                {maxed ? (
                  <span className="lv-pill" style={{ background: '#357428' }}>
                    MAX
                  </span>
                ) : (
                  <>
                    <span className={`cost-pill${!affordable ? ' short' : ''}`}>
                      <img src="/sprites/icon_treasure.png" alt="宝物" className="pixel" />
                      {formatNumber(cost)}
                    </span>
                    <button
                      type="button"
                      id={`buy-buff-${id}`}
                      className="btn btn-sm btn-gold"
                      disabled={!affordable}
                      onClick={() => onBuyBuff(id)}
                    >
                      強化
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
