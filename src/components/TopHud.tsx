import { RESOURCE_META, RESOURCE_ORDER } from '../game/config.ts';
import { formatMinutes, formatNumber, formatRate } from '../game/format.ts';
import {
  getOfflineCapMinutes,
  getProductionRates,
  getResourceCaps,
} from '../game/formulas.ts';
import type { GameState } from '../game/types.ts';

interface TopHudProps {
  state: GameState;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onOpenDungeon: () => void;
}

export function TopHud({
  state,
  muted,
  onToggleMute,
  onOpenSettings,
  onOpenDungeon,
}: TopHudProps) {
  const rates = getProductionRates(state);
  const caps = getResourceCaps(state);
  const offlineMins = getOfflineCapMinutes(state);

  const d = state.dungeon;
  const totalHp = d.units.reduce((acc, u) => acc + Math.max(0, u.hp), 0);
  const maxHp = d.units.reduce((acc, u) => acc + u.maxHp, 0);
  const hpPct = maxHp > 0 ? Math.max(0, Math.min(100, (totalHp / maxHp) * 100)) : 0;

  return (
    <header className="top-hud">
      <div className="hud-header-row">
        <h1 className="game-title">ひとりの木こりと無限迷宮</h1>
        <div className="hud-actions">
          <span className="offline-badge" id="offline-cap-badge">
            オフライン {formatMinutes(offlineMins)}
          </span>
          <button
            type="button"
            id="mute-toggle-btn"
            className="hud-icon-btn"
            aria-label={muted ? '音をオン' : '音をオフ'}
            onClick={onToggleMute}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            id="settings-btn"
            className="hud-icon-btn"
            aria-label="設定"
            onClick={onOpenSettings}
          >
            ⚙
          </button>
        </div>
      </div>

      <div className="resource-grid">
        {RESOURCE_ORDER.map((id) => {
          if (!state.unlocked.resources[id]) {
            return (
              <div className="res-chip locked" key={id} id={`res-chip-${id}`} aria-label="未解放の素材">
                <span className="res-chip-mystery" aria-hidden="true">?</span>
                <div className="res-chip-body">
                  <span className="res-chip-val">???</span>
                  <span className="res-chip-sub">未解放</span>
                </div>
              </div>
            );
          }
          const meta = RESOURCE_META[id];
          const val = state.resources[id];
          const cap = caps[id];
          const rate = rates[id];
          return (
            <div className="res-chip" key={id} id={`res-chip-${id}`}>
              <img src={meta.icon} alt={meta.name} className="pixel" />
              <div className="res-chip-body">
                <span className="res-chip-val">
                  {formatNumber(val)}
                  {Number.isFinite(cap) ? `/${formatNumber(cap)}` : ''}
                </span>
                <span className="res-chip-sub">
                  {meta.name}
                  {rate > 0 ? ` +${formatRate(rate)}` : ''}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {d.status === 'running' && d.currentFloor && (
        <button
          type="button"
          id="dungeon-minibar"
          className="dungeon-minibar"
          onClick={onOpenDungeon}
        >
          <div className="dungeon-minibar-left">
            <span className="dungeon-minibar-floor">
              迷宮 {d.currentFloor.floor}F{d.blitzMode ? ' ⚡' : ''}
            </span>
            <div className="mini-hp-track">
              <div className="mini-hp-fill" style={{ width: `${hpPct}%` }} />
            </div>
          </div>
          <span className="dungeon-minibar-reward">
            確保 {formatNumber(d.securedRewards.treasure)} / +{formatNumber(d.currentFloorPending.treasure)}
          </span>
        </button>
      )}
    </header>
  );
}
