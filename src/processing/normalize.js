// Converts one raw filing into a normalised record. The raw object is kept untouched on `raw`
// so the original filing is always available for display and audit.

import { parseFilingDate } from '../utils/dates.js';
import { parseFiscalYear } from '../utils/fiscalYear.js';
import { SUPPORTED_UNITS, toLakh } from '../utils/financials.js';
import { formatCrore, formatInteger, formatLakh, formatRupees } from '../utils/format.js';
import {
  SEVERITY,
  isMissingValue,
  makeFinding,
  validateDateField,
  validateFinancialValues,
  validateFiscalYearField,
  validateKnownForm,
  validateMagnitude,
  validateRecordShape,
  validateRequiredFields,
  validateUnit,
} from './validation.js';

/** Deterministic JSON string with sorted keys, used to compare filing content. */
export function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function createMalformedRecord(index, findings) {
  return {
    index,
    id: null,
    form: null,
    isAccounts: false,
    filedRaw: null,
    filedIso: null,
    dateFormat: null,
    dateValid: false,
    financialYear: null,
    fyStartYear: null,
    unit: null,
    revenueRaw: null,
    profitRaw: null,
    revenueLakh: null,
    profitLakh: null,
    valuesUsable: false,
    note: null,
    isRevised: false,
    signature: `malformed-${index}`,
    findings,
    raw: null,
    malformed: true,
    role: 'invalid',
    usedInTrend: false,
    excluded: true,
    exclusionReason: 'Record is not a valid filing object',
  };
}

/**
 * @param {unknown} raw  one entry from the "filings" array
 * @param {number} index position in the array (0-based)
 */
export function normalizeFiling(raw, index) {
  const shapeFindings = validateRecordShape(raw, index);
  if (shapeFindings.length > 0) {
    return createMalformedRecord(index, shapeFindings);
  }

  const rawId = typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id.trim() : null;
  const label = rawId ?? `position ${index + 1}`;
  const findings = [];

  if (!rawId) {
    findings.push(
      makeFinding({
        code: 'MISSING_FILING_ID',
        severity: SEVERITY.HIGH,
        title: `Filing at position ${index + 1} has no filing ID`,
        explanation: 'Without an ID the filing cannot be traced to its source document or checked for duplicates.',
        sourceIds: [],
        detectionRule: 'Every filing must carry a non-empty "id".',
        verificationAction: 'Add the MCA SRN or filing reference from the source document.',
      }),
    );
  }

  findings.push(...validateKnownForm(raw, label));
  findings.push(...validateRequiredFields(raw, rawId));
  findings.push(...validateUnit(raw, label));
  findings.push(...validateFinancialValues(raw, label));
  findings.push(...validateFiscalYearField(raw, label, parseFiscalYear));

  const dateCheck = validateDateField(raw, label, parseFilingDate);
  findings.push(...dateCheck.findings);

  const isAccounts = raw.form === 'Accounts';
  const fiscalYear = isAccounts && !isMissingValue(raw.financial_year)
    ? parseFiscalYear(raw.financial_year)
    : { valid: false, startYear: null, label: null };

  const unitIsSupported = isAccounts && SUPPORTED_UNITS.includes(raw.unit);
  const revenueLakh = isAccounts && unitIsSupported ? toLakh(raw.revenue, raw.unit) : null;
  const profitLakh = isAccounts && unitIsSupported ? toLakh(raw.profit, raw.unit) : null;
  const valuesUsable = isAccounts && fiscalYear.valid && revenueLakh !== null && profitLakh !== null;

  const record = {
    index,
    id: rawId,
    form: typeof raw.form === 'string' ? raw.form : null,
    isAccounts,
    filedRaw: raw.filed ?? null,
    filedIso: dateCheck.parsed.iso,
    dateFormat: dateCheck.parsed.format,
    dateValid: dateCheck.parsed.valid,
    financialYear: fiscalYear.valid ? fiscalYear.label : null,
    fyStartYear: fiscalYear.valid ? fiscalYear.startYear : null,
    unit: isAccounts && typeof raw.unit === 'string' ? raw.unit : null,
    revenueRaw: isAccounts ? raw.revenue ?? null : null,
    profitRaw: isAccounts ? raw.profit ?? null : null,
    revenueLakh,
    profitLakh,
    valuesUsable,
    note: typeof raw.note === 'string' ? raw.note : null,
    isRevised: typeof raw.note === 'string' && /revis/i.test(raw.note),
    signature: stableStringify({ ...raw, filed: dateCheck.parsed.iso ?? raw.filed }),
    findings: [],
    raw,
    malformed: false,
    role: 'recorded',
    usedInTrend: false,
    excluded: false,
    exclusionReason: null,
  };

  record.findings = [...findings, ...validateMagnitude(record)];
  return record;
}

/** Short human-readable summary of a filing's key content, shown in tables. */
export function describeFiling(record) {
  const raw = record.raw ?? {};
  switch (record.form) {
    case 'Accounts':
      if (!record.valuesUsable) return 'Figures not usable; see data quality';
      return `Revenue ${formatLakh(record.revenueLakh)} \u00B7 Profit ${formatLakh(record.profitLakh)}`;
    case 'Incorporation':
      return `Share capital ${formatRupees(raw.capital_inr)}`;
    case 'Annual return':
      return `Shareholders: ${formatInteger(raw.shareholders)}`;
    case 'Share allotment':
      return `${formatInteger(raw.shares)} shares \u00B7 ${formatLakh(raw.raised_inr / 100000)} raised`;
    case 'Loan registered':
    case 'Loan repaid':
      return `${raw.lender ?? 'Lender not stated'} \u00B7 ${formatCrore(raw.amount_inr / 100000)}`;
    case 'Director joined':
    case 'Director left':
      return `${raw.name ?? 'Name not stated'}`;
    default:
      return 'Form not recognised; kept as recorded';
  }
}

export function describeReportedFigures(record) {
  if (!record.isAccounts) return null;
  return `Reported as revenue ${record.revenueRaw} and profit ${record.profitRaw} (${record.unit ?? 'unit missing'})`;
}
