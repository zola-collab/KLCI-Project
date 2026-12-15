import { useState, useMemo, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useBursaStore } from './hooks/useBursaStore';
import { TopBar, type PortfolioAlert } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { PortfolioView } from './components/PortfolioView';
import { WatchlistView } from './components/WatchlistView';
import { DcaScheduleView } from './components/DcaScheduleView';
import { SimulationView } from './components/SimulationView';
import { SettingsView } from './components/SettingsView';
import { TransactionSheet } from './components/TransactionSheet';
import {
  BASELINE_BUFFER_CAPITAL,
  BASELINE_BUFFER_DIVIDEND_GAIN,
} from './data/seedData';
import type { NavTab, TransactionType, AssetCategory } from './types';

export default function App() {
  const {
    user,
    authReady,
    syncing,
    fatalError,
    holdings,
    transactions,
    dcaItems,
    settings,
    watchlist,
    klciIndex,
    announcements,
    researchTargets,
    signIn,
    signOut,
    submitTransaction,
    updatePrice,
    deleteTransaction,
    toggleDcaItem,
    updateSettings,
    addWatchlistItem,
    updateWatchlistItem,
    removeWatchlistItem,
    updateKlciIndex,
    addAnnouncement,
    updateResearchTarget,
    resetDemoData,
  } = useBursaStore();

  if (fatalError) {
    throw fatalError;
  }

  const [activeTab, setActiveTab] = useState<NavTab>('portfolio');
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [preselectCode, setPreselectCode] = useState<string | undefined>(undefined);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 2800);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const currentPortfolioValue = useMemo(() => {
    const holdingsVal = holdings.reduce(
      (sum, h) => sum + h.units * h.currentPrice,
      0,
    );
    const bufferGain =
      settings.cashReserve >= BASELINE_BUFFER_CAPITAL
        ? BASELINE_BUFFER_DIVIDEND_GAIN
        : 0;
    return holdingsVal + settings.cashReserve + bufferGain;
  }, [holdings, settings.cashReserve]);

  const alerts = useMemo<PortfolioAlert[]>(() => {
    const list: PortfolioAlert[] = [];
    holdings.forEach((h) => {
      const pct =
        h.buyPrice > 0 ? ((h.currentPrice - h.buyPrice) / h.buyPrice) * 100 : 0;
      const buffer = pct - h.cutLossPct;
      if (pct <= h.cutLossPct) {
        list.push({
          id: `cl-hit-${h.id}`,
          level: 'warning',
          title: `Sell Cut-Loss: ${h.name} (${h.code})`,
          detail: `Return ${pct.toFixed(1)}% has breached the ${h.cutLossPct}% limit.`,
        });
      } else if (buffer <= 2.5) {
        list.push({
          id: `cl-warn-${h.id}`,
          level: 'warning',
          title: `Cut-Loss Warning: ${h.name} (${h.code})`,
          detail: `Current price RM ${h.currentPrice.toFixed(2)} (${pct.toFixed(1)}%) — approaching ${h.cutLossPct}% limit.`,
        });
      } else if (pct >= settings.profitLockPct) {
        list.push({
          id: `pl-${h.id}`,
          level: 'profit',
          title: `Lock 50% Profit: ${h.name} (${h.code})`,
          detail: `Gain +${pct.toFixed(1)}% exceeded the +${settings.profitLockPct}% target.`,
        });
      }
    });

    list.push({
      id: 'cb-info',
      level: 'info',
      title: 'Circuit Breaker Monitoring Active',
      detail: `Maximum portfolio drawdown limit is set to ${settings.circuitBreakerPct}%.`,
    });
    return list;
  }, [holdings, settings.profitLockPct, settings.circuitBreakerPct]);

  const openTransaction = (code?: string) => {
    setPreselectCode(code);
    setTxSheetOpen(true);
  };

  const handleSubmitTransaction = async (payload: {
    type: TransactionType;
    code: string;
    name: string;
    category: AssetCategory;
    price: number;
    units: number;
    cutLossPct: number;
  }) => {
    await submitTransaction(payload);
    setTxSheetOpen(false);
    const actionText = payload.type === 'beli' ? 'Buy order for' : 'Sell order for';
    setToastMsg(`${actionText} ${payload.name} saved to Portfolio`);
  };

  const handleUpdatePrice = async (holdingId: string, newPrice: number) => {
    await updatePrice(holdingId, newPrice);
    setToastMsg('Market price updated');
  };

  const handleResetDemoData = async () => {
    await resetDemoData();
    setToastMsg('Default portfolio data restored');
  };

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenTransaction={() => openTransaction()}
        alerts={alerts}
        userEmail={user?.email}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 pt-4 md:pt-6 pb-28 md:pb-12">
        {activeTab === 'portfolio' && (
          <PortfolioView
            holdings={holdings}
            transactions={transactions}
            settings={settings}
            klciIndex={klciIndex}
            announcements={announcements}
            researchTargets={researchTargets}
            onOpenTransaction={openTransaction}
            onOpenWatchlist={() => setActiveTab('watchlist')}
            onUpdatePrice={handleUpdatePrice}
            onDeleteTransaction={deleteTransaction}
          />
        )}

        {activeTab === 'watchlist' && (
          <WatchlistView
            watchlist={watchlist}
            holdings={holdings}
            dcaItems={dcaItems}
            announcements={announcements}
            researchTargets={researchTargets}
            klciIndex={klciIndex}
            onUpdateKlciIndex={(nextLevel) => {
              updateKlciIndex(nextLevel);
              setToastMsg('FBM KLCI index updated');
            }}
            onAddWatchlistItem={(item) => {
              addWatchlistItem(item);
              setToastMsg(`${item.name} added to Watchlist`);
            }}
            onUpdateWatchlistItem={(id, partial) => {
              updateWatchlistItem(id, partial);
              setToastMsg('Watchlist target updated');
            }}
            onRemoveWatchlistItem={(id) => {
              removeWatchlistItem(id);
              setToastMsg('Counter removed from Watchlist');
            }}
            onBuyFromWatchlist={(item) => openTransaction(item.code)}
            onBuyByCode={(code) => openTransaction(code)}
            onAddAnnouncement={(item) => {
              addAnnouncement(item);
              setToastMsg(`Announcement logged for ${item.name}`);
            }}
            onUpdateResearchTarget={(target) => {
              updateResearchTarget(target);
              setToastMsg(`Research target updated for ${target.code}`);
            }}
          />
        )}

        {activeTab === 'dca' && (
          <DcaScheduleView
            dcaItems={dcaItems}
            researchTargets={researchTargets}
            onToggleDcaItem={toggleDcaItem}
            onRecordBuyFromDca={(code) => openTransaction(code)}
          />
        )}

        {activeTab === 'simulasi' && (
          <SimulationView currentPortfolioValue={currentPortfolioValue} />
        )}

        {activeTab === 'tetapan' && (
          <SettingsView
            user={user}
            authLoading={!authReady}
            syncing={syncing}
            settings={settings}
            transactions={transactions}
            onSignIn={async () => {
              await signIn();
              setToastMsg('Google account synced successfully');
            }}
            onSignOut={async () => {
              await signOut();
              setToastMsg('Signed out successfully');
            }}
            onUpdateSettings={updateSettings}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <TransactionSheet
        open={txSheetOpen}
        onClose={() => setTxSheetOpen(false)}
        holdings={holdings}
        watchlist={watchlist}
        researchTargets={researchTargets}
        defaultCutLossPct={settings.defaultCutLossPct}
        preselectCode={preselectCode}
        onSubmitTransaction={handleSubmitTransaction}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] bg-surface-container-highest text-on-surface px-4 py-2.5 rounded-xl border border-primary/40 shadow-xl flex items-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
          <span className="text-xs font-medium whitespace-nowrap">{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
