import { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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

    return () => {
      cancelled = true;
      unsubSettings();
      unsubHoldings();
      unsubTx();
      unsubDca();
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

  const addWatchlistItem = useCallback((item: Omit<WatchlistItem, 'id'>) => {
    const id = `wl-${item.code.replace(/[^a-zA-Z0-9_-]/g, '')}-${Date.now()}`;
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
      const id = `ann-${item.code}-${Date.now()}`;
      setAnnouncements((prev) => [
        { ...item, id, timestamp: Date.now() },
        ...prev,
      ]);
    },
    [],
  );

  const resetDemoData = useCallback(async () => {
    setHoldings(INITIAL_HOLDINGS);
    setTransactions(INITIAL_TRANSACTIONS);
    setDcaItems(INITIAL_DCA_ITEMS);
    setSettings(INITIAL_SETTINGS);
    setWatchlist(INITIAL_WATCHLIST);
    setKlciIndex(INITIAL_KLCI_INDEX);
    setAnnouncements(INITIAL_ANNOUNCEMENTS);

    if (uid) {
      setSyncing(true);
      try {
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
    resetDemoData,
  };
}
