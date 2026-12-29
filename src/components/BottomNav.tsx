import type { GameState, TabId } from '../game/types.ts';

interface BottomNavProps {
  state: GameState;
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  hasVisitorAlert: boolean;
  hasTreasureAlert: boolean;
}

const TAB_ITEMS: { id: TabId; label: string; icon: string }[] = [
  { id: 'town', label: '街', icon: '/sprites/cabin.png' },
  { id: 'adventurers', label: '冒険者', icon: '/sprites/warrior.png' },
  { id: 'dungeon', label: '迷宮', icon: '/sprites/dungeon_gate.png' },
  { id: 'treasure', label: '宝物', icon: '/sprites/icon_treasure.png' },
];

export function BottomNav({
  state,
  activeTab,
  onSelect,
  hasVisitorAlert,
  hasTreasureAlert,
}: BottomNavProps) {
  const visibleTabs = TAB_ITEMS.filter((t) => state.unlocked.tabs[t.id]);
  if (visibleTabs.length <= 1) return null;

  return (
    <nav className="bottom-nav" aria-label="メインナビゲーション">
      {visibleTabs.map((item) => {
        const showDot =
          (item.id === 'adventurers' && hasVisitorAlert) ||
          (item.id === 'treasure' && hasTreasureAlert);
        return (
          <button
            key={item.id}
            type="button"
            id={`tab-${item.id}`}
            className={`nav-btn${activeTab === item.id ? ' active' : ''}`}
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
