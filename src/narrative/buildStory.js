// Deterministic company story. No external API or randomness: every sentence is built from the processed model
// and cites the filing IDs it relies on. Each section separates "facts" (what the filings say) from
// "observations" (analysis of those facts). Missing information is stated, never filled in.

import { formatCrore, formatInteger, formatIsoDate, formatLakh, formatPercent, formatRupees } from '../utils/format.js';
import { SERIES_STATUS } from '../processing/financialSeries.js';
import { SEVERITY } from '../processing/validation.js';

const fact = (text, sourceIds = []) => ({ text, sourceIds: [...new Set(sourceIds.filter(Boolean))] });

export const STORY_SECTION_IDS = Object.freeze([
  'foundation',
  'expansion',
  'setbacks',
  'management',
  'recovery',
  'current',
  'attention',
]);

function reportedEntries(model) {
  return model.series.filter((entry) => entry.status === SERIES_STATUS.REPORTED);
}

function accountsText(entry) {
  return `FY ${entry.label} accounts (${entry.recordId}) report revenue of ${formatLakh(entry.revenueLakh)} and ${entry.profitLakh < 0 ? 'a loss' : 'profit'} of ${formatLakh(Math.abs(entry.profitLakh))}`;
}

function foundation(model) {
  const facts = [];
  const observations = [];
  const { company } = model;
  const incorporation = model.records.find((record) => !record.malformed && record.form === 'Incorporation');

  if (incorporation && company.incorporationIso) {
    const directors = Array.isArray(incorporation.raw.directors) ? incorporation.raw.directors.join(' and ') : 'not stated';
    facts.push(fact(`${company.name} was incorporated on ${formatIsoDate(company.incorporationIso)} with share capital of ${formatRupees(company.shareCapitalInr)}. Directors at incorporation: ${directors} (${incorporation.id}).`, [incorporation.id]));
  } else {
    facts.push(fact('The extract has no incorporation record, so the start of the company is not shown.'));
  }

  const reported = reportedEntries(model);
  const [first, second] = reported;
  if (first) {
    facts.push(fact(`${accountsText(first)}. This is the first year of accounts in the extract.`, [first.recordId]));
  }
  if (second) {
    facts.push(fact(`${accountsText(second)}.`, [second.recordId]));
  }
  if (first && second && second.revenueGrowthPercent !== null) {
    observations.push(fact(`Revenue moved from ${formatLakh(first.revenueLakh)} in FY ${first.label} to ${formatLakh(second.revenueLakh)} in FY ${second.label}, a change of ${formatPercent(second.revenueGrowthPercent)}. The filings do not state what drove this change.`, [first.recordId, second.recordId]));
  }
  return { id: 'foundation', title: 'Foundation and early growth', facts, observations };
}

function expansion(model) {
  const facts = [];
  const observations = [];
  const reported = reportedEntries(model);
  const third = reported[2];

  for (const record of model.records) {
    if (record.malformed || record.excluded || !record.filedIso) continue;
    if (record.form === 'Share allotment') {
      facts.push(fact(`Share allotment filed on ${formatIsoDate(record.filedIso)} (${record.id}): ${formatInteger(record.raw.shares)} shares, ${formatLakh(record.raw.raised_inr / 100000)} raised.`, [record.id]));
    }
    if (record.form === 'Loan registered') {
      facts.push(fact(`A loan of ${formatCrore(record.raw.amount_inr / 100000)} from ${record.raw.lender} was registered on ${formatIsoDate(record.filedIso)} (${record.id}). See data quality for related checks on its dates.`, [record.id]));
    }
  }

  if (third) {
    facts.push(fact(`${accountsText(third)}.`, [third.recordId]));
    const previous = reported[1];
    if (previous && third.revenueGrowthPercent !== null) {
      observations.push(fact(`Revenue in FY ${third.label} was ${formatPercent(third.revenueGrowthPercent)} compared with FY ${previous.label}. The filings do not state a reason, and they do not link the share allotment or loan filings to these results.`, [previous.recordId, third.recordId]));
    }
  }

  if (facts.length === 0) {
    facts.push(fact('The extract has no share allotment or loan filings.'));
  }
  return { id: 'expansion', title: 'Expansion', facts, observations };
}

function setbacks(model) {
  const facts = [];
  const observations = [];

  for (const entry of model.series) {
    if (entry.status === SERIES_STATUS.MISSING) {
      facts.push(fact(`No accounts filing exists in the extract for FY ${entry.label}. The year is shown as a gap and no figures are estimated.`));
    }
    if (entry.status === SERIES_STATUS.REPORTED && entry.profitLakh < 0) {
      facts.push(fact(`FY ${entry.label} shows a net loss of ${formatLakh(Math.abs(entry.profitLakh))} on revenue of ${formatLakh(entry.revenueLakh)} (${entry.recordId}).`, [entry.recordId]));
    }
    if (entry.status === SERIES_STATUS.REPORTED && entry.revenueGrowthPercent !== null && entry.revenueGrowthPercent <= -50) {
      const previous = model.series[model.series.indexOf(entry) - 1];
      facts.push(fact(`Revenue fell ${formatPercent(Math.abs(entry.revenueGrowthPercent), { signed: false })} from ${formatLakh(previous.revenueLakh)} in FY ${previous.label} to ${formatLakh(entry.revenueLakh)} in FY ${entry.label}. This is flagged as a potential anomaly (see data quality).`, [previous.recordId, entry.recordId]));
    }
  }

  const setbackIds = model.series
    .filter((entry) => entry.status === SERIES_STATUS.REPORTED
      && (entry.profitLakh < 0 || (entry.revenueGrowthPercent !== null && entry.revenueGrowthPercent <= -50)))
    .map((entry) => entry.recordId);
  if (setbackIds.length > 0) {
    observations.push(fact('The losses and revenue fall above are reported facts, but the filings do not state their causes. Other filings made around the same period are not shown to be related. Timing alone does not establish cause.', setbackIds));
  }
  if (facts.length === 0) {
    facts.push(fact('No loss years or revenue declines beyond 50% appear in the reported accounts.'));
  }
  return { id: 'setbacks', title: 'Financial setbacks', facts, observations };
}

function management(model) {
  const facts = [];
  const observations = [];

  const changes = model.directors.history.filter((item) => item.kind === 'left' || item.event === 'Joined as director');
  for (const change of changes) {
    const verb = change.kind === 'left' ? 'left' : 'joined';
    facts.push(fact(`${change.name} ${verb} the board on ${formatIsoDate(change.iso)} (${change.sourceId}).`, [change.sourceId]));
  }

  if (model.directors.current.length > 0) {
    facts.push(fact(`Directors in the latest records: ${model.directors.current.join(' and ')}.`, model.directors.history.map((item) => item.sourceId)));
  }

  if (changes.length > 0) {
    observations.push(fact('Management changes are recorded on the same date, but the filings do not give reasons. This story does not link them to the financial results.', changes.map((item) => item.sourceId)));
  }
  if (facts.length === 0) {
    facts.push(fact('The extract has no director change filings.'));
  }
  return { id: 'management', title: 'Management changes', facts, observations };
}

function recovery(model) {
  const facts = [];
  const observations = [];
  const revised = model.series.find((entry) => entry.isRevised && entry.originalRecord);

  if (revised) {
    const original = revised.originalRecord;
    facts.push(fact(`FY ${revised.label} has two accounts filings. The original (${original.id}) reported revenue of ${formatLakh(original.revenueLakh)} and profit of ${formatLakh(original.profitLakh)}. The revised filing (${revised.recordId}) reports ${formatLakh(revised.revenueLakh)} and ${formatLakh(revised.profitLakh)}. The revised figures are used in the trend, and the original is kept in the filing history.`, [original.id, revised.recordId]));
  }

  const earlierLoss = revised
    ? model.series.filter((entry) => entry.status === SERIES_STATUS.REPORTED
      && entry.profitLakh < 0
      && entry.startYear < revised.startYear).at(-1)
    : undefined;
  if (revised && earlierLoss) {
    const missingBetween = model.series.filter((entry) => entry.status === SERIES_STATUS.MISSING
      && entry.startYear > earlierLoss.startYear && entry.startYear < revised.startYear).map((entry) => `FY ${entry.label}`);
    const gapNote = missingBetween.length > 0
      ? ` ${missingBetween.join(', ')} has no accounts filing, so the years in between cannot be described.`
      : '';
    observations.push(fact(`FY ${revised.label} reports ${revised.profitLakh < 0 ? 'a loss' : 'a profit'} of ${formatLakh(Math.abs(revised.profitLakh))}, compared with a loss of ${formatLakh(Math.abs(earlierLoss.profitLakh))} in FY ${earlierLoss.label}.${gapNote} This compares two reported years and is not a verified trend.`, [earlierLoss.recordId, revised.recordId]));
  }

  if (facts.length === 0) {
    facts.push(fact('No revised accounts or profit recovery are visible in the extract.'));
  }
  return { id: 'recovery', title: 'Recovery', facts, observations };
}

function currentPosition(model) {
  const facts = [];
  const observations = [];
  const latest = model.latest;

  if (latest) {
    facts.push(fact(`Latest accounts: FY ${latest.label} (${latest.recordId}), filed ${formatIsoDate(latest.filedIso)}. Revenue ${formatLakh(latest.revenueLakh)} (${formatCrore(latest.revenueLakh)}), profit ${formatLakh(latest.profitLakh)}.`, [latest.recordId]));
    if (latest.marginPercent !== null) {
      observations.push(fact(`Profit margin for FY ${latest.label} is ${formatPercent(latest.marginPercent, { signed: false })} of revenue.`, [latest.recordId]));
    }
    if (latest.revenueGrowthPercent !== null && latest.revenueGrowthPercent > 100) {
      observations.push(fact(`Revenue for FY ${latest.label} is ${formatPercent(latest.revenueGrowthPercent)} above the prior reported year. This is flagged for verification, so treat the latest position as provisional until the flagged items are resolved.`, [latest.recordId]));
    }
  } else {
    facts.push(fact('No reported accounts exist in the extract, so no current financial position can be stated.'));
  }

  if (model.shareholders) {
    facts.push(fact(`Shareholders in the latest annual return: ${model.shareholders.count} (as of ${formatIsoDate(model.shareholders.asOf)}, ${model.shareholders.sourceId}).`, [model.shareholders.sourceId]));
  }
  return { id: 'current', title: 'Current position', facts, observations };
}

function issuesRequiringAttention(model) {
  const facts = [];
  const observations = [];
  const counts = model.issueCounts;
  facts.push(fact(`${counts.total} items were detected: ${counts.critical} critical, ${counts.high} high, ${counts.medium} medium and ${counts.informational} informational.`));

  const priority = model.issues.filter((issue) => issue.severity === SEVERITY.CRITICAL || issue.severity === SEVERITY.HIGH || issue.severity === SEVERITY.MEDIUM);
  for (const issue of priority) {
    facts.push(fact(`${issue.id} (${issue.severity}): ${issue.title}.`, issue.sourceIds));
  }

  observations.push(fact('These are potential anomalies that need checking against source documents. None is treated as proven misconduct. Each issue lists the rule that raised it and the recommended verification step.'));
  return { id: 'attention', title: 'Issues requiring attention', facts, observations };
}

/** @param {object} model a company model built by buildCompanyModel (status 'ready') */
export function buildCompanyStory(model) {
  if (!model || model.status !== 'ready') {
    return { sections: [] };
  }
  const sections = [
    foundation(model),
    expansion(model),
    setbacks(model),
    management(model),
    recovery(model),
    currentPosition(model),
    issuesRequiringAttention(model),
  ];
  return { sections };
}
