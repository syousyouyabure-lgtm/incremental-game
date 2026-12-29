import { formatNumber } from '../game/format.ts';
import {
  getExpeditionFoodCost,
  getPartyTreasureBonus,
} from '../game/formulas.ts';
import type { GameState } from '../game/types.ts';

interface DungeonTabProps {
  state: GameState;
  onStart: () => void;
  onRetreat: () => void;
  onToggleFastMode: () => void;
  onToggleAutoDispatch: () => void;
  onJumpToAdventurers: () => void;
}

export function DungeonTab({
  state,
  onStart,
  onRetreat,
  onToggleFastMode,
  onToggleAutoDispatch,
  onJumpToAdventurers,
}: DungeonTabProps) {
  if (state.facilities.guild <= 0) {
    return (
      <div className="empty-note">
        「建設」タブの「戦闘」から「冒険者ギルド」を建設すると、完全オートの無限迷宮に挑戦できるようになります。
      </div>
    );
  }

  const d = state.dungeon;
  const floor = d.currentFloor;
  const room = floor ? floor.rooms[floor.currentRoomIndex] : null;
  const foodCost = getExpeditionFoodCost(state, Math.max(1, state.partyIds.length));
  const treasureBonus = getPartyTreasureBonus(state);
  const canStart =
    state.facilities.guild > 0 &&
    state.partyIds.length > 0 &&
    state.resources.food >= foodCost &&
    d.status === 'idle';
  const fastActive = state.buffs.fastMode >= 1 && d.fastMode;

  const biomeBg = floor
    ? `linear-gradient(180deg, ${floor.biome.bgTop} 0%, ${floor.biome.bgBottom} 100%)`
    : 'linear-gradient(180deg, #4b6b56 0%, #2a3e31 100%)';

  return (
    <>
      <div className="battle-stage" style={{ background: biomeBg }}>
        <div className="battle-stage-top">
          <span>
            {floor
              ? `${floor.floor}F ${floor.biome.name}${floor.isBossFloor ? ' 【BOSS階】' : ''}`
              : '無限迷宮 待機中（毎回1Fから開始）'}
          </span>
          <span className="stage-badge">
            {floor && room
              ? `部屋 ${floor.currentRoomIndex + 1}/${floor.rooms.length}${fastActive ? ' ⚡高速' : ''}`
              : `最高到達 ${d.bestFloor}F`}
          </span>
        </div>

        <div className="battle-arena">
          {d.status === 'running' && floor && room ? (
            <>
              <div className="battle-side">
                {d.units.map((u) => {
                  const pct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
                  const isActive =
                    d.phase === 'combat' &&
                    d.activeActor?.side === 'party' &&
                    d.activeActor.id === u.adventurerId;
                  const isActing = u.attackTimer > 0;
                  const isMoving = d.phase === 'moving' && u.hp > 0;
                  const framePos =
                    u.attackTimer > 0.22
                      ? '75% 0%'
                      : u.attackTimer > 0
                        ? '100% 0%'
                        : '0% 0%';
                  const unitFloats = d.floatingTexts.filter(
                    (f) => f.targetId === u.adventurerId,
                  );
                  return (
                    <div
                      key={u.adventurerId}
                      className={`unit-slot party${isActing ? ' acting' : ''}${isActive ? ' active-turn' : ''}${u.flashTimer > 0 ? ' hit' : ''}${u.hp <= 0 ? ' ko' : ''}`}
                    >
                      {unitFloats.map((f) => (
                        <span
                          key={f.id}
                          className="battle-float unit-float"
                          style={{ color: f.color }}
                        >
                          {f.text}
                        </span>
                      ))}
                      {u.flashTimer > 0 && u.hitEffect && (
                        <span className={`hit-vfx ${u.hitEffect}`} aria-hidden="true" />
                      )}
                      <div
                        className={`unit-sprite-sheet${isMoving ? ' marching' : ''}`}
                        role="img"
                        aria-label={u.name}
                        style={{
                          backgroundImage: `url('sprites/${u.job}_sheet.png')`,
                          ...(isMoving ? {} : { backgroundPosition: framePos }),
                        }}
                      />
                      <div className="unit-hp-bar">
                        <div className="unit-hp-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="battle-side">
                {room.type === 'treasure' && d.phase !== 'moving' && (
                  <div className={`unit-slot${room.cleared ? ' defeated' : ''}`}>
                    <img
                      src="sprites/icon_treasure.png"
                      alt="宝箱"
                      className="pixel"
                      style={{ width: '56px', height: '56px' }}
                    />
                  </div>
                )}
                {room.type === 'shrine' && d.phase !== 'moving' && (
                  <div className={`unit-slot${room.cleared ? ' defeated' : ''}`}>
                    <img
                      src="sprites/icon_crystal.png"
                      alt="癒しの泉"
                      className="pixel"
                      style={{ width: '52px', height: '52px' }}
                    />
                  </div>
                )}
                {d.phase !== 'moving' &&
                  room.enemies.map((e) => {
                    const pct = Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100));
                    const isActive =
                      d.phase === 'combat' &&
                      d.activeActor?.side === 'enemy' &&
                      d.activeActor.id === e.id;
                    const isActing = e.attackTimer > 0;
                    const enemyFloats = d.floatingTexts.filter(
                      (f) => f.targetId === e.id,
                    );
                    return (
                      <div
                        key={e.id}
                        className={`unit-slot enemy${e.isBoss ? ' boss' : ''}${isActing ? ' acting' : ''}${isActive ? ' active-turn' : ''}${e.flashTimer > 0 ? ' hit' : ''}${e.hp <= 0 ? ' defeated' : ''}`}
                      >
                      {enemyFloats.map((f) => (
                        <span
                          key={f.id}
                          className="battle-float unit-float"
                          style={{ color: f.color }}
                        >
                          {f.text}
                        </span>
                      ))}
                      {e.flashTimer > 0 && e.hitEffect && (
                        <span className={`hit-vfx ${e.hitEffect}`} aria-hidden="true" />
                      )}
                      <img src={`sprites/${e.sprite}.png`} alt={e.name} className="pixel" />
                      <div className="unit-hp-bar">
                        <div className="unit-hp-fill enemy" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div style={{ width: '100%', textAlign: 'center', zIndex: 3, paddingBottom: '12px' }}>
              <img
                src="sprites/dungeon_gate.png"
                alt="迷宮入口"
                className="pixel"
                style={{ width: '78px', height: '78px', margin: '0 auto 6px' }}
              />
              <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '12px', textShadow: '0 2px 0 #1f140d' }}>
                {d.autoRestartTimer > 0
                  ? `自動再出撃まで ${d.autoRestartTimer.toFixed(1)}秒…`
                  : '完全オート探索。全滅時は1つ前の階までの報酬を持ち帰ります。'}
              </div>
            </div>
          )}

          {d.floatingTexts
            .filter((f) => !f.targetId)
            .map((f) => (
              <span
                key={f.id}
                className="battle-float"
                style={{
                  color: f.color,
                  left: f.target === 'party' ? '26%' : f.target === 'enemy' ? '74%' : '50%',
                  top: '18%',
                }}
              >
                {f.text}
              </span>
            ))}
        </div>

        {d.status === 'running' && (
          <div className="battle-narration" id="battle-narration">
            {d.actionBanner || '探索を開始した…'}
          </div>
        )}

        <div
          className={`battle-ground${d.status === 'running' && d.phase === 'moving' ? ' moving' : ''}`}
          style={{ backgroundColor: floor ? floor.biome.floorColor : '#6d6552' }}
        />
      </div>

      <div className="dungeon-reward-grid">
        <div className="reward-box secured">
          <div className="reward-title">確保済み（1F〜{(floor?.floor ?? 1) - 1}F）</div>
          <div className="reward-val">
            <img src="sprites/icon_treasure.png" alt="宝物" className="pixel" />
            <span>{formatNumber(d.securedRewards.treasure)}</span>
            {d.securedRewards.crystal > 0 && (
              <>
                <img src="sprites/icon_crystal.png" alt="魔晶石" className="pixel" />
                <span>{formatNumber(d.securedRewards.crystal)}</span>
              </>
            )}
          </div>
        </div>
        <div className="reward-box">
          <div className="reward-title">この階の未確保ドロップ</div>
          <div className="reward-val">
            <img src="sprites/icon_treasure.png" alt="宝物" className="pixel" />
            <span>{formatNumber(d.currentFloorPending.treasure)}</span>
            {d.currentFloorPending.crystal > 0 && (
              <>
                <img src="sprites/icon_crystal.png" alt="魔晶石" className="pixel" />
                <span>{formatNumber(d.currentFloorPending.crystal)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="pixel-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700 }}>
          <span>編成中: {state.partyIds.length}人</span>
          <span>宝物倍率: ×{treasureBonus.toFixed(2)}</span>
          <span>出撃食料: {formatNumber(foodCost)}</span>
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          {d.status === 'idle' ? (
            <button
              type="button"
              id="start-dungeon-btn"
              className="btn btn-orange"
              style={{ flex: 1 }}
              disabled={!canStart}
              onClick={onStart}
            >
              1Fから出撃（食料 -{formatNumber(foodCost)}）
            </button>
          ) : (
            <button
              type="button"
              id="retreat-dungeon-btn"
              className="btn btn-danger"
              style={{ flex: 1 }}
              onClick={onRetreat}
            >
              撤退（確保分を持ち帰る）
            </button>
          )}

          {state.partyIds.length === 0 && (
            <button type="button" className="btn btn-blue" onClick={onJumpToAdventurers}>
              編成へ
            </button>
          )}
        </div>

        {(state.buffs.fastMode >= 1 || state.buffs.autoDispatch >= 1) && (
          <div className="dungeon-toggle-row">
            {state.buffs.fastMode >= 1 && (
              <button
                type="button"
                id="fast-mode-toggle"
                className={`btn btn-sm ${d.fastMode ? 'btn-gold' : ''}`}
                style={{ flex: 1 }}
                onClick={onToggleFastMode}
              >
                ⚡高速モード: {d.fastMode ? 'ON（約2.5倍速）' : 'OFF（通常速度）'}
              </button>
            )}
            {state.buffs.autoDispatch >= 1 && (
              <button
                type="button"
                id="auto-dispatch-toggle"
                className={`btn btn-sm ${d.autoDispatch ? 'btn-green' : ''}`}
                style={{ flex: 1 }}
                onClick={onToggleAutoDispatch}
              >
                自動再出撃: {d.autoDispatch ? 'ON' : 'OFF'}
              </button>
            )}
          </div>
        )}
      </div>

      {d.lastResult && (
        <div className="pixel-card" style={{ background: '#fff3d4' }}>
          <div style={{ fontFamily: 'var(--font-pixel)', fontSize: '13px', marginBottom: '2px' }}>
            前回結果：{d.lastResult.endedFloor}Fで{d.lastResult.outcome === 'wipe' ? '全滅' : '撤退'}
            （{d.lastResult.clearedFloor}Fまで持ち帰り）
          </div>
          <div style={{ fontSize: '12px', color: 'var(--ink-soft)' }}>
            獲得: 宝物 +{formatNumber(d.lastResult.secured.treasure)}
            {d.lastResult.secured.crystal > 0 ? ` / 魔晶石 +${formatNumber(d.lastResult.secured.crystal)}` : ''}
            {d.lastResult.lost.treasure > 0
              ? `（未確保 ${formatNumber(d.lastResult.lost.treasure)} は喪失）`
              : ''}
          </div>
        </div>
      )}

      <h2 className="section-heading">
        <span>遠征ログ（出撃回数 {d.totalRuns}回）</span>
      </h2>
      <div className="log-box">
        {d.logs.length === 0 ? (
          <div className="log-line">まだ遠征記録がありません。</div>
        ) : (
          d.logs.map((line, i) => (
            <div key={i} className="log-line">
              {line}
            </div>
          ))
        )}
      </div>
    </>
  );
}
