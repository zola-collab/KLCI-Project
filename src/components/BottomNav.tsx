import { PieChart, Eye, Calendar, LineChart, Settings } from 'lucide-react';
import type { NavTab } from '../types';

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

const TABS: { id: NavTab; label: string; icon: typeof PieChart }[] = [
  { id: 'portfolio', label: 'Portfolio', icon: PieChart },
  { id: 'watchlist', label: 'Watchlist', icon: Eye },
  { id: 'dca', label: 'DCA Plan', icon: Calendar },
  { id: 'simulasi', label: 'Simulate', icon: LineChart },
  { id: 'tetapan', label: 'Settings', icon: Settings },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="Bottom Navigation"
      className="md:hidden fixed bottom-0 left-0 w-full z-40 bg-surface-container/95 backdrop-blur-md border-t border-outline-variant/30 flex justify-around items-center px-1.5 h-16 pb-safe"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onSelectTab(tab.id)}
            className={`min-h-[44px] min-w-[56px] flex flex-col items-center justify-center rounded-xl px-2 py-1.5 active:scale-95 transition-all duration-150 ${
              isActive
                ? 'bg-primary-container/15 text-primary font-semibold'
                : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
            }`}
          >
            <Icon className="w-[20px] h-[20px]" strokeWidth={isActive ? 2.25 : 1.75} />
            <span className="text-[10px] leading-[13px] tracking-[0.02em] mt-0.5 whitespace-nowrap">
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
