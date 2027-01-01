// Reusable data-quality checks. Every check is a pure function that returns "findings".
// A finding describes one detected problem and always carries the rule that produced it,
// so nothing is reported without an explanation.

import { SUPPORTED_UNITS, isFiniteNumber } from '../utils/financials.js';
import { formatLakh } from '../utils/format.js';

export const SEVERITY = Object.freeze({
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  INFO: 'informational',
});

export const SEVERITY_ORDER = [SEVERITY.CRITICAL, SEVERITY.HIGH, SEVERITY.MEDIUM, SEVERITY.INFO];

export const SEVERITY_LABEL = Object.freeze({
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  informational: 'Informational',
});

// Largest revenue or profit (in lakh) accepted without a unit warning: INR 10,000 crore.
export const LARGE_VALUE_THRESHOLD_LAKH = 1000000;

// Fields each filing form must carry. Accounts filings are the only ones that feed calculations.
export const REQUIRED_FIELDS = Object.freeze({
  Incorporation: ['filed', 'capital_inr'],
  Accounts: ['filed', 'financial_year', 'unit', 'revenue', 'profit'],
  'Annual return': ['filed', 'shareholders'],
  'Share allotment': ['filed', 'shares', 'raised_inr'],
  'Loan registered': ['filed', 'lender', 'amount_inr'],
  'Loan repaid': ['filed', 'lender', 'amount_inr'],
  'Director left': ['filed', 'name'],
  'Director joined': ['filed', 'name'],
});

export const KNOWN_FORMS = Object.freeze(Object.keys(REQUIRED_FIELDS));

export function isMissingValue(value) {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
}

/**
 * @param {object} fields
 * @param {string[]} [fields.sourceIds] filings cited by the finding (subject and context)
 * @param {string[]} [fields.subjectIds] filings that are themselves the problem; defaults to sourceIds
 */
export function makeFinding({ code, severity, title, explanation, sourceIds = [], subjectIds, detectionRule, verificationAction }) {
  const sources = [...new Set(sourceIds.filter(Boolean))];
  const subjects = subjectIds ? [...new Set(subjectIds.filter(Boolean))] : sources;
  return {
    code,
    severity,
    title,
    explanation,
    sourceIds: sources,
    subjectIds: subjects,
    detectionRule,
    verificationAction,
  };
}

/** A filing must be a JSON object. */
export function validateRecordShape(raw, index) {
  if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
    return [];
  }
  return [
    makeFinding({
      code: 'MALFORMED_RECORD',
      severity: SEVERITY.CRITICAL,
      title: `Filing at position ${index + 1} is not a valid record`,
      explanation: 'The entry is not a JSON object, so none of its fields can be read. It is excluded from every calculation.',
      sourceIds: [],
      detectionRule: 'Each entry in the "filings" array must be an object.',
      verificationAction: 'Check the export that produced the file and re-export the affected filing.',
    }),
  ];
}

/** Required fields per form. Missing accounts fields are critical because they block the financial series. */
export function validateRequiredFields(raw, id) {
  const form = raw.form;
  const required = REQUIRED_FIELDS[form];
  if (!required) return [];
  const missing = required.filter((field) => isMissingValue(raw[field]));
  if (missing.length === 0) return [];
  const isAccounts = form === 'Accounts';
  return [
    makeFinding({
      code: 'MISSING_REQUIRED_FIELD',
      severity: isAccounts ? SEVERITY.CRITICAL : SEVERITY.MEDIUM,
      title: `${form} ${id ?? '(no ID)'} is missing ${missing.length === 1 ? 'a required field' : 'required fields'}`,
      explanation: `Missing: ${missing.join(', ')}. ${isAccounts ? 'Accounts without these values cannot be placed on the financial trend.' : 'The record is kept in the filing list but its details are incomplete.'}`,
      sourceIds: [id],
      detectionRule: `Form "${form}" requires: ${required.join(', ')}.`,
      verificationAction: 'Open the original filing and complete the missing field from the source document.',
    }),
  ];
}

/** Unit must be one of the supported units when present. */
export function validateUnit(raw, id) {
  if (raw.form !== 'Accounts' || isMissingValue(raw.unit)) return [];
  if (SUPPORTED_UNITS.includes(raw.unit)) return [];
  return [
    makeFinding({
      code: 'UNSUPPORTED_UNIT',
      severity: SEVERITY.CRITICAL,
      title: `Unsupported unit "${raw.unit}" in ${id}`,
      explanation: `The filing reports values in "${raw.unit}". Only ${SUPPORTED_UNITS.join(', ')} can be converted to lakh, so this filing is excluded from the financial trend.`,
      sourceIds: [id],
      detectionRule: `Accounts unit must be one of: ${SUPPORTED_UNITS.join(', ')}.`,
      verificationAction: 'Confirm the unit printed on the source statement and correct the export.',
    }),
  ];
}

/** Revenue and profit must be finite numbers when present. */
export function validateFinancialValues(raw, id) {
  if (raw.form !== 'Accounts') return [];
  const findings = [];
  for (const field of ['revenue', 'profit']) {
    if (!isMissingValue(raw[field]) && !isFiniteNumber(raw[field])) {
      findings.push(
        makeFinding({
          code: 'NON_NUMERIC_VALUE',
          severity: SEVERITY.CRITICAL,
          title: `Non-numeric ${field} in ${id}`,
          explanation: `The ${field} value "${String(raw[field])}" is not a number. The filing is excluded from calculations.`,
          sourceIds: [id],
          detectionRule: `Accounts ${field} must be a finite number.`,
          verificationAction: 'Replace the value with the figure shown in the filed statement.',
        }),
      );
    }
  }
  if (isFiniteNumber(raw.revenue) && raw.revenue < 0) {
    findings.push(
      makeFinding({
        code: 'NEGATIVE_REVENUE',
        severity: SEVERITY.HIGH,
        title: `Negative revenue reported in ${id}`,
        explanation: `Revenue is ${raw.revenue} ${raw.unit ?? ''}. Revenue is normally zero or positive, so the sign or the figure should be checked.`,
        sourceIds: [id],
        detectionRule: 'Accounts revenue must be zero or greater.',
        verificationAction: 'Check the revenue line in the filed profit and loss statement.',
      }),
    );
  }
  return findings;
}

/** Financial year label must be valid when present (missing is covered by the required-field check). */
export function validateFiscalYearField(raw, id, parseFiscalYear) {
  if (raw.form !== 'Accounts' || isMissingValue(raw.financial_year)) return [];
  const parsed = parseFiscalYear(raw.financial_year);
  if (parsed.valid) return [];
  return [
    makeFinding({
      code: 'INVALID_FISCAL_YEAR',
      severity: SEVERITY.CRITICAL,
      title: `Invalid financial year in ${id}`,
      explanation: `${parsed.reason}. The accounts cannot be assigned to a year.`,
      sourceIds: [id],
      detectionRule: 'Financial year must use YYYY-YY with consecutive years, e.g. 2021-22.',
      verificationAction: 'Correct the financial year from the accounts cover page.',
    }),
  ];
}

/** Date must be a real calendar date in a supported format when present. */
export function validateDateField(raw, id, parseFilingDate) {
  if (isMissingValue(raw.filed)) return { parsed: parseFilingDate(raw.filed), findings: [] };
  const parsed = parseFilingDate(raw.filed);
  if (parsed.valid) return { parsed, findings: [] };
  return {
    parsed,
    findings: [
      makeFinding({
        code: 'INVALID_DATE',
        severity: SEVERITY.HIGH,
        title: `Invalid filing date in ${id}`,
        explanation: `${parsed.reason}. The filing cannot be placed in the timeline or checked for chronology.`,
        sourceIds: [id],
        detectionRule: 'Filing dates must be YYYY-MM-DD or DD/MM/YYYY and must exist on the calendar.',
        verificationAction: 'Confirm the filing date on the MCA filing receipt.',
      }),
    ],
  };
}

/** Very large values usually mean a unit error. */
export function validateMagnitude(record) {
  if (!record.isAccounts) return [];
  const findings = [];
  for (const field of ['revenueLakh', 'profitLakh']) {
    const value = record[field];
    if (isFiniteNumber(value) && Math.abs(value) > LARGE_VALUE_THRESHOLD_LAKH) {
      findings.push(
        makeFinding({
          code: 'LARGE_VALUE',
          severity: SEVERITY.MEDIUM,
          title: `Unusually large ${field === 'revenueLakh' ? 'revenue' : 'profit'} in ${record.id}`,
          explanation: `After conversion the value is ${formatLakh(value)}, above the ${formatLakh(LARGE_VALUE_THRESHOLD_LAKH)} check. This usually indicates a unit error (for example rupees recorded as lakhs).`,
          sourceIds: [record.id],
          detectionRule: `Converted value above ${formatLakh(LARGE_VALUE_THRESHOLD_LAKH)} is flagged.`,
          verificationAction: 'Confirm the unit and magnitude against the filed statement.',
        }),
      );
    }
  }
  return findings;
}

export function validateKnownForm(raw, id) {
  if (isMissingValue(raw.form) || KNOWN_FORMS.includes(raw.form)) return [];
  return [
    makeFinding({
      code: 'UNKNOWN_FORM',
      severity: SEVERITY.INFO,
      title: `Unrecognised form "${raw.form}" in ${id}`,
      explanation: 'The form type is not used by any calculation. The record stays in the filing list unchanged.',
      sourceIds: [id],
      detectionRule: `Form must be one of: ${KNOWN_FORMS.join(', ')}.`,
      verificationAction: 'No action needed for calculations. Confirm the form type if the filing matters.',
    }),
  ];
}

/**
 * Groups records that share a filing ID.
 * Identical content after date normalisation => exact duplicate (first copy kept, later copies excluded).
 * Different content under the same ID        => conflict (all copies excluded until verified).
 * @param {Array<{id: string|null, signature: string, index: number, filedIso: string|null}>} records
 */
export function classifyDuplicateIds(records) {
  const byId = new Map();
  for (const record of records) {
    if (!record.id) continue;
    if (!byId.has(record.id)) byId.set(record.id, []);
    byId.get(record.id).push(record);
  }

  const groups = [];
  for (const [id, members] of byId) {
    if (members.length < 2) continue;
    const distinctSignatures = new Set(members.map((member) => member.signature));
    groups.push({
      id,
      members,
      kind: distinctSignatures.size === 1 ? 'exact' : 'conflict',
    });
  }
  return groups;
}

export function duplicateFindings(groups) {
  return groups.map((group) => {
    const idList = group.members.map((member) => member.index + 1).join(', ');
    if (group.kind === 'exact') {
      const first = group.members[0];
      const dateFormats = [...new Set(group.members.map((member) => member.dateFormat).filter(Boolean))];
      const formatNote =
        dateFormats.length > 1
          ? ` The copies record the date in different formats (${dateFormats.join(' and ')}); both resolve to ${first.filedIso}.`
          : '';
      return makeFinding({
        code: 'DUPLICATE_RECORD',
        severity: SEVERITY.MEDIUM,
        title: `Duplicate filing record ${group.id}`,
        explanation: `${group.members.length} copies of ${group.id} (${first.form}) have identical content.${formatNote} The first copy is counted; later copies are excluded from totals so the year is not double-counted.`,
        sourceIds: [group.id],
        detectionRule: 'Same filing ID appears more than once and all fields match after dates are normalised to ISO.',
        verificationAction: 'Check the MCA filing history to confirm the filing was made once.',
      });
    }
    return makeFinding({
      code: 'CONFLICTING_DUPLICATE_ID',
      severity: SEVERITY.CRITICAL,
      title: `Conflicting records share filing ID ${group.id}`,
      explanation: `Copies at positions ${idList} share ID ${group.id} but contain different content. Neither copy can be trusted automatically, so all copies are excluded from calculations.`,
      sourceIds: [group.id],
      detectionRule: 'Same filing ID appears more than once with different field values.',
      verificationAction: 'Obtain the official filing for this ID and replace the conflicting entries.',
    });
  });
}

/** Two or more accounts for one year with no revision marker, or revisions that disagree, cannot be resolved automatically. */
export function accountsConflictFinding(label, ids) {
  return makeFinding({
    code: 'CONFLICTING_ACCOUNTS',
    severity: SEVERITY.CRITICAL,
    title: `Conflicting accounts for FY ${label}`,
    explanation: `${ids.join(', ')} report different figures for FY ${label} without a clear revision chain. The year is left blank in the trend rather than choosing one figure.`,
    sourceIds: ids,
    detectionRule: 'More than one accounts filing for the same year and no single revised filing that supersedes the rest.',
    verificationAction: 'Confirm which set of accounts was adopted at the AGM and which filing is current.',
  });
}
