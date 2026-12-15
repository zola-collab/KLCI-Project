import { useState, useEffect } from 'react';
import {
  X,
  PlusCircle,
  MinusCircle,
  ChevronDown,
  Shield,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type {
  AssetCategory,
  Holding,
  ResearchTarget,
  StockCatalogItem,
  TransactionType,
  WatchlistItem,
} from '../types';
import { STOCK_CATALOG } from '../data/seedData';
import { formatRM, formatPctSigned } from '../utils/format';

interface TransactionSheetProps {
  open: boolean;
  onClose: () => void;
  holdings: Holding[];
  watchlist?: WatchlistItem[];
  researchTargets?: Record<string, ResearchTarget>;
  defaultCutLossPct: number;
  preselectCode?: string;
  onSubmitTransaction: (payload: {
    type: TransactionType;
    code: string;
    name: string;
    category: AssetCategory;
    price: number;
    units: number;
    cutLossPct: number;
  }) => void;
}

export function TransactionSheet({
  open,
  onClose,
  holdings,
  watchlist = [],
  researchTargets = {},
  defaultCutLossPct,
  preselectCode,
  onSubmitTransaction,
}: TransactionSheetProps) {
  const [mode, setMode] = useState<TransactionType>('beli');
  const [selectedCode, setSelectedCode] = useState<string>('5398');
  const [priceStr, setPriceStr] = useState<string>('5.15');
  const [unitsStr, setUnitsStr] = useState<string>('1000');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const mergedCatalog: StockCatalogItem[] = [...STOCK_CATALOG];
  watchlist.forEach((w) => {
    if (!mergedCatalog.some((c) => c.code === w.code)) {
      mergedCatalog.push({
        code: w.code,
        name: w.name,
        defaultPrice: w.currentPrice,
        category: w.category,
        defaultCutLossPct: w.cutLossPct,
      });
    }
  });

  const catalogOptions: StockCatalogItem[] = mergedCatalog.map((item) => {
    const existing = holdings.find((h) => h.code === item.code);
    const watched = watchlist.find((w) => w.code === item.code);
    return {
      ...item,
      defaultPrice: existing?.currentPrice ?? watched?.currentPrice ?? item.defaultPrice,
      defaultCutLossPct: existing?.cutLossPct ?? watched?.cutLossPct ?? item.defaultCutLossPct,
    };
  });

  useEffect(() => {
    if (!open) return;
    const codeToUse = preselectCode || '5398';
    const found = catalogOptions.find((c) => c.code === codeToUse) || catalogOptions[0];
    setSelectedCode(found.code);
    setPriceStr(found.defaultPrice.toFixed(2));
    setUnitsStr('1000');
    setMode('beli');
    setErrorMsg('');
  }, [open, preselectCode]);

  if (!open) return null;

  const selectedStock =
    catalogOptions.find((c) => c.code === selectedCode) || catalogOptions[0];
  const existingHolding = holdings.find((h) => h.code === selectedCode);

  const price = parseFloat(priceStr) || 0;
  const units = parseInt(unitsStr, 10) || 0;
  const totalValue = price * units;
  const effectiveCutLossPct = selectedStock.defaultCutLossPct || defaultCutLossPct;
  const cutLossLimitPrice = price * (1 + effectiveCutLossPct / 100);

  const handleStockChange = (newCode: string) => {
    setSelectedCode(newCode);
    const found = catalogOptions.find((c) => c.code === newCode);
    if (found) {
      setPriceStr(found.defaultPrice.toFixed(2));
    }
    setErrorMsg('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (price <= 0 || units <= 0) {
      setErrorMsg('Please enter a valid price and unit quantity.');
      return;
    }
    if (mode === 'jual') {
      const ownedUnits = existingHolding?.units || 0;
      if (ownedUnits <= 0) {
        setErrorMsg(`You do not hold any ${selectedStock.name} shares to sell.`);
        return;
      }
      if (units > ownedUnits) {
        setErrorMsg(
          `Unit quantity exceeds current holdings (${ownedUnits.toLocaleString('en-MY')} units).`,
        );
        return;
      }
    }

    onSubmitTransaction({
      type: mode,
      code: selectedStock.code,
      name: selectedStock.name,
      category: selectedStock.category,
      price,
      units,
      cutLossPct: effectiveCutLossPct,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-surface-container-lowest/75 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Bottom Sheet (mobile) / Centered Modal (sm+) */}
      <section className="relative z-10 w-full max-w-md bg-surface-container rounded-t-2xl sm:rounded-2xl border-t sm:border border-outline-variant/50 shadow-2xl flex flex-col max-h-[90vh]">
        {/* Mobile Drag Handle */}
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-outline-variant/60" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between px-4 py-2.5 sm:pt-4">
          <div>
            <h2
              id="sheet-title"
              className="font-display text-[20px] font-semibold text-on-surface"
            >
              Record Buy / Sell
            </h2>
            <p className="text-xs text-on-surface-variant">
              Bursa Malaysia • Main Market
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="px-4 pb-6 pt-2 space-y-4 overflow-y-auto flex-1"
        >
          {/* Segmented Toggle: Buy / Sell */}
          <div className="bg-surface-container-lowest p-1 rounded-xl grid grid-cols-2 gap-1 border border-outline-variant/30">
            <button
              type="button"
              onClick={() => {
                setMode('beli');
                setErrorMsg('');
              }}
              className={`py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 flex items-center justify-center gap-1.5 active:scale-95 ${
                mode === 'beli'
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <PlusCircle className="w-[18px] h-[18px]" />
              <span>Buy</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('jual');
                setErrorMsg('');
              }}
              className={`py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 flex items-center justify-center gap-1.5 active:scale-95 ${
                mode === 'jual'
                  ? 'bg-error-container text-on-error-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <MinusCircle className="w-[18px] h-[18px]" />
              <span>Sell</span>
            </button>
          </div>

          {/* Dropdown: Stock Counter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="stock-select"
                className="block text-xs font-medium text-on-surface-variant"
              >
                Stock Counter
              </label>
              {existingHolding && (
                <span className="text-[11px] text-primary tabular-nums">
                  Held: {existingHolding.units.toLocaleString('en-MY')} units
                </span>
              )}
            </div>
            <div className="relative">
              <select
                id="stock-select"
                value={selectedCode}
                onChange={(e) => handleStockChange(e.target.value)}
                className="w-full appearance-none bg-surface-container-lowest text-on-surface text-base rounded-xl border border-outline-variant/60 px-3.5 py-3 pr-10 focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-colors"
              >
                {catalogOptions.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name} ({item.code})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" />
            </div>
            {researchTargets[selectedCode] && (() => {
              const rt = researchTargets[selectedCode];
              const upside =
                rt.targetPrice !== null && price > 0
                  ? ((rt.targetPrice - price) / price) * 100
                  : null;
              return (
                <p className="text-[11px] text-on-surface-variant flex items-center justify-between gap-2 px-1 tabular-nums">
                  <span>
                    {rt.researchHouse} ({rt.call})
                  </span>
                  {rt.targetPrice !== null ? (
                    <span className="font-semibold text-on-surface">
                      Broker TP {formatRM(rt.targetPrice)}
                      {upside !== null && (
                        <span
                          className={`ml-1 ${
                            upside >= 0 ? 'text-primary' : 'text-tertiary-container'
                          }`}
                        >
                          ({formatPctSigned(upside, 1)})
                        </span>
                      )}
                    </span>
                  ) : (
                    <span>Unrated</span>
                  )}
                </p>
              );
            })()}
          </div>

          {/* Two-Column Numeric Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="price-input"
                className="block text-xs font-medium text-on-surface-variant"
              >
                Unit Price (RM)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-on-surface-variant">
                  RM
                </span>
                <input
                  id="price-input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={priceStr}
                  onChange={(e) => setPriceStr(e.target.value)}
                  className="w-full bg-surface-container-lowest text-on-surface font-display text-[18px] font-semibold tabular-nums rounded-xl border border-outline-variant/60 pl-10 pr-3 py-3 focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="units-input"
                className="block text-xs font-medium text-on-surface-variant"
              >
                Total Units
              </label>
              <input
                id="units-input"
                type="number"
                min="1"
                step="100"
                value={unitsStr}
                onChange={(e) => setUnitsStr(e.target.value)}
                className="w-full bg-surface-container-lowest text-on-surface font-display text-[18px] font-semibold tabular-nums rounded-xl border border-outline-variant/60 px-3.5 py-3 focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-colors"
              />
            </div>
          </div>

          {/* Auto-Calculated Total Value */}
          <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/30 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-on-surface-variant">
                Total Value (RM)
              </p>
              <p className="text-xs text-on-surface-variant/80">
                Excludes brokerage fees
              </p>
            </div>
            <p className="font-display text-[22px] font-bold text-on-surface tabular-nums">
              {formatRM(totalValue)}
            </p>
          </div>

          {/* Auto-Preview Cut-Loss Limit */}
          {mode === 'beli' && (
            <div className="bg-error-container/20 rounded-xl p-4 border border-tertiary-container/30 flex items-center justify-between">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-error-container/40 text-tertiary flex items-center justify-center shrink-0 mt-0.5">
                  <Shield className="w-[18px] h-[18px]" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-tertiary">
                    Cut-Loss Limit ({effectiveCutLossPct}%)
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Automatic alert if price drops to this level
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0 ml-2">
                <p className="font-display text-[18px] font-semibold text-tertiary tabular-nums">
                  {formatRM(cutLossLimitPrice)}
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 text-xs text-error bg-error-container/40 border border-tertiary-container/40 rounded-xl px-3 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Primary Action Button */}
          <div className="pt-1 pb-safe">
            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-primary-container text-on-primary-container text-sm font-semibold hover:bg-primary transition-all duration-150 active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>Save to Portfolio</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
