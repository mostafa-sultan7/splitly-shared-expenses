/**
 * Money helpers. Amounts are stored as integers in the currency's minor unit
 * (e.g. cents) so that sums and differences are exact.
 */

export interface Currency {
  code: string;
  name: string;
  symbol: string;
  decimals: number;
}

export const CURRENCIES: readonly Currency[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', decimals: 2 },
  { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2 },
  { code: 'GBP', name: 'British Pound', symbol: '£', decimals: 2 },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£', decimals: 2 },
  { code: 'SAR', name: 'Saudi Riyal', symbol: 'SAR', decimals: 2 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED', decimals: 2 },
  { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'KWD', decimals: 3 },
  { code: 'QAR', name: 'Qatari Riyal', symbol: 'QAR', decimals: 2 },
  { code: 'JOD', name: 'Jordanian Dinar', symbol: 'JOD', decimals: 3 },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'MAD', decimals: 2 },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺', decimals: 2 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', decimals: 2 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', decimals: 0 },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', decimals: 2 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$', decimals: 2 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', decimals: 2 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', decimals: 2 },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', decimals: 2 },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦', decimals: 2 },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: 'Rs', decimals: 2 },
] as const;

export const DEFAULT_CURRENCY = 'USD';

export function getCurrency(code: string): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? { code, name: code, symbol: code, decimals: 2 };
}

/**
 * Parses user input like "1,234.5" into minor units. Returns null when the
 * input is not a valid non-negative amount with at most `decimals` places.
 */
export function parseAmount(input: string, decimals = 2): number | null {
  const cleaned = input.trim().replace(/[\s,]/g, '');
  if (cleaned === '') return null;
  const pattern = decimals > 0 ? new RegExp(`^\\d+(\\.\\d{0,${decimals}})?$|^\\.\\d{1,${decimals}}$`) : /^\d+$/;
  if (!pattern.test(cleaned)) return null;
  const [whole = '0', frac = ''] = cleaned.split('.');
  const fracPadded = (frac + '0'.repeat(decimals)).slice(0, decimals);
  const value = Number(whole || '0') * 10 ** decimals + Number(fracPadded || '0');
  return Number.isSafeInteger(value) ? value : null;
}

/** Converts minor units to a plain decimal string suitable for an input field. */
export function toInputString(minor: number, decimals = 2): string {
  if (decimals === 0) return String(minor);
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 10 ** decimals);
  const frac = String(abs % 10 ** decimals).padStart(decimals, '0').replace(/0+$/, '');
  return `${sign}${whole}${frac ? '.' + frac : ''}`;
}

/** Formats minor units for display, e.g. 123456 USD -> "$1,234.56". */
export function formatMoney(minor: number, currencyCode: string, opts: { signed?: boolean; compact?: boolean } = {}): string {
  const cur = getCurrency(currencyCode);
  const major = minor / 10 ** cur.decimals;
  const abs = Math.abs(major);
  let body: string;
  if (opts.compact && abs >= 10_000) {
    const units: [number, string][] = [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
    const [div, suffix] = units.find(([d]) => abs >= d) ?? [1, ''];
    body = `${trimZeros((abs / div).toFixed(1))}${suffix}`;
  } else {
    body = groupThousands(abs.toFixed(cur.decimals));
  }
  const sign = major < 0 ? '−' : opts.signed && major > 0 ? '+' : '';
  const symbol = cur.symbol.length > 1 && /^[A-Z]+$/.test(cur.symbol) ? `${cur.symbol} ` : cur.symbol;
  return `${sign}${symbol}${body}`;
}

function trimZeros(s: string): string {
  return s.replace(/\.0$/, '');
}

function groupThousands(fixed: string): string {
  const [whole = '0', frac] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac ? `${grouped}.${frac}` : grouped;
}

/** Sum of integer amounts. */
export function sum(values: readonly number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/**
 * Splits `total` minor units into `parts` integer shares that add up exactly
 * to `total`. The leftover units go to the first shares (largest remainder).
 */
export function splitEvenly(total: number, parts: number): number[] {
  if (parts <= 0) return [];
  const base = Math.trunc(total / parts);
  let remainder = total - base * parts;
  const step = remainder >= 0 ? 1 : -1;
  return Array.from({ length: parts }, () => {
    if (remainder !== 0) {
      remainder -= step;
      return base + step;
    }
    return base;
  });
}

/**
 * Allocates `total` proportionally to `weights` using the largest remainder
 * method so the result sums exactly to `total`.
 */
export function allocateByWeights(total: number, weights: readonly number[]): number[] {
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weights.length === 0) return [];
  if (weightSum <= 0) return splitEvenly(total, weights.length);
  const raw = weights.map((w) => (total * w) / weightSum);
  const floored = raw.map((r) => Math.floor(r));
  let leftover = total - floored.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; leftover > 0 && k < order.length; k++, leftover--) {
    floored[order[k]!.i]! += 1;
  }
  return floored;
}

/** Percentage helper that never divides by zero. Returns 0..∞ (not clamped). */
export function ratio(part: number, whole: number): number {
  if (!whole) return 0;
  return part / whole;
}

export function formatPercent(value: number, fractionDigits = 0): string {
  if (!Number.isFinite(value)) return '0%';
  return `${(value * 100).toFixed(fractionDigits)}%`;
}
