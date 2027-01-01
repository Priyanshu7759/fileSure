// Date parsing for filing dates. Supported inputs:
//   - ISO calendar dates:            "2019-10-29"
//   - Day-first slash dates:         "29/10/2019"  (DD/MM/YYYY, Indian convention)
// Anything else, or a non-existent calendar date (e.g. 2019-02-30), is invalid.

const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_FIRST_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

export function isRealCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function toIso(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Parses a raw filing date.
 * @returns {{ valid: boolean, iso: string|null, format: 'ISO'|'DD/MM/YYYY'|null, reason: string|null }}
 */
export function parseFilingDate(raw) {
  if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
    return { valid: false, iso: null, format: null, reason: 'Filing date is missing' };
  }
  if (typeof raw !== 'string') {
    return { valid: false, iso: null, format: null, reason: 'Filing date is not a text value' };
  }

  const value = raw.trim();

  const isoMatch = ISO_PATTERN.exec(value);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isRealCalendarDate(year, month, day)) {
      return { valid: false, iso: null, format: 'ISO', reason: `"${value}" is not a real calendar date` };
    }
    return { valid: true, iso: toIso(year, month, day), format: 'ISO', reason: null };
  }

  const dayFirstMatch = DAY_FIRST_PATTERN.exec(value);
  if (dayFirstMatch) {
    const day = Number(dayFirstMatch[1]);
    const month = Number(dayFirstMatch[2]);
    const year = Number(dayFirstMatch[3]);
    if (!isRealCalendarDate(year, month, day)) {
      return { valid: false, iso: null, format: 'DD/MM/YYYY', reason: `"${value}" is not a real calendar date` };
    }
    return { valid: true, iso: toIso(year, month, day), format: 'DD/MM/YYYY', reason: null };
  }

  return { valid: false, iso: null, format: null, reason: `"${value}" is not in a supported date format (YYYY-MM-DD or DD/MM/YYYY)` };
}

/** Whole days between two ISO dates (b - a). Returns null if either is missing. */
export function daysBetween(isoA, isoB) {
  if (!isoA || !isoB) return null;
  const a = Date.UTC(...isoA.split('-').map((part, index) => (index === 1 ? Number(part) - 1 : Number(part))));
  const b = Date.UTC(...isoB.split('-').map((part, index) => (index === 1 ? Number(part) - 1 : Number(part))));
  return Math.round((b - a) / 86400000);
}
