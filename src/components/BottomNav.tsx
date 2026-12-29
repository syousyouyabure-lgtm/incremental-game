import type { GameState, TabId } from '../game/types.ts';

interface BottomNavProps {
  state: GameState;
  activeTab: TabId | null;
  onSelect: (tab: TabId) => void;
  hasVisitorAlert: boolean;
  hasTreasureAlert: boolean;
}

const TAB_ITEMS: { id: TabId; label: string; icon: string }[] = [
  { id: 'town', label: '建設', icon: 'sprites/cabin.png' },
  { id: 'adventurers', label: '冒険者', icon: 'sprites/warrior.png' },
  { id: 'dungeon', label: '迷宮', icon: 'sprites/dungeon_gate.png' },
  { id: 'treasure', label: '宝物', icon: 'sprites/icon_treasure.png' },
];

export function BottomNav({
  state,
  activeTab,
  onSelect,
  hasVisitorAlert,
  hasTreasureAlert,
}: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="メインナビゲーション">
      {TAB_ITEMS.map((item) => {
        const locked = !state.unlocked.tabs[item.id];
        const showDot =
          !locked &&
          ((item.id === 'adventurers' && hasVisitorAlert) ||
            (item.id === 'treasure' && hasTreasureAlert));
        return (
          <button
            key={item.id}
            type="button"
            id={`tab-${item.id}`}
            className={`nav-btn${activeTab === item.id ? ' active' : ''}${locked ? ' locked' : ''}`}
            onClick={() => onSelect(item.id)}
          >
            <img src={item.icon} alt="" className="pixel" />
            <span>{item.label}</span>
            {showDot && <span className="nav-dot" aria-label="通知あり" />}
          </button>
        );
      })}
    </nav>
  );
}
