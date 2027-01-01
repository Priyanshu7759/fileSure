// Unit normalisation and financial calculations. All processed money values are INR lakh.
//   rupees -> lakh : value / 100,000
//   lakhs  -> lakh : value as provided
//   crores -> lakh : value * 100

export const SUPPORTED_UNITS = ['rupees', 'lakhs', 'crores'];

const RUPEES_PER_LAKH = 100000;
const LAKH_PER_CRORE = 100;

export function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function roundForStorage(value) {
  // Removes binary floating-point noise (e.g. 18.400000000000002) without changing meaningful digits.
  return Math.round(value * 1e6) / 1e6;
}

/**
 * Converts a reported amount into INR lakh.
 * @returns {number|null} null when the amount or unit is unusable.
 */
export function toLakh(amount, unit) {
  if (!isFiniteNumber(amount) || !SUPPORTED_UNITS.includes(unit)) {
    return null;
  }
  if (unit === 'rupees') return roundForStorage(amount / RUPEES_PER_LAKH);
  if (unit === 'crores') return roundForStorage(amount * LAKH_PER_CRORE);
  return roundForStorage(amount);
}

/** Percentage change from previous to current. Null when not meaningful (no previous value or previous is zero). */
export function percentChange(current, previous) {
  if (!isFiniteNumber(current) || !isFiniteNumber(previous) || previous === 0) {
    return null;
  }
  return roundForStorage(((current - previous) / Math.abs(previous)) * 100);
}

/** Profit margin as a percentage of revenue. Null when revenue is missing or zero. */
export function profitMargin(profitLakh, revenueLakh) {
  if (!isFiniteNumber(profitLakh) || !isFiniteNumber(revenueLakh) || revenueLakh === 0) {
    return null;
  }
  return roundForStorage((profitLakh / revenueLakh) * 100);
}
