import { useState } from 'react';
import { Check, Shield } from 'lucide-react';
import type { DcaItem, DcaMonth, ResearchTarget } from '../types';
import { EMERGENCY_CASH_RESERVE } from '../data/seedData';
import { formatRM, formatRMInteger } from '../utils/format';

interface DcaScheduleViewProps {
  dcaItems: DcaItem[];
  researchTargets?: Record<string, ResearchTarget>;
  onToggleDcaItem: (id: string) => void;
  onRecordBuyFromDca?: (code: string) => void;
}

const MONTH_TABS: { id: DcaMonth; label: string; title: string }[] = [
  { id: 'jan', label: 'Jan 2027 (RM15k)', title: 'Jan 2027' },
  { id: 'feb', label: 'Feb 2027 (RM15k)', title: 'Feb 2027' },
  { id: 'mac', label: 'Mar 2027 (RM15k)', title: 'Mar 2027' },
];

const DCA_NAME_MAP: Record<string, string> = {
  'Kaunter Dividen / REIT': 'Dividend / REIT Counter',
  'Keselamatan Siber': 'Cybersecurity',
  'Maybank (Dividen)': 'Maybank (Dividend)',
};

function getDcaDisplayName(name: string): string {
  return DCA_NAME_MAP[name] || name;
}

export function DcaScheduleView({
  dcaItems,
  researchTargets = {},
  onToggleDcaItem,
  onRecordBuyFromDca,
}: DcaScheduleViewProps) {
  const [activeMonth, setActiveMonth] = useState<DcaMonth>('jan');

  const totalPlannedQ1 = dcaItems.reduce((sum, item) => sum + item.targetAmount, 0);
  const deployedQ1 = dcaItems
    .filter((item) => item.checked)
    .reduce((sum, item) => sum + item.targetAmount, 0);

  const q1Percent =
    totalPlannedQ1 > 0 ? Math.round((deployedQ1 / totalPlannedQ1) * 100) : 0;

  const monthItems = dcaItems
    .filter((item) => item.month === activeMonth)
    .sort((a, b) => a.order - b.order);

  const checkedMonthCount = monthItems.filter((item) => item.checked).length;
  const activeMonthMeta =
    MONTH_TABS.find((t) => t.id === activeMonth) || MONTH_TABS[0];

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Page Title & Subtitle */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-semibold text-primary uppercase tracking-wider">
            3-Month Execution Planner
          </span>
          <h1 className="font-display text-[24px] leading-[32px] font-bold tracking-[-0.015em] text-on-surface mt-0.5">
            Q1 2027 DCA Schedule
          </h1>
        </div>
        <div className="text-right shrink-0">
          <span className="text-[11px] font-medium text-on-surface-variant">
            Quarterly Status
          </span>
          <p className="text-sm font-semibold text-primary tabular-nums">
            {q1Percent}% Complete
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Column: Progress Card & Month Tabs */}
        <div className="lg:col-span-5 space-y-4">
          <section className="bg-surface-container rounded-xl p-4 sm:p-5 border border-on-surface/10 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-on-surface-variant">
                  Q1 2027 Capital Deployed
                </span>
                <span className="text-[11px] font-medium bg-primary-container/15 text-primary px-2.5 py-0.5 rounded-full tabular-nums">
                  {q1Percent}%
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <p className="font-display text-[20px] font-bold text-on-surface tabular-nums">
                  {formatRMInteger(deployedQ1)}{' '}
                  <span className="text-sm font-normal text-on-surface-variant">
                    / {formatRMInteger(totalPlannedQ1)} Invested
                  </span>
                </p>
              </div>
              {/* Emerald Progress Bar */}
              <div className="w-full h-2.5 bg-surface-container-lowest rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-container rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, q1Percent)}%` }}
                />
              </div>
            </div>

            {/* Emergency Cash Reserve */}
            <div className="pt-3 border-t border-on-surface/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-secondary/15 flex items-center justify-center text-secondary shrink-0">
                  <Shield className="w-[18px] h-[18px]" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-on-surface-variant">
                    Emergency Cash Reserve
                  </p>
                  <p className="text-sm font-semibold text-on-surface tabular-nums">
                    {formatRMInteger(EMERGENCY_CASH_RESERVE)}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-medium text-secondary bg-secondary/10 px-2.5 py-1 rounded-full">
                Protected
              </span>
            </div>
          </section>

          {/* Month Selector Tabs */}
          <section aria-label="Month Selector">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              {MONTH_TABS.map((tab) => {
                const isActive = activeMonth === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveMonth(tab.id)}
                    className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-medium transition-all duration-150 active:scale-95 whitespace-nowrap ${
                      isActive
                        ? 'bg-primary-container/15 text-primary border border-primary/30'
                        : 'bg-surface-container text-on-surface-variant border border-on-surface/10 hover:bg-surface-container-high hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Monthly Checklist */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-display text-[18px] font-semibold text-on-surface">
              {activeMonthMeta.title} Checklist
            </h2>
            <span className="text-xs font-medium text-on-surface-variant tabular-nums">
              {checkedMonthCount} / {monthItems.length} Stocks
            </span>
          </div>

          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
            {monthItems.map((item, idx) => {
              const displayName = getDcaDisplayName(item.name);
              const showBuyButton = !item.checked && (idx === 3 || idx === 4 || item.code !== '');
              return (
                <div
                  key={item.id}
                  className={`bg-surface-container rounded-xl p-4 border transition-all duration-200 ${
                    item.checked ? 'border-primary/25' : 'border-on-surface/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        aria-label={`Mark ${displayName}`}
                        aria-pressed={item.checked}
                        onClick={() => onToggleDcaItem(item.id)}
                        className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-all active:scale-90 ${
                          item.checked
                            ? 'bg-primary-container text-on-primary-fixed'
                            : 'border border-outline bg-surface-container-lowest text-transparent hover:border-primary/60'
                        }`}
                      >
                        <Check className="w-[18px] h-[18px]" strokeWidth={2.5} />
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-on-surface truncate">
                            {displayName}
                          </h3>
                          {item.code && (
                            <span className="text-[11px] font-medium text-on-surface-variant bg-surface-container-high px-1.5 py-0.5 rounded tabular-nums shrink-0">
                              {item.code}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-on-surface-variant mt-0.5 tabular-nums">
                          Target:{' '}
                          <span className="text-on-surface font-medium">
                            {formatRMInteger(item.targetAmount)}
                          </span>
                        </p>
                        {item.code && researchTargets[item.code] && (
                          <p className="text-[11px] text-on-surface-variant/85 mt-0.5 tabular-nums truncate">
                            {researchTargets[item.code].researchHouse} ·{' '}
                            {researchTargets[item.code].targetPrice !== null ? (
                              <span className="text-primary font-medium">
                                TP {formatRM(researchTargets[item.code].targetPrice!)}
                              </span>
                            ) : (
                              <span>Unrated</span>
                            )}
                          </p>
                        )}
                      </div>
                    </div>

                    {item.checked ? (
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-[11px] font-medium text-primary bg-primary-container/15 px-2.5 py-1 rounded-full">
                          Bought
                        </span>
                        {item.code && onRecordBuyFromDca && (
                          <button
                            type="button"
                            onClick={() => onRecordBuyFromDca(item.code)}
                            className="text-[11px] text-on-surface-variant hover:text-primary transition-colors"
                          >
                            + Record
                          </button>
                        )}
                      </div>
                    ) : showBuyButton && (idx === 3 || idx === 4) ? (
                      <button
                        type="button"
                        onClick={() => onToggleDcaItem(item.id)}
                        className="shrink-0 bg-primary-container text-on-primary-fixed text-xs font-semibold px-3 py-1.5 rounded-lg hover:bg-primary transition-all active:scale-95 whitespace-nowrap"
                      >
                        Mark Bought
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleDcaItem(item.id)}
                        className="shrink-0 text-[11px] font-medium text-on-surface-variant bg-surface-container-high hover:text-on-surface px-2.5 py-1 rounded-full transition-colors"
                      >
                        Pending
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
