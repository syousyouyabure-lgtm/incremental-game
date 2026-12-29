import { useEffect, useRef, useState } from 'react';
import { JOBS } from '../game/config.ts';
import { formatNumber } from '../game/format.ts';
import { getAutoChopIntervalSec, getAutoChopYield } from '../game/formulas.ts';
import type { GameState } from '../game/types.ts';

interface TownSceneProps {
  state: GameState;
  onChop: () => number;
}

interface ChopPop {
  id: number;
  x: number;
  y: number;
  text: string;
}

export function TownScene({ state, onChop }: TownSceneProps) {
  const [chopping, setChopping] = useState(false);
  const [pops, setPops] = useState<ChopPop[]>([]);
  const popSeqRef = useRef(1);
  const lastAutoChopRef = useRef(state.autoChopCount);

  const f = state.facilities;
  const partyMembers = state.roster
    .filter((a) => state.partyIds.includes(a.id))
    .slice(0, 3);

  const triggerChopFeedback = (x: number, y: number, text: string) => {
    setChopping(false);
    requestAnimationFrame(() => setChopping(true));
    const id = popSeqRef.current++;
    setPops((prev) => [...prev.slice(-6), { id, x, y, text }]);
    window.setTimeout(() => {
      setPops((prev) => prev.filter((p) => p.id !== id));
    }, 800);
  };

  useEffect(() => {
    const prev = lastAutoChopRef.current;
    if (state.autoChopCount < prev) {
      lastAutoChopRef.current = state.autoChopCount;
      return;
    }
    if (state.autoChopCount > prev) {
      const hits = state.autoChopCount - prev;
      lastAutoChopRef.current = state.autoChopCount;
      const gain = getAutoChopYield(state) * hits;
      triggerChopFeedback(62, 118, `+${formatNumber(gain)}`);
    }
  }, [state.autoChopCount, state]);

  const handleTreeTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(40, Math.min(rect.width - 40, e.clientX - rect.left));
    const y = Math.max(36, Math.min(rect.height - 40, e.clientY - rect.top));
    const gained = onChop();
    triggerChopFeedback(x, y, `+${formatNumber(gained)}`);
  };

  const interval = getAutoChopIntervalSec(state);
  const showAutoChop = f.cabin >= 1 && Number.isFinite(interval);
  const autoProgress = showAutoChop
    ? Math.max(0, Math.min(100, (state.autoChopTimer / interval) * 100))
    : 0;
  const remainingSec = showAutoChop ? Math.max(0, interval - state.autoChopTimer) : 0;

  return (
    <div
      className="town-scene"
      id="town-scene"
      role="button"
      tabIndex={0}
      aria-label="木をタップして伐採する"
      onClick={handleTreeTap}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const gained = onChop();
          triggerChopFeedback(62, 118, `+${formatNumber(gained)}`);
        }
      }}
    >
      <div className="sky-cloud" style={{ top: '20px' }} />
      <div className="sky-cloud c2" />
      <div className="sky-cloud c3" />

      <div className="meadow-hill" />
      <div className="dirt-path" />

      {/* Back row buildings (unlocked dynamically) */}
      {state.buffs.offlineBoost > 0 && (
        <img
          src="/sprites/clocktower.png"
          alt="時計塔"
          className="pixel scene-sprite"
          style={{ left: '34%', bottom: '84px', width: '72px', height: '72px', zIndex: 2 }}
        />
      )}
      {f.arcaneLab > 0 && (
        <img
          src="/sprites/arcane_lab.png"
          alt="魔導工房"
          className="pixel scene-sprite"
          style={{ left: '49%', bottom: '88px', width: '68px', height: '68px', zIndex: 2 }}
        />
      )}
      {f.guild > 0 && (
        <img
          src="/sprites/guild.png"
          alt="冒険者ギルド"
          className="pixel scene-sprite"
          style={{ left: '61%', bottom: '82px', width: '74px', height: '74px', zIndex: 3 }}
        />
      )}
      {f.guild > 0 && (
        <img
          src="/sprites/dungeon_gate.png"
          alt="無限迷宮入口"
          className="pixel scene-sprite"
          style={{ right: '4px', bottom: '52px', width: '76px', height: '76px', zIndex: 4 }}
        />
      )}

      {/* Middle row buildings */}
      {f.mine > 0 && (
        <img
          src="/sprites/mine.png"
          alt="採掘場"
          className="pixel scene-sprite"
          style={{ left: '16%', bottom: '86px', width: '66px', height: '66px', zIndex: 2 }}
        />
      )}
      {state.buffs.capBoost > 0 && (
        <img
          src="/sprites/warehouse.png"
          alt="倉庫"
          className="pixel scene-sprite"
          style={{ left: '28%', bottom: '56px', width: '58px', height: '58px', zIndex: 4 }}
        />
      )}
      {f.cabin > 0 && (
        <img
          src="/sprites/cabin.png"
          alt="木こりの小屋"
          className="pixel scene-sprite"
          style={{ left: '18%', bottom: '36px', width: '66px', height: '66px', zIndex: 5 }}
        />
      )}
      {f.inn > 0 && (
        <img
          src="/sprites/inn.png"
          alt="宿屋"
          className="pixel scene-sprite"
          style={{ left: '46%', bottom: '50px', width: '72px', height: '72px', zIndex: 5 }}
        />
      )}
      {f.weaponShop > 0 && (
        <img
          src="/sprites/weapon_shop.png"
          alt="武器屋"
          className="pixel scene-sprite"
          style={{ left: '61%', bottom: '46px', width: '64px', height: '64px', zIndex: 6 }}
        />
      )}
      {f.armorShop > 0 && (
        <img
          src="/sprites/armor_shop.png"
          alt="防具屋"
          className="pixel scene-sprite"
          style={{ left: '72%', bottom: '40px', width: '60px', height: '60px', zIndex: 6 }}
        />
      )}
      {f.farm > 0 && (
        <img
          src="/sprites/farm.png"
          alt="畑"
          className="pixel scene-sprite"
          style={{ left: '34%', bottom: '18px', width: '70px', height: '70px', zIndex: 7 }}
        />
      )}

      {/* Starting Tree (always visible!) */}
      <img
        src="/sprites/tree.png"
        alt="はじまりの木"
        className={`pixel scene-sprite clickable${chopping ? ' chopping' : ''}`}
        style={{ left: '2%', bottom: '32px', width: '98px', height: '98px', zIndex: 8 }}
      />

      {/* Initial 1 Woodcutter (stationary at cabin Lv0, chops on tap) */}
      <img
        src="/sprites/woodcutter.png"
        alt="木こり"
        className={`pixel scene-sprite${chopping ? ' chopping' : ''}`}
        style={{ left: '15%', bottom: '20px', width: '44px', height: '44px', zIndex: 9 }}
      />

      {/* Hired auto-woodcutter appears starting from cabin Lv.1 */}
      {f.cabin >= 1 && (
        <img
          src="/sprites/woodcutter.png"
          alt="追加の木こり"
          className="pixel scene-sprite woodcutter-bob"
          style={{ left: '26%', bottom: '24px', width: '36px', height: '36px', zIndex: 8 }}
        />
      )}

      {/* Active party adventurers marching toward the dungeon gate */}
      {partyMembers.map((m, idx) => (
        <img
          key={m.id}
          src={JOBS[m.job].sprite}
          alt={m.name}
          className="pixel scene-sprite party-march"
          style={{
            right: `${20 + idx * 9}%`,
            bottom: `${18 + (idx % 2) * 6}px`,
            width: '40px',
            height: '40px',
            zIndex: 10 + idx,
            animationDelay: `${idx * 0.15}s`,
          }}
        />
      ))}

      <span className="scene-hint-pill">木をタップで伐採</span>
      {showAutoChop && (
        <div className="scene-autochop-pill" id="autochop-pill">
          <span>
            {interval >= 1
              ? `自動伐採: あと ${remainingSec.toFixed(1)}秒`
              : `自動伐採: ${(1 / interval).toFixed(1)}回/秒`}
          </span>
          {interval >= 1 && (
            <div className="autochop-track">
              <div className="autochop-fill" style={{ width: `${autoProgress}%` }} />
            </div>
          )}
        </div>
      )}
      {f.guild > 0 && state.dungeon.bestFloor > 0 && (
        <span className="scene-dungeon-pill">最高 {state.dungeon.bestFloor}F</span>
      )}

      {pops.map((p) => (
        <span
          key={p.id}
          className="float-pop"
          style={{ left: `${p.x}px`, top: `${p.y}px` }}
        >
          {p.text}
        </span>
      ))}
    </div>
  );
}
