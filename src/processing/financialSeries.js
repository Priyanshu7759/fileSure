// Builds the year-by-year financial series from normalised accounts records.
//
// Rules:
//  - Duplicates and invalid records are excluded before this step (see companyModel).
//  - If a year has a revised filing, the latest revised filing is used and the original(s) are kept as superseded.
//  - If a year has unexplained multiple accounts, the year is excluded as a conflict instead of guessing.
//  - Years inside the reporting span with no filing are "missing". Their figures are never estimated.
//  - Growth is only calculated between two adjacent reported years.

import { fiscalYearLabel } from '../utils/fiscalYear.js';
import { percentChange, profitMargin } from '../utils/financials.js';
import { accountsConflictFinding } from './validation.js';

export const SERIES_STATUS = Object.freeze({
  REPORTED: 'reported',
  MISSING: 'missing',
  CONFLICT: 'conflict',
  EXCLUDED: 'excluded',
});

function figureKey(record) {
  return `${record.revenueLakh}|${record.profitLakh}`;
}

/** Latest filed record; ties broken by later position in the source file. */
function latestFiled(records) {
  return [...records].sort((a, b) => {
    const dateA = a.filedIso ?? '';
    const dateB = b.filedIso ?? '';
    if (dateA !== dateB) return dateA < dateB ? 1 : -1;
    return b.index - a.index;
  })[0];
}

/**
 * @param {Array} records normalised records, with `excluded` already set for duplicates/conflicts
 * @returns {{ entries: Array, latest: object|null, findings: Array }}
 */
export function buildFinancialSeries(records) {
  const accountsRecords = records.filter((record) => record.isAccounts && record.fyStartYear !== null);
  if (accountsRecords.length === 0) {
    return { entries: [], latest: null, findings: [] };
  }

  const usable = accountsRecords.filter((record) => !record.excluded && record.valuesUsable);
  const usableByLabel = new Map();
  for (const record of usable) {
    if (!usableByLabel.has(record.financialYear)) usableByLabel.set(record.financialYear, []);
    usableByLabel.get(record.financialYear).push(record);
  }

  const excludedByLabel = new Map();
  for (const record of accountsRecords) {
    if (record.excluded) {
      if (!excludedByLabel.has(record.financialYear)) excludedByLabel.set(record.financialYear, []);
      excludedByLabel.get(record.financialYear).push(record);
    }
  }

  const findings = [];
  const resolved = new Map();
  const conflicts = new Map();

  for (const [label, group] of usableByLabel) {
    const revisions = group.filter((record) => record.isRevised);

    if (revisions.length > 0) {
      const distinctRevisions = new Set(revisions.map(figureKey));
      if (distinctRevisions.size > 1) {
        conflicts.set(label, group);
        findings.push(accountsConflictFinding(label, group.map((record) => record.id)));
        continue;
      }
      const chosen = latestFiled(revisions);
      resolved.set(label, {
        record: chosen,
        superseded: group.filter((record) => record !== chosen),
      });
      continue;
    }

    if (group.length > 1) {
      conflicts.set(label, group);
      findings.push(accountsConflictFinding(label, group.map((record) => record.id)));
      continue;
    }

    resolved.set(label, { record: group[0], superseded: [] });
  }

  for (const [, { record, superseded }] of resolved) {
    record.role = record.isRevised ? 'revised-used' : 'counted';
    record.usedInTrend = true;
    for (const original of superseded) {
      original.role = 'superseded';
      original.usedInTrend = false;
    }
  }
  for (const [, group] of conflicts) {
    for (const record of group) {
      record.role = 'conflict';
      record.usedInTrend = false;
    }
  }

  const startYears = accountsRecords.map((record) => record.fyStartYear);
  const firstStart = Math.min(...startYears);
  const lastStart = Math.max(...startYears);

  const entries = [];
  for (let startYear = firstStart; startYear <= lastStart; startYear += 1) {
    const label = fiscalYearLabel(startYear);
    const base = {
      label,
      startYear,
      status: SERIES_STATUS.MISSING,
      record: null,
      recordId: null,
      filedIso: null,
      revenueLakh: null,
      profitLakh: null,
      marginPercent: null,
      isRevised: false,
      originalRecord: null,
      conflictIds: [],
      excludedIds: [],
      revenueGrowthPercent: null,
      profitChangeLakh: null,
      profitChangePercent: null,
      comparisonNote: null,
    };

    if (resolved.has(label)) {
      const { record, superseded } = resolved.get(label);
      Object.assign(base, {
        status: SERIES_STATUS.REPORTED,
        record,
        recordId: record.id,
        filedIso: record.filedIso,
        revenueLakh: record.revenueLakh,
        profitLakh: record.profitLakh,
        marginPercent: profitMargin(record.profitLakh, record.revenueLakh),
        isRevised: record.isRevised,
        originalRecord: superseded[0] ?? null,
      });
    } else if (conflicts.has(label)) {
      base.status = SERIES_STATUS.CONFLICT;
      base.conflictIds = conflicts.get(label).map((record) => record.id);
    } else if (excludedByLabel.has(label)) {
      base.status = SERIES_STATUS.EXCLUDED;
      base.excludedIds = excludedByLabel.get(label).map((record) => record.id);
    }

    entries.push(base);
  }

  entries.forEach((entry, position) => {
    const previous = entries[position - 1];
    if (entry.status !== SERIES_STATUS.REPORTED) {
      entry.comparisonNote = entry.status === SERIES_STATUS.MISSING
        ? 'No accounts filing for this year, so no comparison is shown'
        : 'Figures for this year are excluded, so no comparison is shown';
      return;
    }
    if (!previous) {
      entry.comparisonNote = 'First accounts in the extract; no earlier year to compare';
      return;
    }
    if (previous.status !== SERIES_STATUS.REPORTED) {
      const reason = previous.status === SERIES_STATUS.MISSING
        ? 'no accounts filing'
        : 'no usable figures';
      entry.comparisonNote = `Prior year FY ${previous.label} has ${reason}, so no comparison is shown`;
      return;
    }

    entry.revenueGrowthPercent = percentChange(entry.revenueLakh, previous.revenueLakh);
    entry.profitChangeLakh = Math.round((entry.profitLakh - previous.profitLakh) * 1e6) / 1e6;
    entry.profitChangePercent = previous.profitLakh > 0
      ? percentChange(entry.profitLakh, previous.profitLakh)
      : null;
    if (entry.revenueGrowthPercent === null) {
      entry.comparisonNote = 'Prior-year revenue is zero, so growth is not meaningful';
    }
  });

  const reportedEntries = entries.filter((entry) => entry.status === SERIES_STATUS.REPORTED);
  const latest = reportedEntries.length > 0 ? reportedEntries[reportedEntries.length - 1] : null;

  return { entries, latest, findings };
}
