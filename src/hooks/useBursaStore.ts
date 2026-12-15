import { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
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
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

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

  // Sync localStorage whenever unauthenticated or as fast cache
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

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Seed & subscribe to Firestore when authenticated
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;

    let cancelled = false;
    const settingsRef = doc(db, 'users', uid, 'profile', 'settings');
    const holdingsCol = collection(db, 'users', uid, 'holdings');
    const txCol = collection(db, 'users', uid, 'transactions');
    const dcaCol = collection(db, 'users', uid, 'dcaItems');
    const watchlistCol = collection(db, 'users', uid, 'watchlist');
    const researchCol = collection(db, 'users', uid, 'researchTargets');
    const annCol = collection(db, 'users', uid, 'announcements');
    const klciRef = doc(db, 'users', uid, 'market', 'klci');

    async function ensureSeeded() {
      if (!uid) return;
      try {
        const snap = await getDoc(settingsRef);
        if (!snap.exists()) {
          setSyncing(true);
          const batch = writeBatch(db);
          batch.set(settingsRef, {
            ownerId: uid,
            circuitBreakerPct: settings.circuitBreakerPct,
            defaultCutLossPct: settings.defaultCutLossPct,
            profitLockPct: settings.profitLockPct,
            cashReserve: settings.cashReserve,
            marketOpen: settings.marketOpen,
            updatedAt: serverTimestamp(),
          });

          holdings.forEach((h) => {
            batch.set(doc(holdingsCol, h.id), {
              ownerId: uid,
              code: h.code,
              name: h.name,
              category: h.category,
              units: h.units,
              buyPrice: h.buyPrice,
              currentPrice: h.currentPrice,
              cutLossPct: h.cutLossPct,
              updatedAt: serverTimestamp(),
            });
          });

          transactions.slice(0, 10).forEach((tx) => {
            batch.set(doc(txCol, tx.id), {
              ownerId: uid,
              type: tx.type,
              code: tx.code,
              name: tx.name,
              category: tx.category,
              price: tx.price,
              units: tx.units,
              total: tx.total,
              cutLossLimitPrice: tx.cutLossLimitPrice,
              createdAt: serverTimestamp(),
            });
          });

          dcaItems.forEach((item) => {
            batch.set(doc(dcaCol, item.id), {
              ownerId: uid,
              month: item.month,
              code: item.code,
              name: item.name,
              targetAmount: item.targetAmount,
              checked: item.checked,
              order: item.order,
              updatedAt: serverTimestamp(),
            });
          });

          watchlist.forEach((item) => {
            batch.set(doc(watchlistCol, item.id), {
              ownerId: uid,
              code: item.code.slice(0, 16),
              ticker: item.ticker.slice(0, 24),
              name: item.name.slice(0, 80),
              board: item.board,
              group: item.group,
              focus: item.focus.slice(0, 160),
              category: item.category,
              currentPrice: item.currentPrice,
              dayChangePct: item.dayChangePct,
              targetEntryPrice: item.targetEntryPrice,
              cutLossPct: item.cutLossPct,
              updatedAt: serverTimestamp(),
            });
          });

          batch.set(klciRef, {
            ownerId: uid,
            symbol: klciIndex.symbol.slice(0, 16),
            name: klciIndex.name.slice(0, 80),
            level: klciIndex.level,
            prevClose: klciIndex.prevClose,
            asOfLabel: klciIndex.asOfLabel.slice(0, 60),
            updatedAt: serverTimestamp(),
          });

          await batch.commit();
          if (!cancelled) setSyncing(false);
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        } catch (wrapped) {
          if (!cancelled) setFatalError(wrapped as Error);
        }
      }
    }

    void ensureSeeded();

    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setSettings({
            circuitBreakerPct: Number(d.circuitBreakerPct),
            defaultCutLossPct: Number(d.defaultCutLossPct),
            profitLockPct: Number(d.profitLockPct),
            cashReserve: Number(d.cashReserve),
            marketOpen: Boolean(d.marketOpen),
          });
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}/profile/settings`);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      },
    );

    const holdingsQuery = query(
      holdingsCol,
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubHoldings = onSnapshot(
      holdingsQuery,
      (snap) => {
        if (!snap.empty) {
          const next: Holding[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              code: String(d.code),
              name: String(d.name),
              category: d.category as AssetCategory,
              units: Number(d.units),
              buyPrice: Number(d.buyPrice),
              currentPrice: Number(d.currentPrice),
              cutLossPct: Number(d.cutLossPct),
            };
          });
          setHoldings(next);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/holdings`);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      },
    );

    const txQuery = query(
      txCol,
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const next: TransactionRecord[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const ts =
              d.createdAt instanceof Timestamp
                ? d.createdAt.toMillis()
                : Date.now();
            return {
              id: docSnap.id,
              type: d.type as TransactionType,
              code: String(d.code),
              name: String(d.name),
              category: d.category as AssetCategory,
              price: Number(d.price),
              units: Number(d.units),
              total: Number(d.total),
              cutLossLimitPrice: Number(d.cutLossLimitPrice),
              timestamp: ts,
            };
          })
          .sort((a, b) => b.timestamp - a.timestamp);
        if (next.length > 0) {
          setTransactions(next);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      },
    );

    const dcaQuery = query(
      dcaCol,
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubDca = onSnapshot(
      dcaQuery,
      (snap) => {
        if (!snap.empty) {
          const next: DcaItem[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              month: d.month as DcaItem['month'],
              code: String(d.code ?? ''),
              name: String(d.name),
              targetAmount: Number(d.targetAmount),
              checked: Boolean(d.checked),
              order: Number(d.order),
            };
          });
          setDcaItems(next);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/dcaItems`);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      },
    );

    const watchlistQuery = query(
      watchlistCol,
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubWatchlist = onSnapshot(
      watchlistQuery,
      (snap) => {
        if (!snap.empty) {
          const next: WatchlistItem[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              code: String(d.code),
              ticker: String(d.ticker),
              name: String(d.name),
              board: d.board as WatchlistItem['board'],
              group: d.group as WatchlistItem['group'],
              focus: String(d.focus),
              category: d.category as AssetCategory,
              currentPrice: Number(d.currentPrice),
              dayChangePct: Number(d.dayChangePct),
              targetEntryPrice: Number(d.targetEntryPrice),
              cutLossPct: Number(d.cutLossPct),
            };
          });
          setWatchlist(next);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/watchlist`);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      },
    );

    const researchQuery = query(
      researchCol,
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubResearch = onSnapshot(
      researchQuery,
      (snap) => {
        const overrides: Record<string, ResearchTarget> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const code = String(d.code);
          overrides[code] = {
            code,
            researchHouse: String(d.researchHouse),
            targetPrice:
              d.targetPrice === null || d.targetPrice === undefined
                ? null
                : Number(d.targetPrice),
            call: d.call as ResearchTarget['call'],
            ...(typeof d.note === 'string' && d.note.length > 0
              ? { note: d.note }
              : {}),
          };
        });
        setResearchTargets({ ...INITIAL_RESEARCH_TARGETS, ...overrides });
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/researchTargets`);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      },
    );

    const annQuery = query(
      annCol,
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubAnn = onSnapshot(
      annQuery,
      (snap) => {
        const cloudItems: CounterAnnouncement[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const ts =
            d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
          return {
            id: docSnap.id,
            code: String(d.code),
            ticker: String(d.ticker),
            name: String(d.name),
            category: d.category as CounterAnnouncement['category'],
            dateLabel: String(d.dateLabel),
            timestamp: ts,
            headline: String(d.headline),
            summary: String(d.summary),
            source: String(d.source),
            impact: d.impact as CounterAnnouncement['impact'],
          };
        });
        const merged = new Map<string, CounterAnnouncement>();
        INITIAL_ANNOUNCEMENTS.forEach((a) => merged.set(a.id, a));
        cloudItems.forEach((a) => merged.set(a.id, a));
        setAnnouncements(
          Array.from(merged.values()).sort((a, b) => b.timestamp - a.timestamp),
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/announcements`);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      },
    );

    const unsubKlci = onSnapshot(
      klciRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setKlciIndex({
            symbol: String(d.symbol),
            name: String(d.name),
            level: Number(d.level),
            prevClose: Number(d.prevClose),
            asOfLabel: String(d.asOfLabel),
          });
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}/market/klci`);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      },
    );

    return () => {
      cancelled = true;
      unsubSettings();
      unsubHoldings();
      unsubTx();
      unsubDca();
      unsubWatchlist();
      unsubResearch();
      unsubAnn();
      unsubKlci();
    };
  }, [authReady, uid]);

  const submitTransaction = useCallback(
    async (payload: {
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

      // Compute updated holding
      const existing = holdings.find((h) => h.code === payload.code);
      let nextHolding: Holding | null = null;
      let removedHoldingId: string | null = null;

      if (payload.type === 'beli') {
        if (existing) {
          const prevCost = existing.units * existing.buyPrice;
          const addCost = payload.units * payload.price;
          const newUnits = existing.units + payload.units;
          const weightedBuy = Number(((prevCost + addCost) / newUnits).toFixed(4));
          nextHolding = {
            ...existing,
            units: newUnits,
            buyPrice: weightedBuy,
            currentPrice: payload.price,
          };
        } else {
          nextHolding = {
            id: `holding-${payload.code}`,
            code: payload.code,
            name: payload.name,
            category: payload.category,
            units: payload.units,
            buyPrice: payload.price,
            currentPrice: payload.price,
            cutLossPct: payload.cutLossPct,
          };
        }
      } else if (existing) {
        const remainingUnits = existing.units - payload.units;
        if (remainingUnits <= 0) {
          removedHoldingId = existing.id;
        } else {
          nextHolding = {
            ...existing,
            units: remainingUnits,
            currentPrice: payload.price,
          };
        }
      }

      // Optimistic local state update
      setTransactions((prev) => [newTx, ...prev]);
      if (removedHoldingId) {
        setHoldings((prev) => prev.filter((h) => h.id !== removedHoldingId));
      } else if (nextHolding) {
        setHoldings((prev) => {
          const idx = prev.findIndex((h) => h.id === nextHolding!.id);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = nextHolding!;
            return copy;
          }
          return [...prev, nextHolding!];
        });
      }

      if (uid) {
        setSyncing(true);
        try {
          await setDoc(doc(db, 'users', uid, 'transactions', txId), {
            ownerId: uid,
            type: newTx.type,
            code: newTx.code,
            name: newTx.name,
            category: newTx.category,
            price: newTx.price,
            units: newTx.units,
            total: newTx.total,
            cutLossLimitPrice: newTx.cutLossLimitPrice,
            createdAt: serverTimestamp(),
          });

          if (removedHoldingId) {
            await deleteDoc(doc(db, 'users', uid, 'holdings', removedHoldingId));
          } else if (nextHolding) {
            const holdingRef = doc(db, 'users', uid, 'holdings', nextHolding.id);
            if (existing) {
              await updateDoc(holdingRef, {
                name: nextHolding.name,
                category: nextHolding.category,
                units: nextHolding.units,
                buyPrice: nextHolding.buyPrice,
                currentPrice: nextHolding.currentPrice,
                cutLossPct: nextHolding.cutLossPct,
                updatedAt: serverTimestamp(),
              });
            } else {
              await setDoc(holdingRef, {
                ownerId: uid,
                code: nextHolding.code,
                name: nextHolding.name,
                category: nextHolding.category,
                units: nextHolding.units,
                buyPrice: nextHolding.buyPrice,
                currentPrice: nextHolding.currentPrice,
                cutLossPct: nextHolding.cutLossPct,
                updatedAt: serverTimestamp(),
              });
            }
          }
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}/transactions`);
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [holdings, uid],
  );

  const updatePrice = useCallback(
    async (holdingId: string, newPrice: number) => {
      setHoldings((prev) =>
        prev.map((h) => (h.id === holdingId ? { ...h, currentPrice: newPrice } : h)),
      );
      if (uid) {
        setSyncing(true);
        try {
          await updateDoc(doc(db, 'users', uid, 'holdings', holdingId), {
            currentPrice: newPrice,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `users/${uid}/holdings/${holdingId}`,
            );
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [uid],
  );

  const deleteTransaction = useCallback(
    async (txId: string) => {
      setTransactions((prev) => prev.filter((t) => t.id !== txId));
      if (uid) {
        setSyncing(true);
        try {
          await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.DELETE,
              `users/${uid}/transactions/${txId}`,
            );
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [uid],
  );

  const toggleDcaItem = useCallback(
    async (itemId: string) => {
      const target = dcaItems.find((i) => i.id === itemId);
      if (!target) return;
      const nextChecked = !target.checked;

      setDcaItems((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, checked: nextChecked } : i)),
      );

      if (uid) {
        setSyncing(true);
        try {
          await updateDoc(doc(db, 'users', uid, 'dcaItems', itemId), {
            checked: nextChecked,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `users/${uid}/dcaItems/${itemId}`,
            );
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [dcaItems, uid],
  );

  const updateSettings = useCallback(
    async (partial: Partial<UserSettings>) => {
      const merged = { ...settings, ...partial };
      setSettings(merged);
      if (uid) {
        setSyncing(true);
        try {
          await updateDoc(doc(db, 'users', uid, 'profile', 'settings'), {
            ...partial,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `users/${uid}/profile/settings`,
            );
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [settings, uid],
  );

  const addWatchlistItem = useCallback(
    async (item: Omit<WatchlistItem, 'id'>) => {
      const safeCode =
        item.code.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'custom';
      const id = `wl-${safeCode}-${Date.now()}`;
      const normalized: WatchlistItem = {
        ...item,
        id,
        code: (item.code.trim() || safeCode).slice(0, 16),
        ticker: (item.ticker.trim() || safeCode).slice(0, 24),
        name: (item.name.trim() || safeCode).slice(0, 80),
        focus: (item.focus.trim() || 'M&E / KLCI Watchlist').slice(0, 160),
        dayChangePct: Math.max(-100, Math.min(1000, item.dayChangePct)),
        cutLossPct: Math.max(-50, Math.min(-1, item.cutLossPct)),
      };
      setWatchlist((prev) => [normalized, ...prev]);

      if (uid) {
        setSyncing(true);
        try {
          await setDoc(doc(db, 'users', uid, 'watchlist', id), {
            ownerId: uid,
            code: normalized.code,
            ticker: normalized.ticker,
            name: normalized.name,
            board: normalized.board,
            group: normalized.group,
            focus: normalized.focus,
            category: normalized.category,
            currentPrice: normalized.currentPrice,
            dayChangePct: normalized.dayChangePct,
            targetEntryPrice: normalized.targetEntryPrice,
            cutLossPct: normalized.cutLossPct,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.CREATE,
              `users/${uid}/watchlist/${id}`,
            );
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [uid],
  );

  const updateWatchlistItem = useCallback(
    async (
      id: string,
      partial: Partial<Pick<WatchlistItem, 'currentPrice' | 'targetEntryPrice'>>,
    ) => {
      const existingItem = watchlist.find((item) => item.id === id);
      setWatchlist((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...partial } : item)),
      );

      if (uid) {
        setSyncing(true);
        try {
          const wlRef = doc(db, 'users', uid, 'watchlist', id);
          const snap = await getDoc(wlRef);
          if (snap.exists()) {
            await updateDoc(wlRef, {
              ...partial,
              updatedAt: serverTimestamp(),
            });
          } else if (existingItem) {
            const merged = { ...existingItem, ...partial };
            await setDoc(wlRef, {
              ownerId: uid,
              code: merged.code.slice(0, 16),
              ticker: merged.ticker.slice(0, 24),
              name: merged.name.slice(0, 80),
              board: merged.board,
              group: merged.group,
              focus: merged.focus.slice(0, 160),
              category: merged.category,
              currentPrice: merged.currentPrice,
              dayChangePct: merged.dayChangePct,
              targetEntryPrice: merged.targetEntryPrice,
              cutLossPct: merged.cutLossPct,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `users/${uid}/watchlist/${id}`,
            );
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [uid, watchlist],
  );

  const removeWatchlistItem = useCallback(
    async (id: string) => {
      setWatchlist((prev) => prev.filter((item) => item.id !== id));
      if (uid) {
        setSyncing(true);
        try {
          await deleteDoc(doc(db, 'users', uid, 'watchlist', id));
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.DELETE,
              `users/${uid}/watchlist/${id}`,
            );
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [uid],
  );

  const updateKlciIndex = useCallback(
    async (nextLevel: number) => {
      const rounded = Number(nextLevel.toFixed(2));
      const nextAsOf = 'Updated Intraday';
      setKlciIndex((prev) => ({
        ...prev,
        level: rounded,
        asOfLabel: nextAsOf,
      }));

      if (uid) {
        setSyncing(true);
        try {
          const klciRef = doc(db, 'users', uid, 'market', 'klci');
          const snap = await getDoc(klciRef);
          if (snap.exists()) {
            await updateDoc(klciRef, {
              level: rounded,
              asOfLabel: nextAsOf,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(klciRef, {
              ownerId: uid,
              symbol: klciIndex.symbol.slice(0, 16),
              name: klciIndex.name.slice(0, 80),
              level: rounded,
              prevClose: klciIndex.prevClose,
              asOfLabel: nextAsOf,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `users/${uid}/market/klci`,
            );
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [klciIndex.name, klciIndex.prevClose, klciIndex.symbol, uid],
  );

  const addAnnouncement = useCallback(
    async (item: Omit<CounterAnnouncement, 'id' | 'timestamp'>) => {
      const safeCode =
        item.code.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'custom';
      const id = `ann-${safeCode}-${Date.now()}`;
      const normalized: CounterAnnouncement = {
        ...item,
        id,
        code: (item.code.trim() || safeCode).slice(0, 16),
        ticker: (item.ticker.trim() || safeCode).slice(0, 24),
        name: (item.name.trim() || safeCode).slice(0, 80),
        dateLabel: (item.dateLabel.trim() || 'Today').slice(0, 32),
        headline: item.headline.trim().slice(0, 200),
        summary: item.summary.trim().slice(0, 600),
        source: (item.source.trim() || 'User Note').slice(0, 80),
        timestamp: Date.now(),
      };
      setAnnouncements((prev) => [normalized, ...prev]);

      if (uid) {
        setSyncing(true);
        try {
          await setDoc(doc(db, 'users', uid, 'announcements', id), {
            ownerId: uid,
            code: normalized.code,
            ticker: normalized.ticker,
            name: normalized.name,
            category: normalized.category,
            dateLabel: normalized.dateLabel,
            headline: normalized.headline,
            summary: normalized.summary,
            source: normalized.source,
            impact: normalized.impact,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.CREATE,
              `users/${uid}/announcements/${id}`,
            );
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [uid],
  );

  const updateResearchTarget = useCallback(
    async (target: ResearchTarget) => {
      const normalized: ResearchTarget = {
        code: target.code.trim().slice(0, 16),
        researchHouse:
          target.researchHouse.trim().slice(0, 80) || 'Custom Research',
        targetPrice:
          target.targetPrice !== null &&
          target.targetPrice > 0 &&
          target.targetPrice <= 1000000
            ? target.targetPrice
            : null,
        call: target.call,
        ...(target.note && target.note.trim().length > 0
          ? { note: target.note.trim().slice(0, 200) }
          : {}),
      };
      setResearchTargets((prev) => ({
        ...prev,
        [normalized.code]: normalized,
      }));

      if (uid) {
        setSyncing(true);
        const targetId =
          normalized.code.replace(/[^a-zA-Z0-9_-]/g, '') || 'custom';
        const targetRef = doc(db, 'users', uid, 'researchTargets', targetId);
        try {
          const snap = await getDoc(targetRef);
          if (snap.exists()) {
            await updateDoc(targetRef, {
              researchHouse: normalized.researchHouse,
              targetPrice: normalized.targetPrice,
              call: normalized.call,
              note: normalized.note ?? '',
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(targetRef, {
              ownerId: uid,
              code: normalized.code,
              researchHouse: normalized.researchHouse,
              targetPrice: normalized.targetPrice,
              call: normalized.call,
              note: normalized.note ?? '',
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.WRITE,
              `users/${uid}/researchTargets/${targetId}`,
            );
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
        } finally {
          setSyncing(false);
        }
      }
    },
    [uid],
  );

  const resetDemoData = useCallback(async () => {
    setHoldings(INITIAL_HOLDINGS);
    setTransactions(INITIAL_TRANSACTIONS);
    setDcaItems(INITIAL_DCA_ITEMS);
    setSettings(INITIAL_SETTINGS);
    setWatchlist(INITIAL_WATCHLIST);
    setKlciIndex(INITIAL_KLCI_INDEX);
    setAnnouncements(INITIAL_ANNOUNCEMENTS);
    setResearchTargets(INITIAL_RESEARCH_TARGETS);

    if (uid) {
      setSyncing(true);
      try {
        const [researchSnap, annSnap, watchlistSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'users', uid, 'researchTargets'),
              where('ownerId', '==', uid),
              limit(100),
            ),
          ),
          getDocs(
            query(
              collection(db, 'users', uid, 'announcements'),
              where('ownerId', '==', uid),
              limit(100),
            ),
          ),
          getDocs(
            query(
              collection(db, 'users', uid, 'watchlist'),
              where('ownerId', '==', uid),
              limit(100),
            ),
          ),
        ]);

        const batch = writeBatch(db);
        // Remove extra holdings not in initial
        holdings.forEach((h) => {
          if (!INITIAL_HOLDINGS.some((ih) => ih.id === h.id)) {
            batch.delete(doc(db, 'users', uid, 'holdings', h.id));
          }
        });
        INITIAL_HOLDINGS.forEach((h) => {
          batch.set(doc(db, 'users', uid, 'holdings', h.id), {
            ownerId: uid,
            code: h.code,
            name: h.name,
            category: h.category,
            units: h.units,
            buyPrice: h.buyPrice,
            currentPrice: h.currentPrice,
            cutLossPct: h.cutLossPct,
            updatedAt: serverTimestamp(),
          });
        });
        INITIAL_DCA_ITEMS.forEach((item) => {
          batch.set(doc(db, 'users', uid, 'dcaItems', item.id), {
            ownerId: uid,
            month: item.month,
            code: item.code,
            name: item.name,
            targetAmount: item.targetAmount,
            checked: item.checked,
            order: item.order,
            updatedAt: serverTimestamp(),
          });
        });
        watchlistSnap.docs.forEach((docSnap) => {
          if (!INITIAL_WATCHLIST.some((iw) => iw.id === docSnap.id)) {
            batch.delete(docSnap.ref);
          }
        });
        INITIAL_WATCHLIST.forEach((item) => {
          batch.set(doc(db, 'users', uid, 'watchlist', item.id), {
            ownerId: uid,
            code: item.code,
            ticker: item.ticker,
            name: item.name,
            board: item.board,
            group: item.group,
            focus: item.focus,
            category: item.category,
            currentPrice: item.currentPrice,
            dayChangePct: item.dayChangePct,
            targetEntryPrice: item.targetEntryPrice,
            cutLossPct: item.cutLossPct,
            updatedAt: serverTimestamp(),
          });
        });
        researchSnap.docs.forEach((docSnap) => {
          batch.delete(docSnap.ref);
        });
        annSnap.docs.forEach((docSnap) => {
          batch.delete(docSnap.ref);
        });
        batch.set(doc(db, 'users', uid, 'market', 'klci'), {
          ownerId: uid,
          symbol: INITIAL_KLCI_INDEX.symbol,
          name: INITIAL_KLCI_INDEX.name,
          level: INITIAL_KLCI_INDEX.level,
          prevClose: INITIAL_KLCI_INDEX.prevClose,
          asOfLabel: INITIAL_KLCI_INDEX.asOfLabel,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', uid, 'profile', 'settings'), {
          ownerId: uid,
          ...INITIAL_SETTINGS,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      } finally {
        setSyncing(false);
      }
    }
  }, [holdings, uid]);

  return {
    user,
    authReady: authReady,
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
    signIn: signInWithGoogle,
    signOut: signOutUser,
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
