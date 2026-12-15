import type { AssetCategory } from '../types';

export function formatRM(value: number, decimals = 2): string {
  return (
    'RM ' +
    value.toLocaleString('en-MY', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

export function formatRMSigned(value: number, decimals = 0): string {
  const prefix = value >= 0 ? '+RM ' : '-RM ';
  return (
    prefix +
    Math.abs(value).toLocaleString('en-MY', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

export function formatRMCompact(val: number): string {
  if (Math.abs(val) >= 1000000) {
    return 'RM' + (val / 1000000).toFixed(2) + 'M';
  }
  if (Math.abs(val) >= 1000) {
    return 'RM' + (val / 1000).toFixed(1) + 'k';
  }
  return 'RM' + Math.round(val).toString();
}

export function formatRMInteger(val: number): string {
  return 'RM ' + Math.round(val).toLocaleString('en-MY');
}

export function formatPctSigned(pct: number, decimals = 1): string {
  const sign = pct >= 0 ? '+' : '';
  return `${sign}${pct.toFixed(decimals)}%`;
}

export function formatDateMY(ts: number): string {
  return new Intl.DateTimeFormat('en-MY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ts));
}

const CATEGORY_ENGLISH_MAP: Record<AssetCategory, string> = {
  'Teras DC & Utiliti': 'DC Core & Utilities',
  Semikonduktor: 'Semiconductors',
  'Penampan Dividen & Tunai': 'Dividend & Cash Buffer',
  'Satelit Digital': 'Digital Satellites',
};

export function getCategoryLabel(category: AssetCategory): string {
  return CATEGORY_ENGLISH_MAP[category] || category;
}
