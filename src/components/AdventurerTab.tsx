import { useState } from 'react';
import { JOBS } from '../game/config.ts';
import { formatNumber } from '../game/format.ts';
import {
  getAdventurerEffectivePower,
  getAdventurerEffectiveStats,
  getArmorMultiplier,
  getPartyCapacity,
  getRosterCapacity,
  getSummonFoodCost,
  getTownScore,
  getVisitorIntervalSec,
  getWeaponMultiplier,
} from '../game/formulas.ts';
import type { Adventurer, GameState } from '../game/types.ts';

interface AdventurerTabProps {
  state: GameState;
  onSummon: () => void;
  onRecruit: (visitorId: string, replaceId?: string) => void;
  onDismissVisitor: (visitorId: string) => void;
  onDismissAdventurer: (advId: string) => void;
  onToggleParty: (advId: string) => void;
  onAutoSelectParty: () => void;
}

export function AdventurerTab({
  state,
  onSummon,
  onRecruit,
  onDismissVisitor,
  onDismissAdventurer,
  onToggleParty,
  onAutoSelectParty,
}: AdventurerTabProps) {
  const [replacingVisitor, setReplacingVisitor] = useState<Adventurer | null>(null);

  const score = getTownScore(state);
  const wMult = getWeaponMultiplier(state);
  const aMult = getArmorMultiplier(state);
  const rosterCap = getRosterCapacity(state);
  const partyCap = getPartyCapacity(state);
  const interval = getVisitorIntervalSec(state);
  const summonCost = getSummonFoodCost(state);
  const timerPct = Number.isFinite(interval)
    ? Math.max(0, Math.min(100, ((interval - state.visitorTimer) / interval) * 100))
    : 0;

  if (!state.unlocked.tabs.adventurers) {
    return (
      <div className="empty-note">
        「建設」タブの「生産」から「採掘場」を建設すると、宿屋などの戦闘系施設が解放されます。
      </div>
    );
  }

  if (state.facilities.inn <= 0) {
    return (
      <div className="empty-note">
        「建設」タブの「戦闘」から「宿屋」を建設すると、街発展度に応じた個性ゆたかな冒険者たちがやってきます。
      </div>
    );
  }

  const handleRecruitClick = (v: Adventurer) => {
    if (state.roster.length >= rosterCap) {
      setReplacingVisitor(v);
      return;
    }
    onRecruit(v.id);
  };

  return (
    <>
      <div className="shop-mult-row">
        <div className="mult-box">
          <div className="mult-label">街発展度</div>
          <div className="mult-val">{score}</div>
        </div>
        <div className="mult-box">
          <div className="mult-label">武器屋 ATK</div>
          <div className="mult-val">×{wMult.toFixed(2)}</div>
        </div>
        <div className="mult-box">
          <div className="mult-label">防具屋 HP/DEF</div>
          <div className="mult-val">×{aMult.toFixed(2)}</div>
        </div>
      </div>

      <h2 className="section-heading">
        <span>宿屋の来訪者 ({state.visitors.length}/4)</span>
        <button
          type="button"
          id="summon-visitor-btn"
          className="btn btn-sm btn-orange"
          disabled={state.resources.food < summonCost}
          onClick={onSummon}
        >
          呼び込み (食料 {formatNumber(summonCost)})
        </button>
      </h2>

      <div className="pixel-card" style={{ padding: '6px 10px' }}>
        <div style={{ fontSize: '11px', color: 'var(--ink-soft)', display: 'flex', justifyContent: 'space-between' }}>
          <span>次の来訪まで {Math.ceil(Math.max(0, state.visitorTimer))}秒</span>
          <span>街が発展するほど強い新人が来訪！</span>
        </div>
        <div className="visitor-timer-bar">
          <div className="visitor-timer-fill" style={{ width: `${timerPct}%` }} />
        </div>
      </div>

      {state.visitors.length === 0 ? (
        <div className="empty-note">いま来訪者はいません。少し待つか「呼び込み」を試してください。</div>
      ) : (
        <div className="card-list">
          {state.visitors.map((v) => {
            const job = JOBS[v.job];
            const eff = getAdventurerEffectiveStats(v, state);
            return (
              <div key={v.id} className="pixel-card adv-card">
                <div className="adv-sprite-box">
                  <img src={job.sprite} alt={job.name} className="pixel" />
                </div>
                <div className="adv-info">
                  <div className="adv-head">
                    <span className="adv-name">{v.name}</span>
                    <span className={`grade-badge grade-${v.grade === '★' ? 'star' : v.grade}`}>{v.grade}</span>
                    <span className="lv-pill">{job.name}</span>
                  </div>
                  <div className="adv-sub">
                    特性「{v.trait?.label ?? '不屈'}」({v.trait?.description ?? '全ステ +6%'}) ・ 来訪時発展度 {v.arrivedTownScore}
                  </div>
                  <div className="adv-stats">
                    <span>HP {formatNumber(eff.hp)}</span>
                    <span>ATK {formatNumber(eff.atk)}</span>
                    <span>DEF {formatNumber(eff.def)}</span>
                    <span>SPD {eff.spd}</span>
                  </div>
                </div>
                <div className="adv-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-green"
                    onClick={() => handleRecruitClick(v)}
                  >
                    {state.roster.length >= rosterCap ? '入替' : '雇う'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onDismissVisitor(v.id)}
                  >
                    見送
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <h2 className="section-heading">
        <span>
          滞在メンバー ({state.roster.length}/{rosterCap})・編成 ({state.partyIds.length}/{partyCap})
        </span>
        <button
          type="button"
          id="auto-party-btn"
          className="btn btn-sm btn-blue"
          disabled={state.roster.length === 0}
          onClick={onAutoSelectParty}
        >
          おすすめ編成
        </button>
      </h2>

      {state.roster.length === 0 ? (
        <div className="empty-note">来訪者を「雇う」とパーティへ編成できます。</div>
      ) : (
        <div className="card-list">
          {[...state.roster]
            .sort(
              (a, b) =>
                getAdventurerEffectivePower(b, state) - getAdventurerEffectivePower(a, state),
            )
            .map((adv) => {
              const job = JOBS[adv.job];
              const eff = getAdventurerEffectiveStats(adv, state);
              const inParty = state.partyIds.includes(adv.id);
              const power = getAdventurerEffectivePower(adv, state);
              return (
                <div
                  key={adv.id}
                  className={`pixel-card adv-card${inParty ? ' in-party' : ''}`}
                >
                  <div className="adv-sprite-box">
                    <img src={job.sprite} alt={job.name} className="pixel" />
                  </div>
                  <div className="adv-info">
                    <div className="adv-head">
                      <span className="adv-name">{adv.name}</span>
                      <span className={`grade-badge grade-${adv.grade === '★' ? 'star' : adv.grade}`}>{adv.grade}</span>
                      <span className="lv-pill">{job.name}</span>
                      {inParty && (
                        <span className="lv-pill" style={{ background: '#357428' }}>
                          編成中
                        </span>
                      )}
                    </div>
                    <div className="adv-sub">
                      {job.passiveLabel} ・ 戦力 {formatNumber(power)} ・ 発展度 {adv.arrivedTownScore}産
                    </div>
                    <div className="adv-stats">
                      <span>HP {formatNumber(eff.hp)}</span>
                      <span>ATK {formatNumber(eff.atk)}</span>
                      <span>DEF {formatNumber(eff.def)}</span>
                      <span>SPD {eff.spd}</span>
                    </div>
                  </div>
                  <div className="adv-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${inParty ? '' : 'btn-green'}`}
                      onClick={() => onToggleParty(adv.id)}
                    >
                      {inParty ? '外す' : '編成'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => onDismissAdventurer(adv.id)}
                    >
                      別れ
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {replacingVisitor && (
        <div className="modal-backdrop" onClick={() => setReplacingVisitor(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">
              <span>世代交代：{replacingVisitor.name} を迎える</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setReplacingVisitor(null)}
              >
                ×
              </button>
            </h3>
            <p style={{ margin: 0, fontSize: '12px', color: 'var(--ink-soft)' }}>
              滞在枠（{rosterCap}人）が満杯です。送り出す冒険者を1人選んでください。
            </p>
            <div className="card-list">
              {state.roster.map((adv) => (
                <button
                  key={adv.id}
                  type="button"
                  className="btn"
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => {
                    onRecruit(replacingVisitor.id, adv.id);
                    setReplacingVisitor(null);
                  }}
                >
                  <span>
                    {adv.name}（{JOBS[adv.job].name} / 発展度{adv.arrivedTownScore}産）
                  </span>
                  <span>戦力 {formatNumber(getAdventurerEffectivePower(adv, state))}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
