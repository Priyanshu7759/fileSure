// Builds the chronological event list and derives the director history from filing events.

import { formatCrore, formatInteger, formatLakh, formatRupees } from '../utils/format.js';
import { SEVERITY } from './validation.js';

export const TIMELINE_TYPES = Object.freeze({
  MILESTONE: 'milestone',
  FINANCIAL: 'financial',
  MANAGEMENT: 'management',
  WARNING: 'warning',
});

const FLAGGING_SEVERITIES = [SEVERITY.CRITICAL, SEVERITY.HIGH, SEVERITY.MEDIUM];
const NON_FLAGGING_CODES = ['DUPLICATE_RECORD'];

/** Filing IDs referenced by issues that need verification. The first duplicate copy is not flagged. */
export function flaggedFilingIds(issues) {
  const ids = new Set();
  for (const issue of issues) {
    if (!FLAGGING_SEVERITIES.includes(issue.severity) || NON_FLAGGING_CODES.includes(issue.code)) continue;
    for (const id of issue.subjectIds) ids.add(id);
  }
  return ids;
}

export function buildTimeline(records, issues) {
  const flagged = flaggedFilingIds(issues);
  const events = [];

  for (const record of records) {
    if (record.malformed || !record.filedIso) continue;
    const raw = record.raw;
    const id = record.id ?? `position ${record.index + 1}`;
    const base = { id, iso: record.filedIso, sourceIds: [record.id].filter(Boolean) };

    let type;
    let title;
    let detail;

    if (record.role === 'duplicate') {
      type = TIMELINE_TYPES.WARNING;
      title = `Duplicate copy of ${id} (not counted)`;
      detail = 'Identical content to the first copy. Excluded from totals.';
    } else if (record.role === 'conflict') {
      type = TIMELINE_TYPES.WARNING;
      title = `Conflicting record ${id} (excluded)`;
      detail = 'Shares its ID with a record that has different content.';
    } else if (record.form === 'Incorporation') {
      type = TIMELINE_TYPES.MILESTONE;
      title = 'Company incorporated';
      const directors = Array.isArray(raw.directors) ? raw.directors.join(', ') : 'not stated';
      detail = `Share capital ${formatRupees(raw.capital_inr)}. Directors at incorporation: ${directors}.`;
    } else if (record.isAccounts) {
      const label = record.financialYear ?? 'year not stated';
      if (record.role === 'superseded') {
        type = TIMELINE_TYPES.FINANCIAL;
        title = `Original accounts FY ${label} (superseded)`;
        detail = `Superseded by a revised filing. Reported revenue ${formatLakh(record.revenueLakh)}, profit ${formatLakh(record.profitLakh)}.`;
      } else if (record.isRevised) {
        type = TIMELINE_TYPES.FINANCIAL;
        title = `Revised accounts FY ${label}`;
        detail = `Revenue ${formatLakh(record.revenueLakh)}, profit ${formatLakh(record.profitLakh)}. Used in the trend.`;
      } else if (record.valuesUsable) {
        type = TIMELINE_TYPES.FINANCIAL;
        title = `Accounts FY ${label} filed`;
        detail = `Revenue ${formatLakh(record.revenueLakh)}, profit ${formatLakh(record.profitLakh)}.`;
      } else {
        type = TIMELINE_TYPES.WARNING;
        title = `Accounts ${id} could not be used`;
        detail = 'Figures are missing or unusable. See data quality.';
      }
    } else if (record.form === 'Annual return') {
      type = TIMELINE_TYPES.MILESTONE;
      title = 'Annual return filed';
      detail = `Shareholders: ${formatInteger(raw.shareholders)}.`;
    } else if (record.form === 'Share allotment') {
      type = TIMELINE_TYPES.FINANCIAL;
      title = 'Share allotment';
      detail = `${formatInteger(raw.shares)} shares allotted, ${formatLakh(raw.raised_inr / 100000)} raised.`;
    } else if (record.form === 'Loan registered') {
      type = TIMELINE_TYPES.FINANCIAL;
      title = 'Loan registered';
      detail = `${raw.lender}, ${formatCrore(raw.amount_inr / 100000)}.`;
    } else if (record.form === 'Loan repaid') {
      type = TIMELINE_TYPES.FINANCIAL;
      title = 'Loan repayment filed';
      detail = `${raw.lender}, ${formatCrore(raw.amount_inr / 100000)}.`;
    } else if (record.form === 'Director joined') {
      type = TIMELINE_TYPES.MANAGEMENT;
      title = `${raw.name} joined as director`;
      detail = 'Director appointment.';
    } else if (record.form === 'Director left') {
      type = TIMELINE_TYPES.MANAGEMENT;
      title = `${raw.name} left as director`;
      detail = 'Director resignation or removal.';
    } else {
      type = TIMELINE_TYPES.MILESTONE;
      title = `${record.form ?? 'Filing'} recorded`;
      detail = 'Not used in calculations.';
    }

    const isFlagged = record.id !== null && flagged.has(record.id);
    if (isFlagged && type !== TIMELINE_TYPES.MANAGEMENT) {
      type = TIMELINE_TYPES.WARNING;
    }

    events.push({
      ...base,
      key: `${id}-${record.index}`,
      type,
      title,
      detail,
      flagged: isFlagged,
      position: record.index,
    });
  }

  return events.sort((a, b) => {
    if (a.iso !== b.iso) return a.iso < b.iso ? -1 : 1;
    return a.position - b.position;
  });
}

/** Current directors, derived from the incorporation record and later joined/left filings. */
export function deriveDirectors(records) {
  const incorporation = records.find((record) => !record.malformed && record.form === 'Incorporation');
  const initial = Array.isArray(incorporation?.raw?.directors)
    ? incorporation.raw.directors.filter((name) => typeof name === 'string' && name.trim() !== '')
    : [];

  const current = [...initial];
  const history = initial.map((name) => ({
    name,
    event: 'Appointed at incorporation',
    iso: incorporation?.filedIso ?? null,
    sourceId: incorporation?.id ?? null,
    kind: 'joined',
  }));

  const changes = records
    .filter((record) => !record.malformed && !record.excluded && record.filedIso
      && (record.form === 'Director joined' || record.form === 'Director left'))
    .sort((a, b) => {
      if (a.filedIso !== b.filedIso) return a.filedIso < b.filedIso ? -1 : 1;
      return a.index - b.index;
    });

  for (const change of changes) {
    const name = change.raw.name;
    if (change.form === 'Director joined') {
      if (!current.includes(name)) current.push(name);
      history.push({ name, event: 'Joined as director', iso: change.filedIso, sourceId: change.id, kind: 'joined' });
    } else {
      const position = current.indexOf(name);
      if (position !== -1) current.splice(position, 1);
      history.push({ name, event: 'Left as director', iso: change.filedIso, sourceId: change.id, kind: 'left' });
    }
  }

  return { current, history };
}
