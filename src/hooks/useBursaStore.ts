import { useState, useEffect, useCallback } from 'react';
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_DCA_ITEMS,
  INITIAL_HOLDINGS,
  INITIAL_KLCI_INDEX,
  INITIAL_RESEARCH_TARGETS,
  INITIAL_SETTINGS,
  INITIAL_TRANSACTIONS,
  INITIAL_WATCHLIST,
} from '../data/seedData';
import type {
  AssetCategory,
  CounterAnnouncement,
  DcaItem,
  Holding,
  KlciIndexInfo,
  ResearchTarget,
  TransactionRecord,
  TransactionType,
  UserSettings,
  WatchlistItem,
} from '../types';

const STORAGE_KEYS = {
  holdings: 'bursatrack_v1_holdings',
  transactions: 'bursatrack_v1_transactions',
  dcaItems: 'bursatrack_v1_dca',
  settings: 'bursatrack_v1_settings',
  watchlist: 'bursatrack_v2_watchlist',
  klciIndex: 'bursatrack_v1_klci',
  announcements: 'bursatrack_v1_announcements',
  researchTargets: 'bursatrack_v1_research_tp',
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function useBursaStore() {
  const [holdings, setHoldings] = useState<Holding[]>(() =>
    readLocal(STORAGE_KEYS.holdings, INITIAL_HOLDINGS),
  );
  const [transactions, setTransactions] = useState<TransactionRecord[]>(() =>
    readLocal(STORAGE_KEYS.transactions, INITIAL_TRANSACTIONS),
  );
  const [dcaItems, setDcaItems] = useState<DcaItem[]>(() =>
    readLocal(STORAGE_KEYS.dcaItems, INITIAL_DCA_ITEMS),
  );
  const [settings, setSettings] = useState<UserSettings>(() =>
    readLocal(STORAGE_KEYS.settings, INITIAL_SETTINGS),
  );
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() =>
    readLocal(STORAGE_KEYS.watchlist, INITIAL_WATCHLIST),
  );
  const [klciIndex, setKlciIndex] = useState<KlciIndexInfo>(() =>
    readLocal(STORAGE_KEYS.klciIndex, INITIAL_KLCI_INDEX),
  );
  const [announcements, setAnnouncements] = useState<CounterAnnouncement[]>(() =>
    readLocal(STORAGE_KEYS.announcements, INITIAL_ANNOUNCEMENTS),
  );
  const [researchTargets, setResearchTargets] = useState<Record<string, ResearchTarget>>(() => ({
    ...INITIAL_RESEARCH_TARGETS,
    ...readLocal<Record<string, ResearchTarget>>(STORAGE_KEYS.researchTargets, {}),
  }));

  useEffect(() => {
    writeLocal(STORAGE_KEYS.holdings, holdings);
  }, [holdings]);

  useEffect(() => {
    writeLocal(STORAGE_KEYS.transactions, transactions);
  }, [transactions]);

  useEffect(() => {
    writeLocal(STORAGE_KEYS.dcaItems, dcaItems);
  }, [dcaItems]);

  useEffect(() => {
    writeLocal(STORAGE_KEYS.settings, settings);
  }, [settings]);

  useEffect(() => {
    writeLocal(STORAGE_KEYS.watchlist, watchlist);
  }, [watchlist]);

  useEffect(() => {
    writeLocal(STORAGE_KEYS.klciIndex, klciIndex);
  }, [klciIndex]);

  useEffect(() => {
    writeLocal(STORAGE_KEYS.announcements, announcements);
  }, [announcements]);

  useEffect(() => {
    writeLocal(STORAGE_KEYS.researchTargets, researchTargets);
  }, [researchTargets]);

  const submitTransaction = useCallback(
    (payload: {
      type: TransactionType;
      code: string;
      name: string;
      category: AssetCategory;
      price: number;
      units: number;
      cutLossPct: number;
    }) => {
      const total = Number((payload.price * payload.units).toFixed(2));
      const cutLossLimitPrice = Number(
        (payload.price * (1 + payload.cutLossPct / 100)).toFixed(2),
      );
      const txId = `tx-${Date.now()}`;
      const newTx: TransactionRecord = {
        id: txId,
        type: payload.type,
        code: payload.code,
        name: payload.name,
        category: payload.category,
        price: payload.price,
        units: payload.units,
        total,
        cutLossLimitPrice,
        timestamp: Date.now(),
      };

      setTransactions((prev) => [newTx, ...prev]);

      setHoldings((prev) => {
        const existing = prev.find((h) => h.code === payload.code);
        if (payload.type === 'beli') {
          if (existing) {
            const prevCost = existing.units * existing.buyPrice;
            const addCost = payload.units * payload.price;
            const newUnits = existing.units + payload.units;
            const weightedBuy = Number(((prevCost + addCost) / newUnits).toFixed(4));
            return prev.map((h) =>
              h.id === existing.id
                ? {
                    ...existing,
                    units: newUnits,
                    buyPrice: weightedBuy,
                    currentPrice: payload.price,
                  }
                : h,
            );
          }
          const nextHolding: Holding = {
            id: `holding-${payload.code}`,
            code: payload.code,
            name: payload.name,
            category: payload.category,
            units: payload.units,
            buyPrice: payload.price,
            currentPrice: payload.price,
            cutLossPct: payload.cutLossPct,
          };
          return [...prev, nextHolding];
        }

        if (existing) {
          const remainingUnits = existing.units - payload.units;
          if (remainingUnits <= 0) {
            return prev.filter((h) => h.id !== existing.id);
          }
          return prev.map((h) =>
            h.id === existing.id
              ? {
                  ...existing,
                  units: remainingUnits,
                  currentPrice: payload.price,
                }
              : h,
          );
        }

        return prev;
      });
    },
    [],
  );

  const updatePrice = useCallback((holdingId: string, newPrice: number) => {
    setHoldings((prev) =>
      prev.map((h) => (h.id === holdingId ? { ...h, currentPrice: newPrice } : h)),
    );
  }, []);

  const deleteTransaction = useCallback((txId: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== txId));
  }, []);

  const toggleDcaItem = useCallback((itemId: string) => {
    setDcaItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, checked: !i.checked } : i)),
    );
  }, []);

  const updateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const addWatchlistItem = useCallback((item: Omit<WatchlistItem, 'id'>) => {
    const safeCode =
      item.code.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'custom';
    const id = `wl-${safeCode}-${Date.now()}`;
    setWatchlist((prev) => [{ ...item, id }, ...prev]);
  }, []);

  const updateWatchlistItem = useCallback(
    (
      id: string,
      partial: Partial<Pick<WatchlistItem, 'currentPrice' | 'targetEntryPrice'>>,
    ) => {
      setWatchlist((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...partial } : item)),
      );
    },
    [],
  );

  const removeWatchlistItem = useCallback((id: string) => {
    setWatchlist((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateKlciIndex = useCallback((nextLevel: number) => {
    setKlciIndex((prev) => ({
      ...prev,
      level: Number(nextLevel.toFixed(2)),
      asOfLabel: 'Updated Intraday',
    }));
  }, []);

  const addAnnouncement = useCallback(
    (item: Omit<CounterAnnouncement, 'id' | 'timestamp'>) => {
      const safeCode =
        item.code.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'custom';
      const id = `ann-${safeCode}-${Date.now()}`;
      setAnnouncements((prev) => [
        { ...item, id, timestamp: Date.now() },
        ...prev,
      ]);
    },
    [],
  );

  const updateResearchTarget = useCallback((target: ResearchTarget) => {
    setResearchTargets((prev) => ({
      ...prev,
      [target.code]: target,
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    setHoldings(INITIAL_HOLDINGS);
    setTransactions(INITIAL_TRANSACTIONS);
    setDcaItems(INITIAL_DCA_ITEMS);
    setSettings(INITIAL_SETTINGS);
    setWatchlist(INITIAL_WATCHLIST);
    setKlciIndex(INITIAL_KLCI_INDEX);
    setAnnouncements(INITIAL_ANNOUNCEMENTS);
    setResearchTargets(INITIAL_RESEARCH_TARGETS);
  }, []);

  return {
    holdings,
    transactions,
    dcaItems,
    settings,
    watchlist,
    klciIndex,
    announcements,
    researchTargets,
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
  };
}
