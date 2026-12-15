import { useMemo, useState } from 'react';
import {
  Newspaper,
  Search,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  TrendingUp,
  FileText,
} from 'lucide-react';
import type {
  AnnouncementCategory,
  CounterAnnouncement,
  DcaItem,
  Holding,
  ResearchTarget,
  WatchlistItem,
} from '../types';
import { STOCK_CATALOG } from '../data/seedData';
import { formatRM, formatPctSigned } from '../utils/format';

interface CounterNewsColumnProps {
  announcements: CounterAnnouncement[];
  watchlist: WatchlistItem[];
  holdings: Holding[];
  dcaItems: DcaItem[];
  researchTargets: Record<string, ResearchTarget>;
  selectedCode: string | null;
  onSelectCode: (code: string | null) => void;
  onAddAnnouncement: (item: Omit<CounterAnnouncement, 'id' | 'timestamp'>) => void;
  onBuyCode?: (code: string) => void;
}

interface ListedCounterEntry {
  code: string;
  ticker: string;
  name: string;
  referencePrice?: number;
  inPortfolio: boolean;
  inWatchlist: boolean;
  inDca: boolean;
  items: CounterAnnouncement[];
}

const CATEGORIES: ('All' | AnnouncementCategory)[] = [
  'All',
  'Contract Win',
  'Earnings',
  'Dividend',
  'Corporate',
  'Regulatory',
];

function getImpactBadge(impact: CounterAnnouncement['impact']) {
  if (impact === 'alert') {
    return {
      label: 'Alert',
      cls: 'bg-error-container/50 text-tertiary',
      Icon: AlertTriangle,
    };
  }
  if (impact === 'positive') {
    return {
      label: 'Positive',
      cls: 'bg-primary-container/15 text-primary',
      Icon: TrendingUp,
    };
  }
  return {
    label: 'Filing',
    cls: 'bg-surface-container-high text-on-surface-variant',
    Icon: FileText,
  };
}

export function CounterNewsColumn({
  announcements,
  watchlist,
  holdings,
  dcaItems,
  researchTargets,
  selectedCode,
  onSelectCode,
  onAddAnnouncement,
  onBuyCode,
}: CounterNewsColumnProps) {
  const [viewMode, setViewMode] = useState<'directory' | 'feed'>('directory');
  const [categoryFilter, setCategoryFilter] = useState<'All' | AnnouncementCategory>('All');
  const [newsQuery, setNewsQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddFiling, setShowAddFiling] = useState(false);

  // Add filing form state
  const [draftCode, setDraftCode] = useState('');
  const [draftCategory, setDraftCategory] = useState<AnnouncementCategory>('Contract Win');
  const [draftImpact, setDraftImpact] = useState<CounterAnnouncement['impact']>('positive');
  const [draftHeadline, setDraftHeadline] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftSource, setDraftSource] = useState('Bursa Malaysia');
  const [formError, setFormError] = useState('');

  // Build unified directory of EVERY counter listed anywhere in the website
  const listedCounters = useMemo<ListedCounterEntry[]>(() => {
    const heldSet = new Set(holdings.map((h) => h.code));
    const watchSet = new Set(watchlist.map((w) => w.code));
    const dcaSet = new Set(dcaItems.filter((d) => d.code).map((d) => d.code));

    const map = new Map<
      string,
      { code: string; ticker: string; name: string; referencePrice?: number }
    >();

    // Seed from catalog first
    STOCK_CATALOG.forEach((c) => {
      map.set(c.code, {
        code: c.code,
        ticker: c.name.split(' ')[0].toUpperCase(),
        name: c.name,
        referencePrice: c.defaultPrice,
      });
    });

    // Enrich / add from watchlist (has accurate Bursa short tickers & latest watchlist price)
    watchlist.forEach((w) => {
      map.set(w.code, {
        code: w.code,
        ticker: w.ticker,
        name: w.name,
        referencePrice: w.currentPrice,
      });
    });

    // Ensure holdings & DCA codes are present
    holdings.forEach((h) => {
      const prev = map.get(h.code);
      map.set(h.code, {
        code: h.code,
        ticker: prev?.ticker ?? h.name.split(' ')[0].toUpperCase(),
        name: prev?.name ?? h.name,
        referencePrice: prev?.referencePrice ?? h.currentPrice,
      });
    });

    dcaItems.forEach((d) => {
      if (d.code && !map.has(d.code)) {
        map.set(d.code, {
          code: d.code,
          ticker: d.name.split(' ')[0].toUpperCase(),
          name: d.name,
        });
      }
    });

    // Ensure any custom announcement code is also included
    announcements.forEach((a) => {
      if (!map.has(a.code)) {
        map.set(a.code, {
          code: a.code,
          ticker: a.ticker,
          name: a.name,
        });
      }
    });

    const entries: ListedCounterEntry[] = Array.from(map.values()).map((base) => {
      const items = announcements
        .filter((a) => a.code === base.code)
        .sort((a, b) => b.timestamp - a.timestamp);
      const preferredTicker = items[0]?.ticker || base.ticker;
      return {
        code: base.code,
        ticker: preferredTicker,
        name: base.name,
        referencePrice: base.referencePrice,
        inPortfolio: heldSet.has(base.code),
        inWatchlist: watchSet.has(base.code),
        inDca: dcaSet.has(base.code),
        items,
      };
    });

    // Sort: counters with latest news first (by newest timestamp), then alphabetical
    return entries.sort((a, b) => {
      const ta = a.items[0]?.timestamp ?? 0;
      const tb = b.items[0]?.timestamp ?? 0;
      if (tb !== ta) return tb - ta;
      return a.name.localeCompare(b.name);
    });
  }, [announcements, watchlist, holdings, dcaItems]);

  const filteredDirectory = useMemo(() => {
    const q = newsQuery.trim().toLowerCase();
    return listedCounters.filter((entry) => {
      if (selectedCode && entry.code !== selectedCode) return false;

      if (categoryFilter !== 'All') {
        const hasCat = entry.items.some((i) => i.category === categoryFilter);
        if (!hasCat) return false;
      }

      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.code.toLowerCase().includes(q) ||
        entry.ticker.toLowerCase().includes(q) ||
        entry.items.some(
          (i) =>
            i.headline.toLowerCase().includes(q) ||
            i.summary.toLowerCase().includes(q),
        )
      );
    });
  }, [listedCounters, selectedCode, categoryFilter, newsQuery]);

  const filteredFeed = useMemo(() => {
    const q = newsQuery.trim().toLowerCase();
    return announcements
      .filter((item) => {
        if (selectedCode && item.code !== selectedCode) return false;
        if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.ticker.toLowerCase().includes(q) ||
          item.headline.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [announcements, selectedCode, categoryFilter, newsQuery]);

  const selectedCounterMeta = useMemo(
    () => listedCounters.find((c) => c.code === selectedCode) ?? null,
    [listedCounters, selectedCode],
  );

  const handleOpenAddForm = () => {
    if (!draftCode && listedCounters.length > 0) {
      setDraftCode(selectedCode || listedCounters[0].code);
    }
    setShowAddFiling((prev) => !prev);
  };

  const handleSubmitFiling = (e: React.FormEvent) => {
    e.preventDefault();
    const target = listedCounters.find((c) => c.code === draftCode);
    const headline = draftHeadline.trim();
    const summary = draftSummary.trim();

    if (!target || !headline) {
      setFormError('Select a counter and enter an announcement headline.');
      return;
    }

    const now = new Date();
    const dateLabel = now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    onAddAnnouncement({
      code: target.code,
      ticker: target.ticker,
      name: target.name,
      category: draftCategory,
      dateLabel,
      headline,
      summary: summary || 'Logged manually via BursaTrack News & Filings panel.',
      source: draftSource.trim() || 'Bursa Malaysia',
      impact: draftImpact,
    });

    setDraftHeadline('');
    setDraftSummary('');
    setFormError('');
    setShowAddFiling(false);
  };

  return (
    <aside
      id="news-announcements-column"
      aria-label="Counter News and Bursa Announcements"
      className="bg-surface-container rounded-xl border border-outline-variant/40 flex flex-col overflow-hidden lg:sticky lg:top-20"
    >
      {/* Column Header */}
      <div className="p-4 border-b border-outline-variant/30 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary uppercase tracking-wider">
              <Newspaper className="w-3.5 h-3.5" />
              <span>Bursa Filings &amp; Corporate News</span>
            </div>
            <h2 className="font-display text-[18px] font-bold text-on-surface mt-0.5">
              News &amp; Announcements
            </h2>
            <p className="text-[11px] text-on-surface-variant tabular-nums">
              Covering all {listedCounters.length} counters listed across BursaTrack
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenAddForm}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary-container/15 text-primary hover:bg-primary-container hover:text-on-primary-container text-xs font-semibold transition-colors shrink-0"
          >
            {showAddFiling ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showAddFiling ? 'Close' : 'Add Note'}</span>
          </button>
        </div>

        {/* Selected Counter Filter Banner */}
        {selectedCounterMeta && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-primary-container/10 border border-primary/30 text-xs">
            <span className="text-on-surface truncate">
              Counter:{' '}
              <strong className="text-primary">
                {selectedCounterMeta.name} ({selectedCounterMeta.code})
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onSelectCode(null)}
              className="text-primary font-semibold hover:underline shrink-0"
            >
              Show All ({listedCounters.length})
            </button>
          </div>
        )}

        {/* Log New Filing Form */}
        {showAddFiling && (
          <form
            onSubmit={handleSubmitFiling}
            className="bg-surface-container-low rounded-xl p-3 border border-primary/30 space-y-2.5"
          >
            <div className="space-y-1">
              <label className="block text-[11px] text-on-surface-variant" htmlFor="news-code">
                Listed Counter
              </label>
              <select
                id="news-code"
                value={draftCode}
                onChange={(e) => setDraftCode(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-xs rounded-lg border border-outline-variant/60 px-2.5 py-2 focus:outline-none focus:border-primary"
              >
                {listedCounters.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-[11px] text-on-surface-variant" htmlFor="news-cat">
                  Category
                </label>
                <select
                  id="news-cat"
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value as AnnouncementCategory)}
                  className="w-full bg-surface-container-lowest text-on-surface text-xs rounded-lg border border-outline-variant/60 px-2 py-2 focus:outline-none focus:border-primary"
                >
                  <option value="Contract Win">Contract Win</option>
                  <option value="Earnings">Earnings</option>
                  <option value="Dividend">Dividend</option>
                  <option value="Corporate">Corporate</option>
                  <option value="Regulatory">Regulatory</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] text-on-surface-variant" htmlFor="news-impact">
                  Signal
                </label>
                <select
                  id="news-impact"
                  value={draftImpact}
                  onChange={(e) =>
                    setDraftImpact(e.target.value as CounterAnnouncement['impact'])
                  }
                  className="w-full bg-surface-container-lowest text-on-surface text-xs rounded-lg border border-outline-variant/60 px-2 py-2 focus:outline-none focus:border-primary"
                >
                  <option value="positive">Positive</option>
                  <option value="neutral">Neutral Filing</option>
                  <option value="alert">Risk Alert</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-on-surface-variant" htmlFor="news-headline">
                Headline
              </label>
              <input
                id="news-headline"
                type="text"
                placeholder="e.g. Wins RM85 mil TNB 132kV substation contract"
                value={draftHeadline}
                onChange={(e) => setDraftHeadline(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-xs rounded-lg border border-outline-variant/60 px-2.5 py-2 focus:outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-on-surface-variant" htmlFor="news-summary">
                Summary
              </label>
              <textarea
                id="news-summary"
                rows={2}
                placeholder="Key project value, ex-date, or earnings takeaway..."
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-xs rounded-lg border border-outline-variant/60 px-2.5 py-1.5 focus:outline-none focus:border-primary resize-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-on-surface-variant" htmlFor="news-source">
                Source
              </label>
              <input
                id="news-source"
                type="text"
                value={draftSource}
                onChange={(e) => setDraftSource(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface text-xs rounded-lg border border-outline-variant/60 px-2.5 py-1.5 focus:outline-none focus:border-primary"
              />
            </div>

            {formError && <p className="text-[11px] text-tertiary">{formError}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddFiling(false)}
                className="px-2.5 py-1 rounded-lg bg-surface-container-high text-xs text-on-surface-variant"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-primary-container text-on-primary-container text-xs font-semibold"
              >
                Save Announcement
              </button>
            </div>
          </form>
        )}

        {/* Mode Switcher: All Listed Counters vs Chronological Feed */}
        <div className="grid grid-cols-2 gap-1.5 bg-surface-container-low p-1 rounded-xl border border-outline-variant/30">
          <button
            type="button"
            onClick={() => setViewMode('directory')}
            className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors tabular-nums ${
              viewMode === 'directory'
                ? 'bg-primary-container/20 text-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            All Counters ({listedCounters.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('feed')}
            className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors tabular-nums ${
              viewMode === 'feed'
                ? 'bg-primary-container/20 text-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Timeline Feed ({announcements.length})
          </button>
        </div>

        {/* Search News */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={newsQuery}
            onChange={(e) => setNewsQuery(e.target.value)}
            placeholder="Filter counter, code, or news..."
            className="w-full bg-surface-container-lowest text-on-surface text-xs rounded-xl border border-outline-variant/50 pl-8 pr-3 py-2 focus:outline-none focus:border-primary-container"
          />
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-primary-container/15 text-primary border border-primary/30'
                    : 'bg-surface-container-low text-on-surface-variant border border-outline-variant/25 hover:text-on-surface'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable List */}
      <div className="divide-y divide-outline-variant/25 lg:max-h-[calc(100vh-21rem)] lg:overflow-y-auto">
        {viewMode === 'directory' ? (
          filteredDirectory.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-xs text-on-surface-variant">
                No matching counters or announcements found.
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectCode(null);
                  setCategoryFilter('All');
                  setNewsQuery('');
                }}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Reset news filters
              </button>
            </div>
          ) : (
            filteredDirectory.map((entry) => {
              const latest =
                categoryFilter === 'All'
                  ? entry.items[0]
                  : entry.items.find((i) => i.category === categoryFilter) || entry.items[0];
              const isExpanded = expandedId === entry.code;
              const badge = latest ? getImpactBadge(latest.impact) : null;
              const BadgeIcon = badge?.Icon;

              return (
                <article
                  key={entry.code}
                  className="p-3.5 hover:bg-surface-container-high/40 transition-colors space-y-2"
                >
                  {/* Counter Identity Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-[10px] font-semibold text-on-surface-variant tabular-nums">
                          {entry.code}
                        </span>
                        <h3 className="text-xs font-bold text-on-surface truncate">
                          {entry.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap text-[10px] text-on-surface-variant">
                        <span>{entry.ticker}</span>
                        {entry.inPortfolio && (
                          <span className="px-1.5 py-0.2 rounded bg-primary-container/15 text-primary font-medium">
                            Portfolio
                          </span>
                        )}
                        {entry.inWatchlist && (
                          <span className="px-1.5 py-0.2 rounded bg-surface-container-high text-secondary font-medium">
                            Watchlist
                          </span>
                        )}
                        {entry.inDca && (
                          <span className="px-1.5 py-0.2 rounded bg-surface-container-high text-on-surface-variant">
                            DCA
                          </span>
                        )}
                      </div>
                    </div>

                    {latest && badge && BadgeIcon && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${badge.cls}`}
                      >
                        <BadgeIcon className="w-3 h-3" />
                        <span>{latest.category}</span>
                      </span>
                    )}
                  </div>

                  {/* Research Target Price Strip */}
                  {(() => {
                    const rt = researchTargets[entry.code];
                    if (!rt) return null;
                    const upsidePct =
                      rt.targetPrice !== null &&
                      entry.referencePrice &&
                      entry.referencePrice > 0
                        ? ((rt.targetPrice - entry.referencePrice) /
                            entry.referencePrice) *
                          100
                        : null;
                    return (
                      <div className="flex items-center justify-between gap-2 bg-surface-container-low/80 rounded-lg px-2.5 py-1.5 border border-outline-variant/25 text-[11px]">
                        <div className="min-w-0 truncate">
                          <span className="text-on-surface-variant">
                            {rt.researchHouse}
                          </span>
                          <span className="text-on-surface-variant/60 mx-1">·</span>
                          <span
                            className={`font-semibold ${
                              rt.call === 'Under Review'
                                ? 'text-tertiary'
                                : rt.call === 'Unrated' || rt.call === 'Market Perform'
                                  ? 'text-secondary'
                                  : 'text-primary'
                            }`}
                          >
                            {rt.call}
                          </span>
                        </div>
                        <div className="shrink-0 tabular-nums text-right">
                          {rt.targetPrice !== null ? (
                            <span className="font-semibold text-on-surface">
                              TP {formatRM(rt.targetPrice)}
                              {upsidePct !== null && (
                                <span
                                  className={`ml-1 ${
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
                            <span className="text-on-surface-variant">No TP</span>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Latest Announcement */}
                  {latest ? (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId((prev) => (prev === entry.code ? null : entry.code))
                        }
                        className="w-full text-left group"
                      >
                        <p className="text-xs font-medium text-on-surface group-hover:text-primary transition-colors leading-snug">
                          {latest.headline}
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-on-surface-variant mt-1">
                          <span className="tabular-nums">
                            {latest.dateLabel} · {latest.source}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-primary font-medium">
                            {isExpanded ? 'Less' : 'Details'}
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </span>
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="bg-surface-container-low rounded-lg p-2.5 border border-outline-variant/25 space-y-2">
                          <p className="text-[11px] text-on-surface-variant leading-relaxed">
                            {latest.summary}
                          </p>
                          {entry.items.length > 1 && (
                            <div className="pt-1.5 border-t border-outline-variant/25 space-y-1.5">
                              <span className="text-[10px] font-semibold text-on-surface-variant uppercase">
                                Earlier Notes ({entry.items.length - 1})
                              </span>
                              {entry.items.slice(1).map((older) => (
                                <div key={older.id} className="text-[11px] space-y-0.5">
                                  <p className="font-medium text-on-surface">
                                    {older.headline}
                                  </p>
                                  <p className="text-[10px] text-on-surface-variant">
                                    {older.dateLabel} · {older.summary}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="flex items-center justify-between pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setDraftCode(entry.code);
                                setShowAddFiling(true);
                              }}
                              className="text-[11px] text-on-surface-variant hover:text-primary font-medium"
                            >
                              + Add Note
                            </button>
                            {onBuyCode && (
                              <button
                                type="button"
                                onClick={() => onBuyCode(entry.code)}
                                className="text-[11px] font-semibold text-primary hover:underline"
                              >
                                Trade {entry.ticker} →
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[11px] text-on-surface-variant bg-surface-container-low rounded-lg px-2.5 py-2">
                      <span>No filing logged yet for {entry.code}.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftCode(entry.code);
                          setShowAddFiling(true);
                        }}
                        className="text-primary font-semibold hover:underline"
                      >
                        + Add
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )
        ) : filteredFeed.length === 0 ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-xs text-on-surface-variant">
              No announcements match this filter.
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectCode(null);
                setCategoryFilter('All');
                setNewsQuery('');
              }}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          filteredFeed.map((item) => {
            const badge = getImpactBadge(item.impact);
            const BadgeIcon = badge.Icon;
            const isExpanded = expandedId === item.id;
            return (
              <article
                key={item.id}
                className="p-3.5 hover:bg-surface-container-high/40 transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectCode(selectedCode === item.code ? null : item.code)
                    }
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary hover:underline truncate"
                  >
                    <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-[10px] text-on-surface-variant tabular-nums">
                      {item.code}
                    </span>
                    <span className="truncate">{item.name}</span>
                  </button>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${badge.cls}`}
                  >
                    <BadgeIcon className="w-3 h-3" />
                    <span>{item.category}</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setExpandedId((prev) => (prev === item.id ? null : item.id))
                  }
                  className="w-full text-left"
                >
                  <p className="text-xs font-medium text-on-surface leading-snug">
                    {item.headline}
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-on-surface-variant mt-1">
                    <span className="tabular-nums">
                      {item.dateLabel} · {item.source}
                    </span>
                    <span className="text-primary font-medium">
                      {isExpanded ? 'Hide' : 'Read summary'}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <p className="text-[11px] text-on-surface-variant bg-surface-container-low rounded-lg p-2.5 border border-outline-variant/25 leading-relaxed">
                    {item.summary}
                  </p>
                )}
              </article>
            );
          })
        )}
      </div>
    </aside>
  );
}
