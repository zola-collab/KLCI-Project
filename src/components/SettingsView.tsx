import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Cloud,
  CloudOff,
  Download,
  LogIn,
  LogOut,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type { TransactionRecord, UserSettings } from '../types';
import { formatRM, getCategoryLabel } from '../utils/format';

interface SettingsViewProps {
  user: User | null;
  authLoading: boolean;
  syncing: boolean;
  settings: UserSettings;
  transactions: TransactionRecord[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onResetDemoData: () => void;
}

export function SettingsView({
  user,
  authLoading,
  syncing,
  settings,
  transactions,
  onSignIn,
  onSignOut,
  onUpdateSettings,
  onResetDemoData,
}: SettingsViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [authError, setAuthError] = useState<string>('');

  const handleLogin = async () => {
    setAuthError('');
    try {
      await onSignIn();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in failed. Please try again.',
      );
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Type',
      'Code',
      'Counter',
      'Category',
      'Unit Price (RM)',
      'Units',
      'Total (RM)',
      'Cut-Loss Limit (RM)',
    ];
    const rows = transactions.map((tx) => [
      new Date(tx.timestamp).toISOString().split('T')[0],
      tx.type === 'beli' ? 'BUY' : 'SELL',
      tx.code,
      `"${tx.name.replace(/"/g, '""')}"`,
      `"${getCategoryLabel(tx.category)}"`,
      tx.price.toFixed(2),
      tx.units.toString(),
      tx.total.toFixed(2),
      tx.cutLossLimitPrice.toFixed(2),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'bursatrack-transactions.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 lg:space-y-6">
      <div>
        <h1 className="font-display text-[24px] leading-[32px] font-bold tracking-[-0.015em] text-on-surface">
          Settings &amp; Risk Controls
        </h1>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Manage cloud sync, cut-loss thresholds, and portfolio data exports
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Account & Cloud Sync */}
        <section className="lg:col-span-5 bg-surface-container rounded-xl p-5 border border-outline-variant/40 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary-container/15 text-primary flex items-center justify-center">
                {user ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="font-display text-[17px] font-semibold text-on-surface">
                  Cloud Sync (Firestore)
                </h2>
                <p className="text-xs text-on-surface-variant">
                  {user
                    ? syncing
                      ? 'Saving changes...'
                      : 'Active & synced across devices'
                    : 'Local mode (browser storage)'}
                </p>
              </div>
            </div>
          </div>

          {authLoading ? (
            <div className="h-12 rounded-xl bg-surface-container-high animate-pulse" />
          ) : user ? (
            <div className="space-y-3 pt-2 border-t border-outline-variant/30">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container font-display font-bold flex items-center justify-center shrink-0">
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-on-surface truncate">
                      {user.displayName || 'BursaTrack Investor'}
                    </p>
                    <p className="text-xs text-on-surface-variant truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-high text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-2 border-t border-outline-variant/30">
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Sign in with your Google account to permanently store and sync
                your stock holdings, transactions, M&amp;E/KLCI watchlist,
                research target prices, Q1 2027 DCA schedule, and custom notes
                across devices.
              </p>
              <button
                type="button"
                onClick={() => void handleLogin()}
                className="w-full py-2.5 px-4 rounded-xl bg-primary-container text-on-primary-container text-sm font-semibold hover:bg-primary transition-colors flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google</span>
              </button>
              {authError && (
                <p className="text-xs text-tertiary">{authError}</p>
              )}
            </div>
          )}
        </section>

        {/* Risk & Cut-Loss Thresholds */}
        <section className="lg:col-span-7 bg-surface-container rounded-xl p-5 border border-outline-variant/40 space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-[17px] font-semibold text-on-surface">
                Risk Management Parameters
              </h2>
              <p className="text-xs text-on-surface-variant">
                Adjust cut-loss alert limits and profit-lock targets
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="setting-cb"
                className="block text-xs font-medium text-on-surface-variant"
              >
                Portfolio Circuit Breaker Limit (%)
              </label>
              <input
                id="setting-cb"
                type="number"
                min={-50}
                max={-1}
                step={1}
                value={settings.circuitBreakerPct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val) && val <= -1 && val >= -50) {
                    onUpdateSettings({ circuitBreakerPct: val });
                  }
                }}
                className="w-full bg-surface-container-lowest text-on-surface text-sm font-semibold tabular-nums rounded-xl border border-outline-variant/60 px-3.5 py-2.5 focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="setting-cl"
                className="block text-xs font-medium text-on-surface-variant"
              >
                Default Cut-Loss for New Buys (%)
              </label>
              <input
                id="setting-cl"
                type="number"
                min={-50}
                max={-1}
                step={1}
                value={settings.defaultCutLossPct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val) && val <= -1 && val >= -50) {
                    onUpdateSettings({ defaultCutLossPct: val });
                  }
                }}
                className="w-full bg-surface-container-lowest text-on-surface text-sm font-semibold tabular-nums rounded-xl border border-outline-variant/60 px-3.5 py-2.5 focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="setting-pl"
                className="block text-xs font-medium text-on-surface-variant"
              >
                Profit-Lock Trigger (%)
              </label>
              <input
                id="setting-pl"
                type="number"
                min={5}
                max={200}
                step={1}
                value={settings.profitLockPct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val) && val >= 5 && val <= 200) {
                    onUpdateSettings({ profitLockPct: val });
                  }
                }}
                className="w-full bg-surface-container-lowest text-on-surface text-sm font-semibold tabular-nums rounded-xl border border-outline-variant/60 px-3.5 py-2.5 focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="setting-cash"
                className="block text-xs font-medium text-on-surface-variant"
              >
                Dividend &amp; Cash Buffer (RM)
              </label>
              <input
                id="setting-cash"
                type="number"
                min={0}
                step={100}
                value={settings.cashReserve}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val) && val >= 0) {
                    onUpdateSettings({ cashReserve: val });
                  }
                }}
                className="w-full bg-surface-container-lowest text-on-surface text-sm font-semibold tabular-nums rounded-xl border border-outline-variant/60 px-3.5 py-2.5 focus:outline-none focus:border-primary-container"
              />
              <p className="text-[11px] text-on-surface-variant tabular-nums">
                Current: {formatRM(settings.cashReserve)}
              </p>
            </div>
          </div>

          {/* Market Status Switch */}
          <div className="pt-3 border-t border-outline-variant/30 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-on-surface">
                Bursa Malaysia Market Status
              </p>
              <p className="text-xs text-on-surface-variant">
                Display trading session status on the portfolio dashboard
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.marketOpen}
              onClick={() =>
                onUpdateSettings({ marketOpen: !settings.marketOpen })
              }
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                settings.marketOpen
                  ? 'bg-primary-container/20 text-primary border border-primary/30'
                  : 'bg-surface-container-high text-on-surface-variant border border-outline-variant/40'
              }`}
            >
              {settings.marketOpen ? 'Open' : 'Closed'}
            </button>
          </div>
        </section>

        {/* Data & Export */}
        <section className="lg:col-span-12 bg-surface-container rounded-xl p-5 border border-outline-variant/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-surface-container-high text-on-surface-variant flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-[16px] font-semibold text-on-surface">
                Export &amp; Data Management
              </h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Download transaction history as a CSV file or restore default portfolio data.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface text-xs font-semibold hover:bg-surface-bright transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download CSV</span>
            </button>

            {confirmReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoData();
                    setConfirmReset(false);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-error-container text-on-error-container text-xs font-semibold"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-2.5 rounded-xl bg-surface-container-high text-xs text-on-surface-variant"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-tertiary-container/40 text-tertiary text-xs font-semibold hover:bg-error-container/20 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset Default Data</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
