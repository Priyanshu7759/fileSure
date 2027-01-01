import { isFiniteNumber } from './financials.js';

// One decimal by default, two when the source has them (FY 2023-24 revenue is 8.91 lakh, not 8.9).
const LAKH_FORMAT = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const RUPEE_FORMAT = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const CRORE_FORMAT = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PERCENT_FORMAT = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const INTEGER_FORMAT = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const MINUS = '\u2212';

/** "1,124.6" (no currency, no unit). Used inside tables where the unit is in the header. */
export function formatLakhNumber(value) {
  if (!isFiniteNumber(value)) return '\u2014';
  return `${value < 0 ? MINUS : ''}${LAKH_FORMAT.format(Math.abs(value))}`;
}

/** "₹1,124.6 lakh" */
export function formatLakh(value) {
  if (!isFiniteNumber(value)) return 'Not reported';
  return `\u20B9${formatLakhNumber(value)} lakh`;
}

/** "₹11.25 crore" from a lakh value. */
export function formatCrore(lakhValue) {
  if (!isFiniteNumber(lakhValue)) return 'Not reported';
  const crores = lakhValue / 100;
  return `${crores < 0 ? MINUS : ''}\u20B9${CRORE_FORMAT.format(Math.abs(crores))} crore`;
}

/** "₹1,00,000" (Indian digit grouping) from a rupee value. */
export function formatRupees(value) {
  if (!isFiniteNumber(value)) return 'Not reported';
  return `${value < 0 ? MINUS : ''}\u20B9${RUPEE_FORMAT.format(Math.abs(value))}`;
}

/** "+12.5%" / "-98.6%" / "0.0%" */
export function formatPercent(value, { signed = true } = {}) {
  if (!isFiniteNumber(value)) return 'n/a';
  const magnitude = PERCENT_FORMAT.format(Math.abs(value));
  if (value < 0) return `${MINUS}${magnitude}%`;
  return signed && value > 0 ? `+${magnitude}%` : `${magnitude}%`;
}

/** Signed lakh change: "+10.0" / "−1.7" */
export function formatSignedLakh(value) {
  if (!isFiniteNumber(value)) return 'n/a';
  const magnitude = LAKH_FORMAT.format(Math.abs(value));
  if (value < 0) return `${MINUS}${magnitude}`;
  return value > 0 ? `+${magnitude}` : magnitude;
}

export function formatInteger(value) {
  if (!isFiniteNumber(value)) return '\u2014';
  return INTEGER_FORMAT.format(value);
}

/** "30 Jun 2019" from an ISO date. */
export function formatIsoDate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Invalid date';
  const [year, month, day] = iso.split('-').map(Number);
  return DATE_FORMAT.format(new Date(Date.UTC(year, month - 1, day)));
}

export function pluralise(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}
