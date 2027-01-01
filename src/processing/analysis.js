// Analytical checks that run on the processed series and filing records.
// Each function returns findings (same shape as validation findings) and states its detection rule.

import { daysBetween } from '../utils/dates.js';
import { formatIsoDate, formatLakh, formatPercent, formatSignedLakh } from '../utils/format.js';
import { SERIES_STATUS } from './financialSeries.js';
import { SEVERITY, makeFinding } from './validation.js';

export const DECLINE_THRESHOLD_PERCENT = -50;
export const UNUSUAL_MOVEMENT_PERCENT = 100;

function reportedRecordText(entry) {
  const record = entry.record;
  if (!record) return '';
  return `${entry.label}, ${record.id}, reported as ${record.revenueRaw} / ${record.profitRaw} ${record.unit}`;
}

/** One finding per year with no accounts filing inside the reporting span. */
export function missingYearFindings(entries) {
  return entries
    .filter((entry) => entry.status === SERIES_STATUS.MISSING)
    .map((entry) => {
      const position = entries.indexOf(entry);
      const before = entries.slice(0, position).reverse().find((item) => item.status === SERIES_STATUS.REPORTED);
      const after = entries.slice(position + 1).find((item) => item.status === SERIES_STATUS.REPORTED);
      const neighbours = [before, after].filter(Boolean).map((item) => `${item.label} (${item.recordId})`);
      return makeFinding({
        code: 'MISSING_FINANCIAL_YEAR',
        severity: SEVERITY.HIGH,
        title: `No accounts filing for FY ${entry.label}`,
        explanation: `The extract has no accounts for FY ${entry.label}, between ${neighbours.join(' and ')}. The year is shown as a gap. Figures are not estimated, and growth into the following year is not calculated.`,
        sourceIds: [before?.recordId, after?.recordId],
        subjectIds: [],
        detectionRule: 'A fiscal year inside the span of reported accounts has no accounts filing in the extract.',
        verificationAction: `Check the MCA master data for an accounts filing for FY ${entry.label}, or ask the company whether accounts were filed under another form.`,
      });
    });
}

/** Revised accounts are informational: the revised figures are used and the original is kept. */
export function revisionFindings(entries) {
  return entries
    .filter((entry) => entry.isRevised && entry.originalRecord)
    .map((entry) => {
      const original = entry.originalRecord;
      const revenueChange = entry.revenueLakh - original.revenueLakh;
      const profitChange = entry.profitLakh - original.profitLakh;
      return makeFinding({
        code: 'REVISED_ACCOUNTS',
        severity: SEVERITY.INFO,
        title: `Revised accounts for FY ${entry.label}`,
        explanation: `Original ${original.id} reported revenue ${formatLakh(original.revenueLakh)} and profit ${formatLakh(original.profitLakh)}. Revised ${entry.recordId} reports ${formatLakh(entry.revenueLakh)} and ${formatLakh(entry.profitLakh)} (revenue ${formatSignedLakh(revenueChange)} lakh, profit ${formatSignedLakh(profitChange)} lakh). The revised figures are used in the trend; the original is kept in the filing history.`,
        sourceIds: [original.id, entry.recordId],
        detectionRule: 'Two accounts filings for the same year, where the later one is marked as revised.',
        verificationAction: 'Read the revised filing for the stated reason and confirm it was approved by the board and members.',
      });
    });
}

/** Year-over-year revenue movements beyond the thresholds, with reasons. */
export function revenueMovementFindings(entries) {
  const findings = [];
  const rapidGrowthYears = [];
  const rapidGrowthIds = [];

  entries.forEach((entry, position) => {
    const growth = entry.revenueGrowthPercent;
    if (entry.status !== SERIES_STATUS.REPORTED || growth === null) return;
    const previous = entries[position - 1];

    if (growth <= DECLINE_THRESHOLD_PERCENT) {
      const profitMoveText = entry.profitChangePercent === null
        ? ''
        : ` Profit moved from ${formatLakh(previous.profitLakh)} to ${formatLakh(entry.profitLakh)} (${formatPercent(entry.profitChangePercent)}).`;
      findings.push(makeFinding({
        code: 'REVENUE_DECLINE',
        severity: SEVERITY.HIGH,
        title: `Revenue fell ${formatPercent(Math.abs(growth), { signed: false })} in FY ${entry.label}`,
        explanation: `Revenue moved from ${formatLakh(previous.revenueLakh)} (FY ${previous.label}, ${previous.recordId}, reported as ${previous.record.revenueRaw} ${previous.record.unit}) to ${formatLakh(entry.revenueLakh)} (FY ${entry.label}, ${entry.recordId}, reported as ${entry.record.revenueRaw} ${entry.record.unit}).${profitMoveText} This is a potential anomaly. Unit or entry errors in either filing, a restatement, or a real change in business could explain it. The filings alone cannot show which, so no conclusion is drawn.`,
        sourceIds: [previous.recordId, entry.recordId],
        detectionRule: `Year-over-year revenue change at or below ${DECLINE_THRESHOLD_PERCENT}%.`,
        verificationAction: 'Verify the unit printed on both filings and compare the revenue line with the audited statements before drawing conclusions.',
      }));
      return;
    }

    if (growth > UNUSUAL_MOVEMENT_PERCENT) {
      const followsDecline = previous && previous.status === SERIES_STATUS.REPORTED
        && previous.revenueGrowthPercent !== null
        && previous.revenueGrowthPercent <= DECLINE_THRESHOLD_PERCENT;
      if (followsDecline) {
        findings.push(makeFinding({
          code: 'REVENUE_REBOUND',
          severity: SEVERITY.MEDIUM,
          title: `Revenue rebounded ${formatPercent(Math.abs(growth), { signed: false })} in FY ${entry.label}`,
          explanation: `Revenue rose from ${formatLakh(previous.revenueLakh)} (FY ${previous.label}, ${previous.recordId}) to ${formatLakh(entry.revenueLakh)} (FY ${entry.label}, ${entry.recordId}). The change follows the decline flagged for FY ${previous.label}. Both filings are reported in lakhs, so a unit mismatch between these two filings is not the obvious explanation. One hypothesis to test: if ${previous.recordId} were in crores, its revenue would be ${formatLakh(previous.revenueLakh * 100)}. This is a hypothesis to check against the statement, not a finding.`,
          sourceIds: [previous.recordId, entry.recordId],
          detectionRule: `Year-over-year revenue change above +${UNUSUAL_MOVEMENT_PERCENT}% in the year after a decline at or below ${DECLINE_THRESHOLD_PERCENT}%.`,
          verificationAction: 'Verify both filings against the audited statements. Confirm the unit and figure of the prior-year filing first.',
        }));
      } else {
        rapidGrowthYears.push(`FY ${entry.label} (${formatPercent(growth)})`);
        rapidGrowthIds.push(previous?.recordId, entry.recordId);
      }
    }
  });

  if (rapidGrowthYears.length > 0) {
    findings.push(makeFinding({
      code: 'RAPID_REVENUE_GROWTH',
      severity: SEVERITY.INFO,
      title: 'Revenue more than doubled in a year',
      explanation: `Revenue more than doubled in ${rapidGrowthYears.join(' and ')}. Growth from a small base is common, but the filings do not state what drove it.`,
      sourceIds: rapidGrowthIds,
      detectionRule: `Year-over-year revenue change above +${UNUSUAL_MOVEMENT_PERCENT}% that is not a rebound.`,
      verificationAction: 'No action needed for calculations. Read the directors\' report in the accounts for the drivers of growth.',
    }));
  }

  return findings;
}

/** Years with a reported net loss. */
export function lossFindings(entries) {
  const losses = entries.filter((entry) => entry.status === SERIES_STATUS.REPORTED && entry.profitLakh < 0);
  if (losses.length === 0) return [];
  return [makeFinding({
    code: 'NET_LOSS_YEARS',
    severity: SEVERITY.INFO,
    title: `Net loss reported in ${losses.length === 1 ? 'one year' : `${losses.length} years`}`,
    explanation: `${losses.map((entry) => `FY ${entry.label} (${entry.recordId}): ${formatLakh(entry.profitLakh)}`).join('; ')}. Losses are shown with warning styling. The filings do not state a cause.`,
    sourceIds: losses.map((entry) => entry.recordId),
    detectionRule: 'Reported profit below zero in an accounts filing.',
    verificationAction: 'Read the directors\' report or auditor\'s report for the reasons behind each loss.',
  })];
}

/** Accounts not reported in lakhs are converted; flagged so the unit can be checked. */
export function nonLakhUnitFindings(records) {
  const nonLakh = records.filter((record) => record.isAccounts && record.valuesUsable && record.unit !== 'lakhs');
  if (nonLakh.length === 0) return [];
  return [makeFinding({
    code: 'NON_LAKH_UNITS',
    severity: SEVERITY.INFO,
    title: 'Accounts reported in rupees or crores',
    explanation: `${nonLakh.map((record) => `${record.id} (${record.financialYear}, ${record.unit})`).join(', ')} are not reported in lakhs. Values were converted to lakh (rupees divided by 100,000; crores multiplied by 100). The conversion is only as reliable as the unit printed on each filing.`,
    sourceIds: nonLakh.map((record) => record.id),
    detectionRule: 'Accounts filing whose unit is rupees or crores instead of lakhs.',
    verificationAction: 'Confirm the unit printed on each source statement. See the revenue findings for the affected years.',
  })];
}

/** A loan repayment filed before a loan registration with the same lender and amount. */
export function loanChronologyFindings(records) {
  const findings = [];
  const repayments = records.filter((record) => record.form === 'Loan repaid' && record.filedIso && !record.excluded);
  const registrations = records.filter((record) => record.form === 'Loan registered' && record.filedIso && !record.excluded);

  for (const repayment of repayments) {
    const match = registrations.find((registration) =>
      registration.raw.lender === repayment.raw.lender &&
      registration.raw.amount_inr === repayment.raw.amount_inr &&
      repayment.filedIso < registration.filedIso);
    if (!match) continue;

    const gap = daysBetween(repayment.filedIso, match.filedIso);
    findings.push(makeFinding({
      code: 'LOAN_CHRONOLOGY',
      severity: SEVERITY.HIGH,
      title: 'Loan repayment filed before loan registration',
      explanation: `Loan repaid ${repayment.id} is dated ${formatIsoDate(repayment.filedIso)}. Loan registered ${match.id} is dated ${formatIsoDate(match.filedIso)}, ${gap} days later. Both involve ${repayment.raw.lender} and the same amount. This matches on lender and amount only. It does not establish that the two filings refer to the same loan facility. The gap could reflect separate facilities, a filing date error, or a chronology error. No wrongdoing is assumed.`,
      sourceIds: [repayment.id, match.id],
      detectionRule: 'A "Loan repaid" filing is dated earlier than a "Loan registered" filing with the same lender and loan amount.',
      verificationAction: 'Obtain the loan agreement, sanction letter and charge filings. Confirm whether the repayment relates to an earlier facility, and check both filing dates on the MCA portal.',
    }));
  }
  return findings;
}
