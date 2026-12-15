import { useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  AlertTriangle,
  Plus,
  Pencil,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  Newspaper,
} from 'lucide-react';
import type {
  AssetCategory,
  CounterAnnouncement,
  Holding,
  KlciIndexInfo,
  ResearchTarget,
  TransactionRecord,
  UserSettings,
} from '../types';
import {
  formatRM,
  formatRMCompact,
  formatRMSigned,
  formatPctSigned,
  formatDateMY,
  getCategoryLabel,
} from '../utils/format';
import { BASELINE_BUFFER_CAPITAL, BASELINE_BUFFER_DIVIDEND_GAIN } from '../data/seedData';

interface PortfolioViewProps {
  holdings: Holding[];
  transactions: TransactionRecord[];
  settings: UserSettings;
  klciIndex?: KlciIndexInfo;
  announcements?: CounterAnnouncement[];
  researchTargets?: Record<string, ResearchTarget>;
  onOpenTransaction: (preselectCode?: string) => void;
  onOpenWatchlist?: () => void;
  onUpdatePrice: (holdingId: string, newPrice: number) => void;
  onDeleteTransaction: (txId: string) => void;
}

const CATEGORY_META: {
  name: AssetCategory;
  color: string;
  dotClass: string;
}[] = [
  { name: 'Teras DC & Utiliti', color: '#10b981', dotClass: 'bg-primary-container' },
  { name: 'Semikonduktor', color: '#ffb95f', dotClass: 'bg-secondary' },
  { name: 'Penampan Dividen & Tunai', color: '#4edea3', dotClass: 'bg-primary' },
  { name: 'Satelit Digital', color: '#ff7a73', dotClass: 'bg-tertiary-container' },
];

export function PortfolioView({
  holdings,
  transactions,
  settings,
  klciIndex,
  announcements = [],
  researchTargets = {},
  onOpenTransaction,
  onOpenWatchlist,
  onUpdatePrice,
  onDeleteTransaction,
}: PortfolioViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<AssetCategory | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftPrice, setDraftPrice] = useState<string>('');

  const holdingsModal = holdings.reduce((sum, h) => sum + h.units * h.buyPrice, 0);
  const holdingsCurrent = holdings.reduce((sum, h) => sum + h.units * h.currentPrice, 0);

  const bufferGain =
    settings.cashReserve >= BASELINE_BUFFER_CAPITAL ? BASELINE_BUFFER_DIVIDEND_GAIN : 0;

  const totalModal = holdingsModal + settings.cashReserve;
  const totalCurrent = holdingsCurrent + settings.cashReserve + bufferGain;
  const totalProfitRM = totalCurrent - totalModal;
  const totalProfitPct = totalModal > 0 ? (totalProfitRM / totalModal) * 100 : 0;

  const circuitFloorRM = totalModal * (1 + settings.circuitBreakerPct / 100);
  const isCircuitSafe = totalProfitPct > settings.circuitBreakerPct;

  const categoryTotals = CATEGORY_META.map((cat) => {
    const holdingsInCat = holdings
      .filter((h) => h.category === cat.name)
      .reduce((sum, h) => sum + h.units * h.buyPrice, 0);
    const extraReserve =
      cat.name === 'Penampan Dividen & Tunai' ? settings.cashReserve : 0;
    const amount = holdingsInCat + extraReserve;
    const pct = totalModal > 0 ? (amount / totalModal) * 100 : 0;
    return { ...cat, amount, pct };
  });

  let cumulative = 0;
  const gradientStops = categoryTotals
    .map((cat) => {
      const start = cumulative;
      const end = cumulative + cat.pct;
      cumulative = end;
      return `${cat.color} ${start.toFixed(1)}% ${end.toFixed(1)}%`;
    })
    .join(', ');

  const visibleHoldings = selectedCategory
    ? holdings.filter((h) => h.category === selectedCategory)
    : holdings;

  const startPriceEdit = (h: Holding) => {
    setEditingId(h.id);
    setDraftPrice(h.currentPrice.toFixed(2));
  };

  const commitPriceEdit = (id: string) => {
    const parsed = parseFloat(draftPrice);
    if (!Number.isNaN(parsed) && parsed > 0) {
      onUpdatePrice(id, parsed);
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-5 lg:space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Column: Summary + Donut Allocation */}
        <div className="lg:col-span-5 space-y-5">
          {/* Top Summary Card */}
          <section className="bg-surface-container rounded-xl p-4 sm:p-5 border border-outline-variant/40 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium tracking-[0.03em] text-on-surface-variant">
                  Current Portfolio Value
                </p>
                <h1 className="font-display text-[30px] sm:text-[32px] leading-[40px] font-bold tracking-[-0.02em] text-on-surface tabular-nums mt-0.5">
                  {formatRM(totalCurrent)}
                </h1>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium tabular-nums shrink-0 ${
                  totalProfitRM >= 0
                    ? 'bg-primary-container/15 text-primary'
                    : 'bg-error-container/50 text-tertiary'
                }`}
              >
                {totalProfitRM >= 0 ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <TrendingDown className="w-4 h-4" />
                )}
                {formatPctSigned(totalProfitPct)} ({formatRMSigned(totalProfitRM)})
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline-variant/30">
              <div>
                <p className="text-[11px] font-medium tracking-[0.03em] text-on-surface-variant">
                  Total Capital
                </p>
                <p className="font-display text-[18px] leading-[24px] font-semibold text-on-surface tabular-nums mt-0.5">
                  {formatRM(totalModal)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium tracking-[0.03em] text-on-surface-variant">
                  Market Status
                </p>
                <p
                  className={`text-sm font-semibold mt-0.5 ${
                    settings.marketOpen ? 'text-primary' : 'text-secondary'
                  }`}
                >
                  Bursa Malaysia • {settings.marketOpen ? 'Open' : 'Closed'}
                </p>
                {klciIndex && (() => {
                  const diffPts = klciIndex.level - klciIndex.prevClose;
                  const diffPct =
                    klciIndex.prevClose > 0
                      ? (diffPts / klciIndex.prevClose) * 100
                      : 0;
                  return (
                    <button
                      type="button"
                      onClick={onOpenWatchlist}
                      className="text-[11px] text-on-surface-variant hover:text-primary tabular-nums mt-0.5 transition-colors"
                    >
                      FBM KLCI: {klciIndex.level.toLocaleString('en-MY', { minimumFractionDigits: 2 })}{' '}
                      <span
                        className={
                          diffPts >= 0 ? 'text-primary' : 'text-tertiary-container'
                        }
                      >
                        ({formatPctSigned(diffPct, 2)})
                      </span>
                    </button>
                  );
                })()}
              </div>
            </div>

            {/* Circuit Breaker Status */}
            <div
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border ${
                isCircuitSafe
                  ? 'bg-primary-container/10 border-primary/25 text-primary'
                  : 'bg-error-container/30 border-tertiary-container/40 text-tertiary'
              }`}
            >
              {isCircuitSafe ? (
                <ShieldCheck className="w-5 h-5 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0" />
              )}
              <p className="text-xs font-medium tabular-nums">
                Circuit Breaker: {isCircuitSafe ? 'Safe' : 'Alert Triggered'} (Drawdown Limit{' '}
                {settings.circuitBreakerPct}% / {formatRM(circuitFloorRM, 0)})
              </p>
            </div>
          </section>

          {/* Allocation Donut Chart */}
          <section className="bg-surface-container rounded-xl p-4 sm:p-5 border border-outline-variant/40 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[18px] font-semibold text-on-surface">
                Asset Allocation
              </h2>
              <span className="text-xs font-medium text-on-surface-variant tabular-nums">
                {selectedCategory ? (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(null)}
                    className="text-primary hover:underline"
                  >
                    Show All (4 Categories)
                  </button>
                ) : (
                  '4 Categories'
                )}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              {/* Donut Chart */}
              <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                <div
                  className="w-full h-full rounded-full transition-all duration-300"
                  style={{
                    background:
                      totalModal > 0
                        ? `conic-gradient(${gradientStops})`
                        : '#222a3d',
                  }}
                />
                <div className="absolute w-24 h-24 rounded-full bg-surface-container flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] font-medium text-on-surface-variant">
                    Capital
                  </span>
                  <span className="text-sm font-semibold text-on-surface tabular-nums">
                    {formatRMCompact(totalModal)}
                  </span>
                </div>
              </div>

              {/* Interactive Legend */}
              <div className="w-full space-y-1.5">
                {categoryTotals.map((cat) => {
                  const isSelected = selectedCategory === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() =>
                        setSelectedCategory((prev) =>
                          prev === cat.name ? null : cat.name,
                        )
                      }
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left transition-colors ${
                        isSelected
                          ? 'bg-surface-container-high ring-1 ring-primary/40'
                          : 'hover:bg-surface-container-high/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${cat.dotClass}`}
                        />
                        <span className="text-sm text-on-surface truncate">
                          {getCategoryLabel(cat.name)}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-on-surface-variant tabular-nums shrink-0 ml-2">
                        {Math.round(cat.pct)}% ({formatRMCompact(cat.amount)})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Latest Filings & Counter News Preview */}
          {announcements.length > 0 && (() => {
            const heldSet = new Set(holdings.map((h) => h.code));
            const heldNews = announcements
              .filter((a) => heldSet.has(a.code))
              .sort((a, b) => b.timestamp - a.timestamp)
              .slice(0, 4);

            return (
              <section className="bg-surface-container rounded-xl p-4 sm:p-5 border border-outline-variant/40 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Newspaper className="w-4 h-4 text-primary" />
                    <h2 className="font-display text-[17px] font-semibold text-on-surface">
                      Latest Bursa Filings
                    </h2>
                  </div>
                  {onOpenWatchlist && (
                    <button
                      type="button"
                      onClick={onOpenWatchlist}
                      className="text-xs font-semibold text-primary hover:text-primary-fixed transition-colors"
                    >
                      All Counters News →
                    </button>
                  )}
                </div>

                <div className="divide-y divide-outline-variant/25">
                  {heldNews.map((item) => (
                    <div key={item.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-on-surface">
                          <span className="text-on-surface-variant tabular-nums mr-1.5">
                            {item.code}
                          </span>
                          {item.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                            item.impact === 'alert'
                              ? 'bg-error-container/50 text-tertiary'
                              : item.impact === 'positive'
                                ? 'bg-primary-container/15 text-primary'
                                : 'bg-surface-container-high text-on-surface-variant'
                          }`}
                        >
                          {item.category}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant leading-snug">
                        {item.headline}
                      </p>
                      <p className="text-[10px] text-on-surface-variant/75 tabular-nums">
                        {item.dateLabel} · {item.source}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            );
          })()}
        </div>

        {/* Right Column: Holdings & Cut-Loss Monitor + Recent Transactions */}
        <div className="lg:col-span-7 space-y-5">
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1 gap-2">
              <h2 className="font-display text-[18px] font-semibold text-on-surface">
                Holdings &amp; Cut-Loss Monitor
              </h2>
              <div className="flex items-center gap-3 shrink-0">
                {onOpenWatchlist && (
                  <button
                    type="button"
                    onClick={onOpenWatchlist}
                    className="text-xs font-semibold text-primary hover:text-primary-fixed transition-colors"
                  >
                    M&amp;E Watchlist →
                  </button>
                )}
                <span className="text-xs font-medium text-on-surface-variant tabular-nums">
                  {visibleHoldings.length}{' '}
                  {visibleHoldings.length === 1 ? 'Counter' : 'Counters'}
                </span>
              </div>
            </div>

            {visibleHoldings.length === 0 ? (
              <div className="bg-surface-container rounded-xl p-6 border border-outline-variant/40 text-center space-y-3">
                <p className="text-sm text-on-surface-variant">
                  No stock holdings in this category.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenTransaction()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-sm font-semibold hover:bg-primary transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Record New Buy</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
                {visibleHoldings.map((h) => {
                  const pctReturn =
                    h.buyPrice > 0
                      ? ((h.currentPrice - h.buyPrice) / h.buyPrice) * 100
                      : 0;
                  const bufferToCutLoss = pctReturn - h.cutLossPct;
                  const isCutLossTriggered = pctReturn <= h.cutLossPct;
                  const isCutLossWarning = !isCutLossTriggered && bufferToCutLoss <= 2.5;
                  const isProfitLock = pctReturn >= settings.profitLockPct;

                  let barWidth = 75;
                  let barColor = 'bg-primary-container';
                  if (isCutLossTriggered || isCutLossWarning) {
                    const riskRatio = Math.min(
                      100,
                      Math.max(15, (Math.abs(pctReturn) / Math.abs(h.cutLossPct)) * 100),
                    );
                    barWidth = riskRatio;
                    barColor = 'bg-tertiary-container';
                  } else if (isProfitLock) {
                    barWidth = 100;
                    barColor = 'bg-primary';
                  } else {
                    barWidth = Math.min(92, Math.max(52, 65 + pctReturn * 2.2));
                    barColor = 'bg-primary-container';
                  }

                  const borderClass =
                    isCutLossTriggered || isCutLossWarning
                      ? 'border-tertiary-container/50'
                      : isProfitLock
                        ? 'border-primary/40'
                        : 'border-outline-variant/40';

                  return (
                    <article
                      key={h.id}
                      className={`bg-surface-container rounded-xl p-4 border ${borderClass} space-y-3 flex flex-col justify-between`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="font-display text-[17px] font-semibold text-on-surface truncate">
                                {h.name}
                              </h3>
                              <span className="px-2 py-0.5 rounded bg-surface-container-high text-[11px] font-medium text-on-surface-variant tabular-nums shrink-0">
                                {h.code}
                              </span>
                            </div>

                            {editingId === h.id ? (
                              <div className="flex items-center gap-1.5 mt-1.5">
                                <span className="text-xs text-on-surface-variant">
                                  Current: RM
                                </span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  value={draftPrice}
                                  onChange={(e) => setDraftPrice(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitPriceEdit(h.id);
                                    if (e.key === 'Escape') setEditingId(null);
                                  }}
                                  className="w-20 bg-surface-container-lowest border border-primary/60 rounded-lg px-2 py-1 text-xs text-on-surface tabular-nums focus:outline-none"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => commitPriceEdit(h.id)}
                                  className="px-2 py-1 rounded-lg bg-primary-container text-on-primary-container text-xs font-semibold"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <p className="text-xs text-on-surface-variant tabular-nums">
                                  Buy: RM {h.buyPrice.toFixed(2)} • Current:{' '}
                                  <span className="text-on-surface font-medium">
                                    RM {h.currentPrice.toFixed(2)}
                                  </span>
                                </p>
                                <button
                                  type="button"
                                  aria-label={`Update price for ${h.name}`}
                                  onClick={() => startPriceEdit(h)}
                                  className="text-on-surface-variant hover:text-primary p-0.5 rounded transition-colors"
                                  title="Update market price"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              </div>
                            )}

                            <p className="text-[11px] text-on-surface-variant/80 tabular-nums mt-0.5">
                              {h.units.toLocaleString('en-MY')} units •{' '}
                              {formatRM(h.units * h.currentPrice)}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            {isCutLossTriggered ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container/70 text-error text-[11px] font-semibold">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                SELL CUT-LOSS
                              </span>
                            ) : isCutLossWarning ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container/60 text-error text-[11px] font-medium">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                CUT-LOSS WARNING
                              </span>
                            ) : isProfitLock ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-[11px] font-semibold">
                                LOCK 50% PROFIT
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-primary-container/15 text-primary text-[11px] font-medium">
                                HOLD
                              </span>
                            )}
                            <p
                              className={`text-sm font-semibold tabular-nums mt-1 ${
                                pctReturn < 0 ? 'text-tertiary-container' : 'text-primary'
                              }`}
                            >
                              {formatPctSigned(pctReturn)}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-medium">
                            <span className="text-on-surface-variant">
                              Cut-Loss Limit:{' '}
                              <span
                                className={`tabular-nums ${
                                  isCutLossTriggered || isCutLossWarning
                                    ? 'text-tertiary-container'
                                    : 'text-on-surface'
                                }`}
                              >
                                {h.cutLossPct}%
                              </span>
                            </span>
                            {isCutLossTriggered ? (
                              <span className="text-tertiary-container tabular-nums">
                                Breached Limit ({bufferToCutLoss.toFixed(1)}%)
                              </span>
                            ) : isCutLossWarning ? (
                              <span className="text-secondary tabular-nums">
                                Near Limit (-{bufferToCutLoss.toFixed(1)}% left)
                              </span>
                            ) : isProfitLock ? (
                              <span className="text-primary tabular-nums">
                                Profit Locked (+{bufferToCutLoss.toFixed(1)}% buffer)
                              </span>
                            ) : (
                              <span className="text-primary tabular-nums">
                                Safe Margin (+{bufferToCutLoss.toFixed(1)}%)
                              </span>
                            )}
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                            <div
                              className={`h-full ${barColor} rounded-full transition-all duration-300`}
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {(() => {
                        const rt = researchTargets[h.code];
                        if (!rt) return null;
                        const upside =
                          rt.targetPrice !== null && h.currentPrice > 0
                            ? ((rt.targetPrice - h.currentPrice) / h.currentPrice) * 100
                            : null;
                        return (
                          <div className="bg-surface-container-low/70 rounded-lg px-2.5 py-1.5 border border-outline-variant/25 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-on-surface-variant truncate">
                              {rt.researchHouse} ·{' '}
                              <span
                                className={`font-semibold ${
                                  rt.call === 'Under Review'
                                    ? 'text-tertiary'
                                    : 'text-primary'
                                }`}
                              >
                                {rt.call}
                              </span>
                            </span>
                            {rt.targetPrice !== null ? (
                              <span className="font-semibold text-on-surface tabular-nums shrink-0">
                                TP {formatRM(rt.targetPrice)}
                                {upside !== null && (
                                  <span
                                    className={`ml-1 ${
                                      upside >= 0
                                        ? 'text-primary'
                                        : 'text-tertiary-container'
                                    }`}
                                  >
                                    ({formatPctSigned(upside, 1)})
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-on-surface-variant shrink-0">
                                Unrated
                              </span>
                            )}
                          </div>
                        );
                      })()}

                      <div className="pt-2 border-t border-outline-variant/25 flex items-center justify-between text-xs">
                        <span className="text-on-surface-variant">
                          {getCategoryLabel(h.category)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenTransaction(h.code)}
                          className="text-primary font-semibold hover:text-primary-fixed transition-colors"
                        >
                          Buy / Sell →
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent Transactions Log */}
          <section className="bg-surface-container rounded-xl p-4 sm:p-5 border border-outline-variant/40 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-semibold text-on-surface">
                Recent Transactions
              </h2>
              <button
                type="button"
                onClick={() => onOpenTransaction()}
                className="text-xs font-semibold text-primary hover:text-primary-fixed transition-colors"
              >
                + Record New
              </button>
            </div>

            {transactions.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-3 text-center">
                No transactions recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-outline-variant/25">
                {transactions.slice(0, 8).map((tx) => (
                  <div
                    key={tx.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          tx.type === 'beli'
                            ? 'bg-primary-container/15 text-primary'
                            : 'bg-error-container/50 text-tertiary'
                        }`}
                      >
                        {tx.type === 'beli' ? (
                          <ArrowDownRight className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-on-surface truncate">
                            {tx.type === 'beli' ? 'Buy' : 'Sell'} {tx.name}
                          </span>
                          <span className="text-[11px] text-on-surface-variant tabular-nums">
                            {tx.code}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant tabular-nums">
                          {tx.units.toLocaleString('en-MY')} units @ RM{' '}
                          {tx.price.toFixed(2)} • {formatDateMY(tx.timestamp)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-semibold text-on-surface tabular-nums">
                          {formatRM(tx.total)}
                        </p>
                        {tx.type === 'beli' && (
                          <p className="text-[11px] text-on-surface-variant tabular-nums">
                            CL: RM {tx.cutLossLimitPrice.toFixed(2)}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${tx.name} transaction`}
                        onClick={() => onDeleteTransaction(tx.id)}
                        className="p-1.5 rounded-lg text-on-surface-variant/60 hover:text-tertiary hover:bg-surface-container-high transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Mobile Floating Primary CTA Button */}
      <button
        type="button"
        onClick={() => onOpenTransaction()}
        className="md:hidden fixed bottom-20 right-4 z-30 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-primary-container text-on-primary-container text-sm font-semibold shadow-lg active:scale-95 transition-all duration-150"
      >
        <Plus className="w-5 h-5" />
        <span>Record Trade</span>
      </button>
    </div>
  );
}
