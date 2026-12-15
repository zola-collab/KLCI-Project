import { useState, useRef, useEffect } from 'react';
import {
  Bell,
  CandlestickChart,
  Plus,
  AlertTriangle,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import type { NavTab } from '../types';

export interface PortfolioAlert {
  id: string;
  level: 'warning' | 'profit' | 'info';
  title: string;
  detail: string;
}

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenTransaction: () => void;
  alerts: PortfolioAlert[];
  userEmail?: string | null;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'dca', label: 'DCA Schedule' },
  { id: 'simulasi', label: 'Simulation' },
  { id: 'tetapan', label: 'Settings' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onOpenTransaction,
  alerts,
  userEmail,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    if (notifOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [notifOpen]);

  const urgentCount = alerts.filter((a) => a.level !== 'info').length;

  return (
    <header className="sticky top-0 z-40 bg-surface-container/95 backdrop-blur-md border-b border-outline-variant/30">
      <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single-line Brand Mark */}
        <button
          type="button"
          onClick={() => onSelectTab('portfolio')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
        >
          <div className="w-9 h-9 rounded-xl bg-primary-container/15 flex items-center justify-center text-primary">
            <CandlestickChart className="w-5 h-5" />
          </div>
          <span className="font-display text-[20px] font-extrabold tracking-tight text-on-surface">
            BursaTrack
          </span>
        </button>

        {/* Zone 2: Desktop Single-Line Navigation Links */}
        <nav
          aria-label="Main Navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors duration-150 ${
                  isActive
                    ? 'text-primary border-primary font-semibold'
                    : 'text-on-surface-variant border-transparent hover:text-on-surface'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action + Notifications */}
        <div className="flex items-center gap-2.5 shrink-0 relative" ref={popoverRef}>
          <button
            type="button"
            onClick={onOpenTransaction}
            className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-sm font-semibold hover:bg-primary active:scale-95 transition-all duration-150 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Record Trade</span>
          </button>

          <button
            type="button"
            aria-label="Notifications"
            aria-expanded={notifOpen}
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative min-w-[44px] min-h-[44px] w-10 h-10 rounded-xl flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface active:scale-95 transition-all duration-150"
          >
            <Bell className="w-5 h-5" />
            {urgentCount > 0 && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-secondary" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-12 w-80 sm:w-96 bg-surface-container-high border border-outline-variant/60 rounded-2xl shadow-2xl p-4 z-50 space-y-3">
              <div className="flex items-center justify-between border-b border-outline-variant/30 pb-2.5">
                <div>
                  <h2 className="font-display text-sm font-bold text-on-surface">
                    Portfolio &amp; Risk Alerts
                  </h2>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    {userEmail ? `Synced: ${userEmail}` : 'Automated real-time monitoring'}
                  </p>
                </div>
                <span className="text-xs font-medium text-primary tabular-nums">
                  {alerts.length} alerts
                </span>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {alerts.length === 0 ? (
                  <div className="py-4 text-center text-xs text-on-surface-variant flex flex-col items-center gap-1.5">
                    <CheckCircle2 className="w-5 h-5 text-primary" />
                    <span>All counters are within safe zones.</span>
                  </div>
                ) : (
                  alerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="p-3 rounded-xl bg-surface-container border border-outline-variant/40 flex items-start gap-2.5"
                    >
                      {alert.level === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-tertiary-container shrink-0 mt-0.5" />
                      ) : alert.level === 'profit' ? (
                        <TrendingUp className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-on-surface">{alert.title}</p>
                        <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                          {alert.detail}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
