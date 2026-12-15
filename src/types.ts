export type AssetCategory =
  | 'Teras DC & Utiliti'
  | 'Semikonduktor'
  | 'Penampan Dividen & Tunai'
  | 'Satelit Digital';

export type NavTab = 'portfolio' | 'watchlist' | 'dca' | 'simulasi' | 'tetapan';

export type DcaMonth = 'jan' | 'feb' | 'mac';

export type TransactionType = 'beli' | 'jual';

export type WatchlistGroup = 'me' | 'klci';

export interface Holding {
  id: string;
  code: string;
  name: string;
  category: AssetCategory;
  units: number;
  buyPrice: number;
  currentPrice: number;
  cutLossPct: number; // e.g. -12, -10, -8
}

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  code: string;
  name: string;
  category: AssetCategory;
  price: number;
  units: number;
  total: number;
  cutLossLimitPrice: number;
  timestamp: number;
}

export interface DcaItem {
  id: string;
  month: DcaMonth;
  code: string;
  name: string;
  targetAmount: number;
  checked: boolean;
  order: number;
}

export interface WatchlistItem {
  id: string;
  code: string;
  ticker: string;
  name: string;
  board: 'Main Market' | 'ACE Market';
  group: WatchlistGroup;
  focus: string;
  category: AssetCategory;
  currentPrice: number;
  dayChangePct: number;
  targetEntryPrice: number;
  cutLossPct: number;
}

export interface KlciIndexInfo {
  symbol: string;
  name: string;
  level: number;
  prevClose: number;
  asOfLabel: string;
}

export interface UserSettings {
  circuitBreakerPct: number;
  defaultCutLossPct: number;
  profitLockPct: number;
  cashReserve: number;
  marketOpen: boolean;
}

export interface StockCatalogItem {
  code: string;
  name: string;
  defaultPrice: number;
  category: AssetCategory;
  defaultCutLossPct: number;
}

export type AnnouncementCategory =
  | 'Contract Win'
  | 'Earnings'
  | 'Dividend'
  | 'Corporate'
  | 'Regulatory';

export interface CounterAnnouncement {
  id: string;
  code: string;
  ticker: string;
  name: string;
  category: AnnouncementCategory;
  dateLabel: string;
  timestamp: number;
  headline: string;
  summary: string;
  source: string;
  impact: 'positive' | 'neutral' | 'alert';
}

export type ResearchCall =
  | 'Buy'
  | 'Outperform'
  | 'Add'
  | 'Market Perform'
  | 'Hold'
  | 'Under Review'
  | 'Unrated';

export interface ResearchTarget {
  code: string;
  researchHouse: string;
  targetPrice: number | null;
  call: ResearchCall;
  note?: string;
}
