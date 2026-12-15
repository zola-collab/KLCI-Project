import { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  TrendingUp,
  TrendingDown,
  Target,
  Shield,
  CheckCircle2,
  X,
  Newspaper,
  LineChart,
} from 'lucide-react';
import type {
  AssetCategory,
  CounterAnnouncement,
  DcaItem,
  Holding,
  KlciIndexInfo,
  ResearchCall,
  ResearchTarget,
  WatchlistGroup,
  WatchlistItem,
} from '../types';
import { formatRM, formatPctSigned } from '../utils/format';
import { CounterNewsColumn } from './CounterNewsColumn';

interface WatchlistViewProps {
  watchlist: WatchlistItem[];
  holdings: Holding[];
  dcaItems: DcaItem[];
  announcements: CounterAnnouncement[];
  researchTargets: Record<string, ResearchTarget>;
  klciIndex: KlciIndexInfo;
  onUpdateKlciIndex: (nextLevel: number) => void;
  onAddWatchlistItem: (item: Omit<WatchlistItem, 'id'>) => void;
  onUpdateWatchlistItem: (
    id: string,
    partial: Partial<Pick<WatchlistItem, 'currentPrice' | 'targetEntryPrice'>>,
  ) => void;
  onRemoveWatchlistItem: (id: string) => void;
  onBuyFromWatchlist: (item: WatchlistItem) => void;
  onBuyByCode: (code: string) => void;
  onAddAnnouncement: (item: Omit<CounterAnnouncement, 'id' | 'timestamp'>) => void;
  onUpdateResearchTarget: (target: ResearchTarget) => void;
}

type FilterMode = 'all' | 'me' | 'klci' | 'entry';

export function WatchlistView({
  watchlist,
  holdings,
  dcaItems,
  announcements,
  researchTargets,
  klciIndex,
  onUpdateKlciIndex,
  onAddWatchlistItem,
  onUpdateWatchlistItem,
  onRemoveWatchlistItem,
  onBuyFromWatchlist,
  onBuyByCode,
  onAddAnnouncement,
  onUpdateResearchTarget,
}: WatchlistViewProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedNewsCode, setSelectedNewsCode] = useState<string | null>(null);

  // KLCI inline edit
  const [editingKlci, setEditingKlci] = useState(false);
  const [draftKlci, setDraftKlci] = useState(klciIndex.level.toFixed(2));

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftPrice, setDraftPrice] = useState('');
  const [draftEntry, setDraftEntry] = useState('');
  const [draftHouse, setDraftHouse] = useState('');
  const [draftBrokerTp, setDraftBrokerTp] = useState('');
  const [draftCall, setDraftCall] = useState<ResearchCall>('Buy');

  // Add Counter form state
  const [newCode, setNewCode] = useState('');
  const [newTicker, setNewTicker] = useState('');
  const [newName, setNewName] = useState('');
  const [newBoard, setNewBoard] = useState<'Main Market' | 'ACE Market'>('Main Market');
  const [newGroup, setNewGroup] = useState<WatchlistGroup>('me');
  const [newFocus, setNewFocus] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newCutLoss, setNewCutLoss] = useState('-10');
  const [newResearchHouse, setNewResearchHouse] = useState('');
  const [newBrokerTp, setNewBrokerTp] = useState('');
  const [formError, setFormError] = useState('');

  const heldCodes = useMemo(
    () => new Set(holdings.map((h) => h.code)),
    [holdings],
  );

  const isInEntryZone = (item: WatchlistItem) =>
    item.currentPrice <= item.targetEntryPrice * 1.03;

  const entryZoneCount = watchlist.filter(isInEntryZone).length;
  const heldCount = watchlist.filter((w) => heldCodes.has(w.code)).length;

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return watchlist.filter((item) => {
      if (filter === 'me' && item.group !== 'me') return false;
      if (filter === 'klci' && item.group !== 'klci') return false;
      if (filter === 'entry' && !isInEntryZone(item)) return false;

      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.ticker.toLowerCase().includes(q) ||
        item.focus.toLowerCase().includes(q)
      );
    });
  }, [watchlist, filter, query]);

  const startEdit = (item: WatchlistItem) => {
    const rt = researchTargets[item.code];
    setEditingId(item.id);
    setDraftPrice(item.currentPrice.toFixed(2));
    setDraftEntry(item.targetEntryPrice.toFixed(2));
    setDraftHouse(rt?.researchHouse ?? '');
    setDraftBrokerTp(rt?.targetPrice !== null && rt?.targetPrice !== undefined ? rt.targetPrice.toFixed(2) : '');
    setDraftCall(rt?.call ?? 'Buy');
  };

  const commitEdit = (item: WatchlistItem) => {
    const price = parseFloat(draftPrice);
    const target = parseFloat(draftEntry);
    const partial: Partial<Pick<WatchlistItem, 'currentPrice' | 'targetEntryPrice'>> = {};
    if (!Number.isNaN(price) && price > 0) partial.currentPrice = price;
    if (!Number.isNaN(target) && target > 0) partial.targetEntryPrice = target;
    if (Object.keys(partial).length > 0) {
      onUpdateWatchlistItem(item.id, partial);
    }

    const parsedTp = parseFloat(draftBrokerTp);
    const existingRt = researchTargets[item.code];
    if (draftHouse.trim() || (!Number.isNaN(parsedTp) && parsedTp > 0)) {
      onUpdateResearchTarget({
        code: item.code,
        researchHouse: draftHouse.trim() || existingRt?.researchHouse || 'Research Consensus',
        targetPrice: !Number.isNaN(parsedTp) && parsedTp > 0 ? Number(parsedTp.toFixed(2)) : null,
        call: draftCall,
        note: existingRt?.note,
      });
    }

    setEditingId(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim();
    const name = newName.trim();
    const ticker = (newTicker.trim() || name.split(' ')[0] || code).toUpperCase();
    const currentPrice = parseFloat(newPrice);
    const targetEntryPrice = parseFloat(newTarget) || currentPrice * 0.95;
    const cutLossPct = parseInt(newCutLoss, 10) || -10;

    if (!code || !name || Number.isNaN(currentPrice) || currentPrice <= 0) {
      setFormError('Please provide a valid stock code, company name, and price.');
      return;
    }

    if (watchlist.some((w) => w.code === code)) {
      setFormError(`Counter ${code} is already on your watchlist.`);
      return;
    }

    const category: AssetCategory = 'Teras DC & Utiliti';
    onAddWatchlistItem({
      code,
      ticker,
      name,
      board: newBoard,
      group: newGroup,
      focus: newFocus.trim() || 'M&E & Engineering Services',
      category,
      currentPrice,
      dayChangePct: 0,
      targetEntryPrice: Number(targetEntryPrice.toFixed(2)),
      cutLossPct: cutLossPct < 0 ? cutLossPct : -Math.abs(cutLossPct),
    });

    const parsedBrokerTp = parseFloat(newBrokerTp);
    if (newResearchHouse.trim() || (!Number.isNaN(parsedBrokerTp) && parsedBrokerTp > 0)) {
      onUpdateResearchTarget({
        code,
        researchHouse: newResearchHouse.trim() || 'Research Consensus',
        targetPrice: !Number.isNaN(parsedBrokerTp) && parsedBrokerTp > 0 ? Number(parsedBrokerTp.toFixed(2)) : null,
        call: !Number.isNaN(parsedBrokerTp) && parsedBrokerTp > 0 ? 'Buy' : 'Unrated',
      });
    }

    setNewCode('');
    setNewTicker('');
    setNewName('');
    setNewFocus('');
    setNewPrice('');
    setNewTarget('');
    setNewCutLoss('-10');
    setNewResearchHouse('');
    setNewBrokerTp('');
    setFormError('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-semibold text-primary uppercase tracking-wider">
            Bursa Malaysia · FBM KLCI &amp; Engineering
          </span>
          <h1 className="font-display text-[24px] leading-[32px] font-bold tracking-[-0.015em] text-on-surface mt-0.5">
            M&amp;E &amp; KLCI Watchlist
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Reference prices as of 14 Dec 2026 close (tap pencil on any card or index to update intraday)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-sm font-semibold hover:bg-primary active:scale-95 transition-all whitespace-nowrap shrink-0"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showAddForm ? 'Close Form' : 'Add Counter'}</span>
        </button>
      </div>

      {/* FBM KLCI Benchmark Index Card */}
      {(() => {
        const diffPts = klciIndex.level - klciIndex.prevClose;
        const diffPct =
          klciIndex.prevClose > 0 ? (diffPts / klciIndex.prevClose) * 100 : 0;
        const isUp = diffPts >= 0;
        const meList = watchlist.filter((w) => w.group === 'me');
        const meAvgPct =
          meList.length > 0
            ? meList.reduce((acc, w) => acc + w.dayChangePct, 0) / meList.length
            : 0;

        return (
          <section className="bg-surface-container rounded-xl p-4 sm:p-5 border border-outline-variant/40 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 space-y-1">
              <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                <span className="font-semibold text-on-surface">
                  {klciIndex.name}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{klciIndex.symbol}</span>
                <span aria-hidden="true">·</span>
                <span>{klciIndex.asOfLabel}</span>
              </div>

              {editingKlci ? (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={draftKlci}
                    onChange={(e) => setDraftKlci(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const parsed = parseFloat(draftKlci);
                        if (!Number.isNaN(parsed) && parsed > 0) {
                          onUpdateKlciIndex(parsed);
                        }
                        setEditingKlci(false);
                      }
                      if (e.key === 'Escape') setEditingKlci(false);
                    }}
                    className="w-32 bg-surface-container-lowest border border-primary/60 rounded-lg px-2.5 py-1.5 text-base font-bold text-on-surface tabular-nums focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const parsed = parseFloat(draftKlci);
                      if (!Number.isNaN(parsed) && parsed > 0) {
                        onUpdateKlciIndex(parsed);
                      }
                      setEditingKlci(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-container text-xs font-semibold"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingKlci(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-surface-container-high text-xs text-on-surface-variant"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="font-display text-[28px] leading-[34px] font-bold text-on-surface tabular-nums">
                    {klciIndex.level.toLocaleString('en-MY', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                  <button
                    type="button"
                    aria-label="Update FBM KLCI index"
                    onClick={() => {
                      setDraftKlci(klciIndex.level.toFixed(2));
                      setEditingKlci(true);
                    }}
                    className="text-on-surface-variant hover:text-primary p-1 rounded transition-colors"
                    title="Update intraday FBM KLCI level"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                      isUp
                        ? 'bg-primary-container/15 text-primary'
                        : 'bg-error-container/50 text-tertiary'
                    }`}
                  >
                    {isUp ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    {isUp ? '+' : ''}
                    {diffPts.toFixed(2)} ({formatPctSigned(diffPct, 2)})
                  </span>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 gap-3 border-t lg:border-t-0 lg:border-l border-outline-variant/30 pt-3 lg:pt-0 lg:pl-4">
              <div>
                <span className="text-[11px] text-on-surface-variant block">
                  Previous Close
                </span>
                <span className="text-sm font-semibold text-on-surface tabular-nums">
                  {klciIndex.prevClose.toLocaleString('en-MY', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  pts
                </span>
              </div>
              <div>
                <span className="text-[11px] text-on-surface-variant block">
                  M&amp;E Sector Avg
                </span>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    meAvgPct >= 0 ? 'text-primary' : 'text-tertiary'
                  }`}
                >
                  {formatPctSigned(meAvgPct, 2)}
                </span>
              </div>
            </div>

            <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-3 border-t lg:border-t-0 lg:border-l border-outline-variant/30 pt-3 lg:pt-0 lg:pl-4">
              <div className="text-left lg:text-right">
                <span className="text-[11px] text-on-surface-variant block">
                  KLCI Trend
                </span>
                <span className="text-xs font-medium text-on-surface-variant tabular-nums">
                  10-day drift
                </span>
              </div>
              <svg
                className="w-24 h-10 shrink-0"
                viewBox="0 0 100 40"
                role="img"
                aria-label="FBM KLCI recent trend"
              >
                <polyline
                  fill="none"
                  stroke={isUp ? '#10b981' : '#ff7a73'}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={
                    isUp
                      ? '4,30 18,27 32,29 48,22 64,24 80,15 96,10'
                      : '4,10 18,13 32,12 48,18 64,22 80,27 96,31'
                  }
                />
              </svg>
            </div>
          </section>
        );
      })()}

      {/* Add Counter Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="bg-surface-container rounded-xl p-4 sm:p-5 border border-primary/35 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[17px] font-semibold text-on-surface">
              Add Bursa / M&amp;E Counter
            </h2>
            <span className="text-xs text-on-surface-variant">
              Saved automatically
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-code">
                Stock Code
              </label>
              <input
                id="wl-code"
                type="text"
                placeholder="e.g. 0353"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 tabular-nums focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-ticker">
                Short Ticker
              </label>
              <input
                id="wl-ticker"
                type="text"
                placeholder="e.g. WESTRIVER"
                value={newTicker}
                onChange={(e) => setNewTicker(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-name">
                Company Name
              </label>
              <input
                id="wl-name"
                type="text"
                placeholder="e.g. West River Bhd"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-board">
                Market Board
              </label>
              <select
                id="wl-board"
                value={newBoard}
                onChange={(e) =>
                  setNewBoard(e.target.value as 'Main Market' | 'ACE Market')
                }
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 focus:outline-none focus:border-primary-container"
              >
                <option value="Main Market">Main Market</option>
                <option value="ACE Market">ACE Market</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-group">
                Segment
              </label>
              <select
                id="wl-group"
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value as WatchlistGroup)}
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 focus:outline-none focus:border-primary-container"
              >
                <option value="me">M&amp;E Specialist</option>
                <option value="klci">KLCI / Main Infra</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-price">
                Current Price (RM)
              </label>
              <input
                id="wl-price"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.45"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 tabular-nums focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-target">
                Target Entry (RM)
              </label>
              <input
                id="wl-target"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.42"
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 tabular-nums focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-focus">
                Engineering Focus
              </label>
              <input
                id="wl-focus"
                type="text"
                placeholder="e.g. M&E Electrical, Switchgear & ACMV"
                value={newFocus}
                onChange={(e) => setNewFocus(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-house">
                Research House (Optional)
              </label>
              <input
                id="wl-house"
                type="text"
                placeholder="e.g. RHB Research"
                value={newResearchHouse}
                onChange={(e) => setNewResearchHouse(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-tp">
                Broker TP (RM)
              </label>
              <input
                id="wl-tp"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g. 0.65"
                value={newBrokerTp}
                onChange={(e) => setNewBrokerTp(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 tabular-nums focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-on-surface-variant" htmlFor="wl-cl">
                Cut-Loss (%)
              </label>
              <input
                id="wl-cl"
                type="number"
                max="-1"
                min="-50"
                value={newCutLoss}
                onChange={(e) => setNewCutLoss(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/60 px-3 py-2.5 tabular-nums focus:outline-none focus:border-primary-container"
              />
            </div>
          </div>

          {formError && <p className="text-xs text-tertiary">{formError}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl bg-surface-container-high text-xs font-medium text-on-surface-variant hover:text-on-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-semibold hover:bg-primary transition-colors"
            >
              Save to Watchlist
            </button>
          </div>
        </form>
      )}

      {/* Summary Strip + Filters & Search */}
      <div className="bg-surface-container rounded-xl p-4 border border-outline-variant/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-on-surface-variant">
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span>
              <strong className="text-on-surface font-semibold">{watchlist.length}</strong>{' '}
              Counters Tracked
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-primary font-semibold">{entryZoneCount}</strong>{' '}
              In Entry Zone
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-secondary font-semibold">{heldCount}</strong>{' '}
              In Portfolio
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-on-surface-variant/80">
              Click pencil to adjust price or target entry
            </span>
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById('news-announcements-column')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="lg:hidden inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline shrink-0"
            >
              <Newspaper className="w-3.5 h-3.5" />
              <span>News &amp; Filings ↓</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-outline-variant/30">
          {/* Segmented Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {(
              [
                { id: 'all', label: 'All Counters' },
                { id: 'me', label: 'M&E Specialists' },
                { id: 'klci', label: 'KLCI / Main Infra' },
                { id: 'entry', label: 'Near Entry' },
              ] as { id: FilterMode; label: string }[]
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`shrink-0 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-primary-container/15 text-primary border border-primary/30'
                      : 'bg-surface-container-low text-on-surface-variant border border-outline-variant/30 hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search code, ticker, or name..."
              className="w-full bg-surface-container-lowest text-on-surface text-sm rounded-xl border border-outline-variant/50 pl-9 pr-3 py-2 focus:outline-none focus:border-primary-container"
            />
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace: Watchlist Counters (Left) + News & Announcements (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 xl:col-span-8">
          {filteredItems.length === 0 ? (
            <div className="bg-surface-container rounded-xl p-8 border border-outline-variant/40 text-center space-y-2">
              <p className="text-sm text-on-surface-variant">
                No matching M&amp;E or KLCI counters found.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setQuery('');
                }}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredItems.map((item) => {
                const entryZone = isInEntryZone(item);
                const isHeld = heldCodes.has(item.code);
                const isNewsSelected = selectedNewsCode === item.code;
                const distFromTargetPct =
                  item.targetEntryPrice > 0
                    ? ((item.currentPrice - item.targetEntryPrice) / item.targetEntryPrice) * 100
                    : 0;
                const cutLossPrice = item.targetEntryPrice * (1 + item.cutLossPct / 100);

                return (
                  <article
                    key={item.id}
                    className={`bg-surface-container rounded-xl p-4 border transition-colors flex flex-col justify-between space-y-4 ${
                      isNewsSelected
                        ? 'border-primary ring-1 ring-primary/30'
                        : entryZone
                          ? 'border-primary/40'
                          : 'border-outline-variant/40'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Top Row: Name + Code + Signal */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="font-display text-[17px] font-semibold text-on-surface truncate">
                              {item.name}
                            </h2>
                            <span className="px-2 py-0.5 rounded bg-surface-container-high text-[11px] font-medium text-on-surface-variant tabular-nums shrink-0">
                              {item.code}
                            </span>
                          </div>
                          <p className="text-xs text-on-surface-variant mt-1 leading-snug">
                            {item.ticker} · {item.board} · {item.focus}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                              entryZone
                                ? 'bg-primary-container/15 text-primary'
                                : 'bg-surface-container-high text-secondary'
                            }`}
                          >
                            {entryZone ? 'ENTRY ZONE' : 'WATCHING'}
                          </span>
                          {isHeld && (
                            <div className="flex items-center justify-end gap-1 text-[11px] text-primary mt-1">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>In Portfolio</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Price & Target Metrics */}
                      {editingId === item.id ? (
                        <div className="bg-surface-container-low rounded-xl p-3 border border-primary/30 space-y-2.5">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] text-on-surface-variant mb-1">
                                Current (RM)
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                value={draftPrice}
                                onChange={(e) => setDraftPrice(e.target.value)}
                                className="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-2.5 py-1.5 text-xs text-on-surface tabular-nums focus:outline-none focus:border-primary"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-on-surface-variant mb-1">
                                Target Entry (RM)
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                value={draftEntry}
                                onChange={(e) => setDraftEntry(e.target.value)}
                                className="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-2.5 py-1.5 text-xs text-on-surface tabular-nums focus:outline-none focus:border-primary"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-on-surface-variant mb-1">
                                Research House
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. RHB Research"
                                value={draftHouse}
                                onChange={(e) => setDraftHouse(e.target.value)}
                                className="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-2.5 py-1.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-on-surface-variant mb-1">
                                Broker TP (RM)
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                placeholder="Unrated"
                                value={draftBrokerTp}
                                onChange={(e) => setDraftBrokerTp(e.target.value)}
                                className="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-2.5 py-1.5 text-xs text-on-surface tabular-nums focus:outline-none focus:border-primary"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] text-on-surface-variant mb-1">
                              Analyst Call
                            </label>
                            <select
                              value={draftCall}
                              onChange={(e) => setDraftCall(e.target.value as ResearchCall)}
                              className="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-2.5 py-1.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                            >
                              <option value="Buy">Buy</option>
                              <option value="Outperform">Outperform</option>
                              <option value="Add">Add</option>
                              <option value="Market Perform">Market Perform</option>
                              <option value="Hold">Hold</option>
                              <option value="Under Review">Under Review</option>
                              <option value="Unrated">Unrated</option>
                            </select>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-2.5 py-1 rounded-lg bg-surface-container-high text-xs text-on-surface-variant"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => commitEdit(item)}
                              className="px-2.5 py-1 rounded-lg bg-primary-container text-on-primary-container text-xs font-semibold"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="bg-surface-container-low rounded-xl p-3 border border-outline-variant/25 grid grid-cols-3 gap-2">
                            <div>
                              <span className="text-[11px] text-on-surface-variant block">
                                Current
                              </span>
                              <div className="flex items-center gap-1 mt-0.5">
                                <span className="text-sm font-bold text-on-surface tabular-nums">
                                  {formatRM(item.currentPrice)}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Edit price for ${item.name}`}
                                  onClick={() => startEdit(item)}
                                  className="text-on-surface-variant hover:text-primary p-0.5 rounded"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              </div>
                              <span
                                className={`inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums mt-0.5 ${
                                  item.dayChangePct >= 0
                                    ? 'text-primary'
                                    : 'text-tertiary-container'
                                }`}
                              >
                                {item.dayChangePct >= 0 ? (
                                  <TrendingUp className="w-3 h-3" />
                                ) : (
                                  <TrendingDown className="w-3 h-3" />
                                )}
                                {formatPctSigned(item.dayChangePct)}
                              </span>
                            </div>

                            <div>
                              <span className="text-[11px] text-on-surface-variant flex items-center gap-1">
                                <Target className="w-3 h-3 text-secondary" />
                                Entry
                              </span>
                              <span className="text-sm font-semibold text-on-surface tabular-nums block mt-0.5">
                                {formatRM(item.targetEntryPrice)}
                              </span>
                              <span className="text-[11px] text-on-surface-variant tabular-nums">
                                {distFromTargetPct >= 0 ? '+' : ''}
                                {distFromTargetPct.toFixed(1)}% vs target
                              </span>
                            </div>

                            <div className="text-right">
                              <span className="text-[11px] text-on-surface-variant inline-flex items-center gap-1 justify-end">
                                <Shield className="w-3 h-3 text-tertiary" />
                                Cut-Loss
                              </span>
                              <span className="text-sm font-semibold text-tertiary tabular-nums block mt-0.5">
                                {formatRM(cutLossPrice)}
                              </span>
                              <span className="text-[11px] text-on-surface-variant tabular-nums">
                                {item.cutLossPct}% guard
                              </span>
                            </div>
                          </div>

                          {/* Research House Target Price Strip */}
                          {(() => {
                            const rt = researchTargets[item.code];
                            const upsidePct =
                              rt?.targetPrice !== null &&
                              rt?.targetPrice !== undefined &&
                              item.currentPrice > 0
                                ? ((rt.targetPrice - item.currentPrice) / item.currentPrice) * 100
                                : null;
                            return (
                              <div className="bg-surface-container-low/75 rounded-lg px-3 py-2 border border-outline-variant/25 space-y-0.5">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <LineChart className="w-3.5 h-3.5 text-secondary shrink-0" />
                                    <span className="text-on-surface-variant truncate">
                                      {rt ? rt.researchHouse : 'Research TP'}
                                    </span>
                                    {rt && (
                                      <span
                                        className={`px-1.5 py-0.2 rounded text-[10px] font-semibold shrink-0 ${
                                          rt.call === 'Under Review'
                                            ? 'bg-error-container/50 text-tertiary'
                                            : rt.call === 'Unrated'
                                              ? 'bg-surface-container-high text-on-surface-variant'
                                              : 'bg-primary-container/15 text-primary'
                                        }`}
                                      >
                                        {rt.call}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-right shrink-0 tabular-nums">
                                    {rt && rt.targetPrice !== null ? (
                                      <span className="font-bold text-on-surface">
                                        TP {formatRM(rt.targetPrice)}
                                        {upsidePct !== null && (
                                          <span
                                            className={`ml-1 text-[11px] font-semibold ${
                                              upsidePct >= 0
                                                ? 'text-primary'
                                                : 'text-tertiary-container'
                                            }`}
                                          >
                                            ({formatPctSigned(upsidePct, 1)})
                                          </span>
                                        )}
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => startEdit(item)}
                                        className="text-[11px] text-primary hover:underline font-medium"
                                      >
                                        {rt ? 'Unrated · Add TP' : '+ Set Broker TP'}
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {rt?.note && (
                                  <p className="text-[10px] text-on-surface-variant/80 truncate">
                                    {rt.note}
                                  </p>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-2 border-t border-outline-variant/25 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          aria-label={`Remove ${item.name} from watchlist`}
                          onClick={() => onRemoveWatchlistItem(item.id)}
                          className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-tertiary transition-colors py-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const next = isNewsSelected ? null : item.code;
                            setSelectedNewsCode(next);
                            if (next && window.innerWidth < 1024) {
                              document
                                .getElementById('news-announcements-column')
                                ?.scrollIntoView({ behavior: 'smooth' });
                            }
                          }}
                          className={`inline-flex items-center gap-1 text-xs font-medium py-1 transition-colors ${
                            isNewsSelected
                              ? 'text-primary font-semibold'
                              : 'text-on-surface-variant hover:text-primary'
                          }`}
                        >
                          <Newspaper className="w-3.5 h-3.5" />
                          <span>{isNewsSelected ? 'All News' : 'News'}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onBuyFromWatchlist(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-container/15 text-primary hover:bg-primary-container hover:text-on-primary-container text-xs font-semibold transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Buy Counter</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </div>

        {/* Dedicated News & Announcements Column for ALL listed counters */}
        <div className="lg:col-span-5 xl:col-span-4">
          <CounterNewsColumn
            announcements={announcements}
            watchlist={watchlist}
            holdings={holdings}
            dcaItems={dcaItems}
            researchTargets={researchTargets}
            selectedCode={selectedNewsCode}
            onSelectCode={setSelectedNewsCode}
            onAddAnnouncement={onAddAnnouncement}
            onBuyCode={onBuyByCode}
          />
        </div>
      </div>
    </div>
  );
}
