// Indian fiscal years are written "YYYY-YY", e.g. "2021-22" (1 April 2021 to 31 March 2022).

const FISCAL_YEAR_PATTERN = /^(\d{4})-(\d{2})$/;

/**
 * Parses a fiscal year label.
 * @returns {{ valid: boolean, startYear: number|null, label: string|null, reason: string|null }}
 */
export function parseFiscalYear(raw) {
  if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
    return { valid: false, startYear: null, label: null, reason: 'Financial year is missing' };
  }
  if (typeof raw !== 'string') {
    return { valid: false, startYear: null, label: null, reason: 'Financial year is not a text value' };
  }
  const value = raw.trim();
  const match = FISCAL_YEAR_PATTERN.exec(value);
  if (!match) {
    return { valid: false, startYear: null, label: null, reason: `"${value}" is not in the YYYY-YY format` };
  }
  const startYear = Number(match[1]);
  const endSuffix = Number(match[2]);
  if ((startYear + 1) % 100 !== endSuffix) {
    return { valid: false, startYear: null, label: null, reason: `"${value}" does not span consecutive years` };
  }
  return { valid: true, startYear, label: fiscalYearLabel(startYear), reason: null };
}

export function fiscalYearLabel(startYear) {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

/** Every fiscal year label from startYear to endYear inclusive (both are start years). */
export function fiscalYearRange(startYear, endYear) {
  const labels = [];
  for (let year = startYear; year <= endYear; year += 1) {
    labels.push(fiscalYearLabel(year));
  }
  return labels;
}
