// Orchestrates the whole data-processing pipeline. The UI only reads the model this returns.
//
//   raw JSON -> shape check -> normalise -> duplicates -> series -> analysis -> issues -> timeline

import { isFiniteNumber } from '../utils/financials.js';
import { normalizeFiling } from './normalize.js';
import { buildFinancialSeries } from './financialSeries.js';
import {
  lossFindings,
  loanChronologyFindings,
  missingYearFindings,
  nonLakhUnitFindings,
  revenueMovementFindings,
  revisionFindings,
} from './analysis.js';
import {
  SEVERITY_ORDER,
  classifyDuplicateIds,
  duplicateFindings,
} from './validation.js';
import { buildTimeline, deriveDirectors, flaggedFilingIds } from './timeline.js';

/** Confirms the top-level structure before any record is processed. */
export function validateSourceShape(source) {
  if (source === null || typeof source !== 'object' || Array.isArray(source)) {
    return { ok: false, error: 'The file must contain a JSON object with "company" and "filings" fields.' };
  }
  if (!Array.isArray(source.filings)) {
    const found = source.filings === undefined ? 'nothing' : typeof source.filings;
    return { ok: false, error: `The "filings" field must be an array. Found: ${found}.` };
  }
  return { ok: true, error: null };
}

function markExcluded(record, reason) {
  record.excluded = true;
  record.exclusionReason = reason;
}

function applyExclusions(records, groups) {
  for (const group of groups) {
    group.members.forEach((member, position) => {
      if (group.kind === 'conflict') {
        member.role = 'conflict';
        markExcluded(member, `Shares ID ${group.id} with records that have different content`);
      } else if (position > 0) {
        member.role = 'duplicate';
        markExcluded(member, `Duplicate of ${group.id}; the first copy is counted`);
      }
    });
  }

  for (const record of records) {
    if (record.malformed) {
      record.role = 'invalid';
      markExcluded(record, 'Record is not a valid filing object');
    } else if (record.isAccounts && !record.excluded && !record.valuesUsable) {
      record.role = 'invalid';
      markExcluded(record, 'Figures unusable; see data quality');
    }
  }
}

function resolveStatus(record, flagged) {
  if (record.role === 'duplicate') return { key: 'duplicate', label: 'Duplicate - not counted', tone: 'warning' };
  if (record.role === 'conflict') return { key: 'conflict', label: 'Conflicting - excluded', tone: 'critical' };
  if (record.role === 'invalid') return { key: 'invalid', label: 'Invalid - excluded', tone: 'critical' };
  if (record.role === 'superseded') return { key: 'superseded', label: 'Original - superseded', tone: 'muted' };

  const isFlagged = record.id !== null && flagged.has(record.id);
  if (record.role === 'revised-used') {
    return isFlagged
      ? { key: 'revised', label: 'Revised - verify', tone: 'warning' }
      : { key: 'revised', label: 'Revised - used', tone: 'positive' };
  }
  if (record.role === 'counted') {
    return isFlagged
      ? { key: 'counted', label: 'Counted - verify', tone: 'warning' }
      : { key: 'counted', label: 'Counted', tone: 'positive' };
  }
  return isFlagged
    ? { key: 'flagged', label: 'Flagged - verify', tone: 'warning' }
    : { key: 'recorded', label: 'Recorded', tone: 'neutral' };
}

function latestShareholderCount(records) {
  const returns = records
    .filter((record) => !record.malformed && record.form === 'Annual return' && record.filedIso
      && isFiniteNumber(record.raw.shareholders))
    .sort((a, b) => (a.filedIso < b.filedIso ? -1 : 1));
  const latest = returns[returns.length - 1];
  return latest ? { count: latest.raw.shareholders, asOf: latest.filedIso, sourceId: latest.id } : null;
}

function sortIssues(findings) {
  const rank = (severity) => SEVERITY_ORDER.indexOf(severity);
  return [...findings]
    .sort((a, b) => rank(a.severity) - rank(b.severity))
    .map((finding, position) => ({
      ...finding,
      id: `DQ-${String(position + 1).padStart(2, '0')}`,
    }));
}

function countBySeverity(issues) {
  const counts = { critical: 0, high: 0, medium: 0, informational: 0, total: issues.length };
  for (const issue of issues) counts[issue.severity] += 1;
  return counts;
}

function processSource(source) {
  const companyName = typeof source.company === 'string' && source.company.trim() !== ''
    ? source.company.trim()
    : 'Unnamed company';

  const records = source.filings.map((raw, index) => normalizeFiling(raw, index));
  const duplicateGroups = classifyDuplicateIds(records);
  applyExclusions(records, duplicateGroups);

  const series = buildFinancialSeries(records);

  const findings = [
    ...records.flatMap((record) => record.findings),
    ...duplicateFindings(duplicateGroups),
    ...series.findings,
    ...missingYearFindings(series.entries),
    ...revisionFindings(series.entries),
    ...revenueMovementFindings(series.entries),
    ...lossFindings(series.entries),
    ...nonLakhUnitFindings(records),
    ...loanChronologyFindings(records),
  ];

  const issues = sortIssues(findings);
  const flagged = flaggedFilingIds(issues);

  for (const record of records) {
    record.status = resolveStatus(record, flagged);
  }

  const timeline = buildTimeline(records, issues);
  const directors = deriveDirectors(records);
  const shareholders = latestShareholderCount(records);

  const incorporation = records.find((record) => !record.malformed && record.form === 'Incorporation') ?? null;
  const datedRecords = records.filter((record) => record.filedIso);
  const lastFilingIso = datedRecords.length > 0
    ? datedRecords.map((record) => record.filedIso).sort().at(-1)
    : null;

  const accountsCount = records.filter((record) => record.isAccounts).length;
  const countedCount = records.filter((record) => record.usedInTrend).length;

  return {
    status: 'ready',
    error: null,
    company: {
      name: companyName,
      note: typeof source.note === 'string' ? source.note : null,
      incorporationIso: incorporation?.filedIso ?? null,
      shareCapitalInr: incorporation && isFiniteNumber(incorporation.raw.capital_inr) ? incorporation.raw.capital_inr : null,
    },
    records,
    series: series.entries,
    latest: series.latest,
    latestFY: series.latest?.label ?? null,
    firstFY: series.entries[0]?.label ?? null,
    fyOptions: series.entries.map((entry) => ({ label: entry.label, status: entry.status })),
    issues,
    issueCounts: countBySeverity(issues),
    timeline,
    directors,
    shareholders,
    lastFilingIso,
    counts: {
      filings: records.length,
      accounts: accountsCount,
      usedInTrend: countedCount,
      duplicates: records.filter((record) => record.role === 'duplicate').length,
      excluded: records.filter((record) => record.excluded).length,
    },
  };
}

/**
 * Builds the full company model from parsed JSON. Never throws; errors are returned as { status: 'error' }.
 * @param {unknown} source parsed JSON
 */
export function buildCompanyModel(source) {
  const shape = validateSourceShape(source);
  if (!shape.ok) {
    return { status: 'error', error: shape.error };
  }
  try {
    return processSource(source);
  } catch (error) {
    return {
      status: 'error',
      error: `Unexpected error while processing the filings: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
