import { useState } from 'react';
import { formatRMCompact, formatRMInteger } from '../utils/format';

interface SimulationViewProps {
  currentPortfolioValue: number;
}

const X_COORDS = [48, 147, 246, 342];
const X_LABELS = ['Start', '2027 (Y1)', '2028 (Y2)', '2029 (Y3)'];
const Y_TOP = 20;
const Y_BOTTOM = 155;

function projectSeries(
  principal: number,
  monthlyDca: number,
  annualRate: number,
  years: number,
): number[] {
  const series = [principal];
  let current = principal;
  for (let y = 1; y <= years; y++) {
    current =
      current * (1 + annualRate) + monthlyDca * 12 * (1 + annualRate * 0.5);
    series.push(current);
  }
  return series;
}

function buildPath(points: { x: number; y: number }[]): string {
  return points
    .map(
      (pt, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`,
    )
    .join(' ');
}

export function SimulationView({ currentPortfolioValue }: SimulationViewProps) {
  const [principal, setPrincipal] = useState<number>(50000);
  const [monthlyDca, setMonthlyDca] = useState<number>(0);
  const [years, setYears] = useState<number>(3);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const konAll = projectSeries(principal, monthlyDca, 0.2, 3);
  const sedAll = projectSeries(principal, monthlyDca, 0.35, 3);
  const agrAll = projectSeries(principal, monthlyDca, 1.0, 3);

  const selectedIndex =
    activeIndex !== null && activeIndex <= years ? activeIndex : years;
  const sedTarget = sedAll[selectedIndex];
  const totalInvestedAtPoint = principal + monthlyDca * 12 * selectedIndex;
  const pctGain =
    totalInvestedAtPoint > 0
      ? ((sedTarget - totalInvestedAtPoint) / totalInvestedAtPoint) * 100
      : 0;

  const targetYear = 2026 + years;
  const displayYearLabel =
    selectedIndex === 0
      ? 'Start (2026)'
      : `Year ${selectedIndex} (${2026 + selectedIndex})`;

  const konSlice = konAll.slice(0, years + 1);
  const sedSlice = sedAll.slice(0, years + 1);
  const agrSlice = agrAll.slice(0, years + 1);

  const maxVal = Math.max(...agrSlice, principal * 1.2);
  const minVal = principal * 0.9;

  const mapPoints = (arr: number[]) =>
    arr.map((v, i) => {
      const norm = (v - minVal) / (maxVal - minVal || 1);
      const y = Y_BOTTOM - norm * (Y_BOTTOM - Y_TOP);
      return { x: X_COORDS[i], y };
    });

  const konPts = mapPoints(konSlice);
  const sedPts = mapPoints(sedSlice);
  const agrPts = mapPoints(agrSlice);

  const sedPath = buildPath(sedPts);
  const lastX = sedPts[sedPts.length - 1].x.toFixed(1);
  const firstX = sedPts[0].x.toFixed(1);
  const areaPath = `${sedPath} L ${lastX} ${Y_BOTTOM} L ${firstX} ${Y_BOTTOM} Z`;

  const handleReset = () => {
    setPrincipal(50000);
    setMonthlyDca(0);
    setYears(3);
    setActiveIndex(null);
  };

  const handleLoadCurrentPortfolio = () => {
    const clamped = Math.min(
      200000,
      Math.max(10000, Math.round(currentPortfolioValue / 5000) * 5000),
    );
    setPrincipal(clamped);
    setActiveIndex(null);
  };

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Screen Title & Context Header */}
      <section className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] leading-[32px] font-bold tracking-[-0.015em] text-on-surface">
            2027–2029 Simulation
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Portfolio Growth &amp; Risk Simulator
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-full bg-primary-container/15 text-primary text-xs font-medium tabular-nums shrink-0">
          3 Scenarios
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Column: Chart + Sliders */}
        <div className="lg:col-span-7 space-y-5">
          {/* Interactive Multi-Line Chart Card */}
          <section className="bg-surface-container rounded-xl p-4 sm:p-5 border border-outline-variant/40">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <span className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wider">
                  Projected Portfolio Value
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="font-display text-[24px] leading-[32px] font-bold text-primary tabular-nums">
                    {formatRMInteger(sedTarget)}
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-primary-container/15 text-primary tabular-nums">
                    +{pctGain.toFixed(1)}%
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-on-surface-variant block">
                  Moderate Target
                </span>
                <span className="text-xs font-medium text-on-surface tabular-nums">
                  {displayYearLabel}
                </span>
              </div>
            </div>

            {/* Scenario Legend */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-high">
                <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
                <span className="text-[11px] font-medium text-on-surface-variant">
                  Conservative (20%)
                </span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-container/15 border border-primary/30">
                <span className="w-2.5 h-2.5 rounded-full bg-primary-container" />
                <span className="text-[11px] font-medium text-primary">
                  Moderate (35%)
                </span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-high">
                <span className="w-2.5 h-2.5 rounded-full bg-tertiary" />
                <span className="text-[11px] font-medium text-on-surface-variant">
                  Aggressive (100%)
                </span>
              </div>
            </div>

            {/* SVG Multi-Line Chart */}
            <div className="relative w-full h-56 mt-2">
              <svg
                className="w-full h-full overflow-visible"
                preserveAspectRatio="none"
                viewBox="0 0 360 190"
                role="img"
                aria-label="Three-scenario portfolio projection chart"
              >
                <defs>
                  <linearGradient
                    id="emeraldAreaGrad"
                    x1="0"
                    x2="0"
                    y1="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid Lines */}
                <g
                  stroke="#3c4a42"
                  strokeDasharray="3 3"
                  strokeOpacity="0.35"
                  strokeWidth="1"
                >
                  <line x1="42" x2="346" y1="20" y2="20" />
                  <line x1="42" x2="346" y1="65" y2="65" />
                  <line x1="42" x2="346" y1="110" y2="110" />
                  <line x1="42" x2="346" y1="155" y2="155" />
                </g>

                {/* Y-Axis Labels */}
                <g className="fill-on-surface-variant text-[10px] tabular-nums">
                  <text textAnchor="end" x="36" y="24">
                    {formatRMCompact(maxVal)}
                  </text>
                  <text textAnchor="end" x="36" y="69">
                    {formatRMCompact(minVal + (maxVal - minVal) * 0.66)}
                  </text>
                  <text textAnchor="end" x="36" y="114">
                    {formatRMCompact(minVal + (maxVal - minVal) * 0.33)}
                  </text>
                  <text textAnchor="end" x="36" y="159">
                    {formatRMCompact(principal)}
                  </text>
                </g>

                {/* X-Axis Labels */}
                <g className="fill-on-surface-variant text-[10px] tabular-nums">
                  {X_LABELS.map((lbl, idx) => (
                    <text
                      key={lbl}
                      textAnchor="middle"
                      x={X_COORDS[idx]}
                      y="178"
                      opacity={idx <= years ? 1 : 0.4}
                    >
                      {lbl}
                    </text>
                  ))}
                </g>

                {/* Area under Moderate */}
                <path d={areaPath} fill="url(#emeraldAreaGrad)" />

                {/* Lines */}
                <path
                  d={buildPath(konPts)}
                  fill="none"
                  stroke="#ffb95f"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                />
                <path
                  d={buildPath(agrPts)}
                  fill="none"
                  stroke="#ffb3ad"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                />
                <path
                  d={sedPath}
                  fill="none"
                  stroke="#10b981"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="3"
                />

                {/* Interactive Vertical Guideline */}
                {activeIndex !== null && activeIndex <= years && (
                  <line
                    x1={X_COORDS[activeIndex]}
                    x2={X_COORDS[activeIndex]}
                    y1={Y_TOP}
                    y2={Y_BOTTOM}
                    stroke="#4edea3"
                    strokeDasharray="2 3"
                    strokeOpacity="0.55"
                    strokeWidth="1"
                  />
                )}

                {/* Data Points */}
                <g>
                  {konPts.map((pt, i) => (
                    <circle
                      key={`kon-${i}`}
                      cx={pt.x.toFixed(1)}
                      cy={pt.y.toFixed(1)}
                      r="3.5"
                      fill="#ffb95f"
                      stroke="#0b1326"
                      strokeWidth="2"
                    />
                  ))}
                  {agrPts.map((pt, i) => (
                    <circle
                      key={`agr-${i}`}
                      cx={pt.x.toFixed(1)}
                      cy={pt.y.toFixed(1)}
                      r="3.5"
                      fill="#ffb3ad"
                      stroke="#0b1326"
                      strokeWidth="2"
                    />
                  ))}
                  {sedPts.map((pt, i) => (
                    <g key={`sed-${i}`}>
                      <circle
                        cx={pt.x.toFixed(1)}
                        cy={pt.y.toFixed(1)}
                        r={activeIndex === i ? '6' : '4.5'}
                        fill="#10b981"
                        stroke="#0b1326"
                        strokeWidth="2"
                      />
                      <circle
                        cx={pt.x.toFixed(1)}
                        cy={pt.y.toFixed(1)}
                        r="16"
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setActiveIndex(i)}
                        onMouseLeave={() => setActiveIndex(null)}
                        onClick={() =>
                          setActiveIndex((prev) => (prev === i ? null : i))
                        }
                      />
                    </g>
                  ))}
                </g>
              </svg>
            </div>
          </section>

          {/* Interactive Sliders */}
          <section className="bg-surface-container rounded-xl p-4 sm:p-5 border border-outline-variant/40 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display text-[18px] font-semibold text-on-surface">
                Simulation Parameters
              </h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleLoadCurrentPortfolio}
                  className="text-xs font-medium text-on-surface-variant hover:text-primary transition-colors"
                >
                  Use Current Value
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs font-semibold text-primary hover:text-primary-fixed active:scale-95 transition-all"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* Slider 1: Initial Capital */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label
                  htmlFor="slider-modal"
                  className="text-sm text-on-surface-variant"
                >
                  Initial Capital
                </label>
                <span className="text-sm font-semibold text-on-surface tabular-nums">
                  {formatRMInteger(principal)}
                </span>
              </div>
              <input
                id="slider-modal"
                type="range"
                min={10000}
                max={200000}
                step={5000}
                value={principal}
                onChange={(e) => setPrincipal(Number(e.target.value))}
                className="w-full bursa-range"
              />
              <div className="flex justify-between text-[11px] font-medium text-on-surface-variant/70 tabular-nums">
                <span>RM 10k</span>
                <span>RM 200k</span>
              </div>
            </div>

            {/* Slider 2: Monthly Contribution */}
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between items-center">
                <label
                  htmlFor="slider-dca"
                  className="text-sm text-on-surface-variant"
                >
                  Monthly Contribution
                </label>
                <span className="text-sm font-semibold text-on-surface tabular-nums">
                  {formatRMInteger(monthlyDca)}
                </span>
              </div>
              <input
                id="slider-dca"
                type="range"
                min={0}
                max={5000}
                step={100}
                value={monthlyDca}
                onChange={(e) => setMonthlyDca(Number(e.target.value))}
                className="w-full bursa-range"
              />
              <div className="flex justify-between text-[11px] font-medium text-on-surface-variant/70 tabular-nums">
                <span>RM 0</span>
                <span>RM 5,000/mo</span>
              </div>
            </div>

            {/* Slider 3: Duration */}
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between items-center">
                <label
                  htmlFor="slider-tempoh"
                  className="text-sm text-on-surface-variant"
                >
                  Duration
                </label>
                <span className="text-sm font-semibold text-primary tabular-nums">
                  {years} {years === 1 ? 'Year' : 'Years'} ({targetYear})
                </span>
              </div>
              <input
                id="slider-tempoh"
                type="range"
                min={1}
                max={3}
                step={1}
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
                className="w-full bursa-range"
              />
              <div className="flex justify-between text-[11px] font-medium text-on-surface-variant/70 tabular-nums">
                <span>1 Year</span>
                <span>2 Years</span>
                <span>3 Years</span>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Summary Comparison Cards */}
        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[18px] font-semibold text-on-surface">
              Projection Summary
            </h2>
            <span className="text-[11px] font-medium text-on-surface-variant">
              Accumulated Value (RM)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {/* Conservative Card */}
            <div className="bg-surface-container rounded-xl p-4 border border-outline-variant/40">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
                  <span className="text-sm font-semibold text-on-surface">
                    Conservative
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-container-high text-secondary tabular-nums">
                    20%/yr
                  </span>
                </div>
                <span className="text-[11px] font-medium text-on-surface-variant">
                  Low Risk
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-outline-variant/30">
                <div>
                  <span className="text-[11px] text-on-surface-variant block">
                    Year 1 (2027)
                  </span>
                  <span className="text-sm font-semibold text-on-surface tabular-nums">
                    {formatRMCompact(konAll[1])}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-on-surface-variant block">
                    Year 2 (2028)
                  </span>
                  <span className="text-sm font-semibold text-on-surface tabular-nums">
                    {formatRMCompact(konAll[2])}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-on-surface-variant block">
                    Year 3 (2029)
                  </span>
                  <span className="text-sm font-semibold text-secondary tabular-nums">
                    {formatRMCompact(konAll[3])}
                  </span>
                </div>
              </div>
            </div>

            {/* Moderate Card */}
            <div className="bg-primary-container/15 rounded-xl p-4 border border-primary/40">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary-container" />
                  <span className="text-sm font-semibold text-on-surface">
                    Moderate
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container tabular-nums">
                    35%/yr
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-primary">
                  Recommended
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-primary/25">
                <div>
                  <span className="text-[11px] text-on-surface-variant block">
                    Year 1 (2027)
                  </span>
                  <span className="text-sm font-semibold text-on-surface tabular-nums">
                    {formatRMCompact(sedAll[1])}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-on-surface-variant block">
                    Year 2 (2028)
                  </span>
                  <span className="text-sm font-semibold text-on-surface tabular-nums">
                    {formatRMCompact(sedAll[2])}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-on-surface-variant block">
                    Year 3 (2029)
                  </span>
                  <span className="text-sm font-semibold text-primary tabular-nums">
                    {formatRMCompact(sedAll[3])}
                  </span>
                </div>
              </div>
            </div>

            {/* Aggressive Card */}
            <div className="bg-surface-container rounded-xl p-4 border border-outline-variant/40">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-tertiary" />
                  <span className="text-sm font-semibold text-on-surface">
                    Aggressive
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-container-high text-tertiary tabular-nums">
                    100%/yr
                  </span>
                </div>
                <span className="text-[11px] font-medium text-on-surface-variant">
                  High Risk
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-outline-variant/30">
                <div>
                  <span className="text-[11px] text-on-surface-variant block">
                    Year 1 (2027)
                  </span>
                  <span className="text-sm font-semibold text-on-surface tabular-nums">
                    {formatRMCompact(agrAll[1])}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-on-surface-variant block">
                    Year 2 (2028)
                  </span>
                  <span className="text-sm font-semibold text-on-surface tabular-nums">
                    {formatRMCompact(agrAll[2])}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-on-surface-variant block">
                    Year 3 (2029)
                  </span>
                  <span className="text-sm font-semibold text-tertiary tabular-nums">
                    {formatRMCompact(agrAll[3])}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
