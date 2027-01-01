import { describe, expect, it } from 'vitest';
import sample from '../src/data/filings.json';
import { buildCompanyModel } from '../src/processing/companyModel.js';
import { parseSourceText } from '../src/processing/parseSource.js';
import { SERIES_STATUS } from '../src/processing/financialSeries.js';
import { parseFilingDate } from '../src/utils/dates.js';
import { parseFiscalYear } from '../src/utils/fiscalYear.js';
import { percentChange, profitMargin, toLakh } from '../src/utils/financials.js';
import { buildCompanyStory } from '../src/narrative/buildStory.js';

const accounts = (overrides = {}) => ({
  id: 'T1',
  form: 'Accounts',
  filed: '2021-10-01',
  financial_year: '2020-21',
  unit: 'lakhs',
  revenue: 100,
  profit: 5,
  ...overrides,
});

function modelWith(filings) {
  return buildCompanyModel({ company: 'Test Co', filings });
}

function findIssue(model, code) {
  return model.issues.find((issue) => issue.code === code);
}

function entryFor(model, label) {
  return model.series.find((entry) => entry.label === label);
}

describe('unit normalisation', () => {
  it('converts rupees to lakh by dividing by 100,000', () => {
    expect(toLakh(1840000, 'rupees')).toBe(18.4);
    expect(toLakh(-310000, 'rupees')).toBe(-3.1);
  });

  it('converts crores to lakh by multiplying by 100', () => {
    expect(toLakh(6.38, 'crores')).toBe(638);
    expect(toLakh(0.54, 'crores')).toBe(54);
  });

  it('keeps lakh values as provided', () => {
    expect(toLakh(96.4, 'lakhs')).toBe(96.4);
  });

  it('returns null for unsupported units and non-numeric amounts', () => {
    expect(toLakh(10, 'millions')).toBeNull();
    expect(toLakh('10', 'lakhs')).toBeNull();
    expect(toLakh(undefined, 'lakhs')).toBeNull();
  });
});

describe('calculations', () => {
  it('computes percent change and margin', () => {
    expect(percentChange(8.91, 638)).toBeCloseTo(-98.6034, 3);
    expect(percentChange(10, 0)).toBeNull();
    expect(profitMargin(54, 638)).toBeCloseTo(8.4639, 3);
    expect(profitMargin(10, 0)).toBeNull();
  });
});

describe('sample filings.json', () => {
  const model = buildCompanyModel(sample);

  it('builds a ready model with the expected years', () => {
    expect(model.status).toBe('ready');
    expect(model.company.name).toBe('Tarangini Packaging Private Limited');
    expect(model.series.map((entry) => entry.label)).toEqual([
      '2016-17', '2017-18', '2018-19', '2019-20', '2020-21', '2021-22', '2022-23', '2023-24', '2024-25',
    ]);
    expect(model.latestFY).toBe('2024-25');
  });

  it('normalises every reported year to INR lakh', () => {
    const reported = Object.fromEntries(
      model.series
        .filter((entry) => entry.status === SERIES_STATUS.REPORTED)
        .map((entry) => [entry.label, [entry.revenueLakh, entry.profitLakh]]),
    );
    expect(reported['2016-17']).toEqual([18.4, -3.1]);
    expect(reported['2017-18']).toEqual([96.4, 4.1]);
    expect(reported['2018-19']).toEqual([214.7, 18.2]);
    expect(reported['2019-20']).toEqual([198.3, -22.6]);
    expect(reported['2021-22']).toEqual([412.9, 29.8]);
    expect(reported['2022-23']).toEqual([638, 54]);
    expect(reported['2023-24']).toEqual([8.91, 0.77]);
    expect(reported['2024-25']).toEqual([1124.6, 102.3]);
  });

  it('counts the duplicated S1081 once and keeps both records', () => {
    expect(model.counts.duplicates).toBe(1);
    const copies = model.records.filter((record) => record.id === 'S1081');
    expect(copies).toHaveLength(2);
    expect(copies.map((record) => record.role)).toEqual(['counted', 'duplicate']);
    expect(entryFor(model, '2018-19').revenueLakh).toBe(214.7);
    const duplicate = findIssue(model, 'DUPLICATE_RECORD');
    expect(duplicate.severity).toBe('medium');
    expect(duplicate.explanation).toContain('different formats');
  });

  it('uses the revised FY 2021-22 figures and keeps the original', () => {
    const entry = entryFor(model, '2021-22');
    expect(entry.recordId).toBe('S1171');
    expect(entry.isRevised).toBe(true);
    expect(entry.revenueLakh).toBe(412.9);
    expect(entry.profitLakh).toBe(29.8);
    expect(entry.originalRecord.id).toBe('S1166');
    expect(entry.originalRecord.revenueLakh).toBe(402.9);
    expect(entry.originalRecord.profitLakh).toBe(31.5);
    expect(findIssue(model, 'REVISED_ACCOUNTS')?.severity).toBe('informational');
  });

  it('shows FY 2020-21 as missing with no figures and no growth into the next year', () => {
    const missing = entryFor(model, '2020-21');
    expect(missing.status).toBe(SERIES_STATUS.MISSING);
    expect(missing.revenueLakh).toBeNull();
    expect(missing.profitLakh).toBeNull();
    expect(entryFor(model, '2021-22').revenueGrowthPercent).toBeNull();
    expect(findIssue(model, 'MISSING_FINANCIAL_YEAR')?.title).toContain('2020-21');
  });

  it('calculates the FY 2023-24 revenue decline and flags it as a potential anomaly', () => {
    const entry = entryFor(model, '2023-24');
    expect(entry.revenueGrowthPercent).toBeCloseTo(-98.6, 1);
    const decline = findIssue(model, 'REVENUE_DECLINE');
    expect(decline.severity).toBe('high');
    expect(decline.sourceIds).toEqual(['S1204', 'S1239']);
    expect(decline.explanation).toContain('potential anomaly');
  });

  it('flags the loan repayment that predates the registration without concluding fraud', () => {
    const loan = findIssue(model, 'LOAN_CHRONOLOGY');
    expect(loan.sourceIds).toEqual(['S1190', 'S1102']);
    expect(loan.explanation).toContain('does not establish');
    expect(loan.explanation).toContain('No wrongdoing is assumed');
  });

  it('records the director changes on the same date', () => {
    expect(model.directors.current).toEqual(['Meera Joshi', 'Farah Khan']);
    const timeline = model.timeline.filter((event) => event.iso === '2020-12-02');
    expect(timeline.map((event) => event.title)).toEqual(
      expect.arrayContaining(['Arvind Rao left as director', 'Farah Khan joined as director']),
    );
  });

  it('marks flagged events on the timeline', () => {
    const flagged = model.timeline.filter((event) => event.flagged).map((event) => event.sourceIds[0]);
    expect(flagged).toEqual(expect.arrayContaining(['S1190', 'S1102', 'S1204', 'S1239', 'S1266']));
  });

  it('counts issues by severity consistently with the list', () => {
    const { total, critical, high, medium, informational } = model.issueCounts;
    expect(total).toBe(model.issues.length);
    expect(critical + high + medium + informational).toBe(total);
  });

  it('reports the net loss years', () => {
    const losses = findIssue(model, 'NET_LOSS_YEARS');
    expect(losses.sourceIds).toEqual(['S1014', 'S1129']);
  });

  it('gives every issue a detection rule and a verification action', () => {
    for (const issue of model.issues) {
      expect(issue.detectionRule).toBeTruthy();
      expect(issue.verificationAction).toBeTruthy();
    }
  });

  it('produces a story with the required sections and cited facts', () => {
    const story = buildCompanyStory(model);
    expect(story.sections.map((section) => section.id)).toEqual([
      'foundation', 'expansion', 'setbacks', 'management', 'recovery', 'current', 'attention',
    ]);
    const cited = story.sections.flatMap((section) => section.facts.flatMap((fact) => fact.sourceIds));
    const knownIds = new Set(model.records.map((record) => record.id));
    for (const id of cited) {
      expect(knownIds.has(id)).toBe(true);
    }
  });
});

describe('edge cases', () => {
  it('handles an empty filings array without crashing', () => {
    const model = modelWith([]);
    expect(model.status).toBe('ready');
    expect(model.series).toEqual([]);
    expect(model.latestFY).toBeNull();
    expect(model.issues).toEqual([]);
  });

  it('excludes accounts with missing revenue and reports it as critical', () => {
    const { revenue, ...withoutRevenue } = accounts({ id: 'M1', financial_year: '2020-21' });
    const model = modelWith([withoutRevenue]);
    const issue = findIssue(model, 'MISSING_REQUIRED_FIELD');
    expect(issue.severity).toBe('critical');
    expect(issue.explanation).toContain('revenue');
    expect(model.records[0].valuesUsable).toBe(false);
    expect(model.series).toEqual([expect.objectContaining({ status: SERIES_STATUS.EXCLUDED })]);
  });

  it('excludes accounts with missing profit', () => {
    const { profit, ...withoutProfit } = accounts({ id: 'M2' });
    const model = modelWith([withoutProfit]);
    expect(findIssue(model, 'MISSING_REQUIRED_FIELD').explanation).toContain('profit');
    expect(model.records[0].usedInTrend).toBe(false);
  });

  it('excludes accounts with an unsupported unit', () => {
    const model = modelWith([accounts({ id: 'U1', unit: 'millions' })]);
    const issue = findIssue(model, 'UNSUPPORTED_UNIT');
    expect(issue.severity).toBe('critical');
    expect(issue.title).toContain('millions');
    expect(model.records[0].usedInTrend).toBe(false);
  });

  it('excludes both copies when one filing ID has conflicting content', () => {
    const model = modelWith([
      accounts({ id: 'C1', revenue: 100 }),
      accounts({ id: 'C1', revenue: 250 }),
    ]);
    expect(findIssue(model, 'CONFLICTING_DUPLICATE_ID').severity).toBe('critical');
    expect(model.records.every((record) => record.excluded)).toBe(true);
    expect(model.series).toEqual([expect.objectContaining({ status: SERIES_STATUS.EXCLUDED })]);
  });

  it('flags invalid calendar dates and unknown date formats', () => {
    const model = modelWith([
      accounts({ id: 'D1', filed: '2019-02-30' }),
      accounts({ id: 'D2', filed: '31/04/2020', financial_year: '2019-20' }),
      accounts({ id: 'D3', filed: 'next Tuesday', financial_year: '2018-19' }),
    ]);
    const dateIssues = model.issues.filter((issue) => issue.code === 'INVALID_DATE');
    expect(dateIssues).toHaveLength(3);
    expect(model.timeline.every((event) => event.iso)).toBe(true);
  });

  it('accepts a day-first date and resolves it to ISO', () => {
    expect(parseFilingDate('29/10/2019')).toEqual({ valid: true, iso: '2019-10-29', format: 'DD/MM/YYYY', reason: null });
    expect(parseFilingDate('2019-10-29').iso).toBe('2019-10-29');
    expect(parseFilingDate('').valid).toBe(false);
  });

  it('keeps negative profits and warns with a loss finding', () => {
    const model = modelWith([accounts({ id: 'N1', profit: -40, revenue: 100, financial_year: '2019-20' })]);
    expect(entryFor(model, '2019-20').profitLakh).toBe(-40);
    expect(findIssue(model, 'NET_LOSS_YEARS').explanation).toContain('40.0 lakh');
  });

  it('flags very large values as a probable unit error', () => {
    const model = modelWith([accounts({ id: 'L1', unit: 'rupees', revenue: 1e13, profit: 1e10 })]);
    expect(findIssue(model, 'LARGE_VALUE').severity).toBe('medium');
  });

  it('reports a missing financial year as a gap instead of inventing one', () => {
    const model = modelWith([
      accounts({ id: 'F1', financial_year: '2019-20' }),
      accounts({ id: 'F2', financial_year: '2021-22', filed: '2022-10-01' }),
    ]);
    expect(entryFor(model, '2020-21').status).toBe(SERIES_STATUS.MISSING);
    expect(findIssue(model, 'MISSING_FINANCIAL_YEAR')).toBeTruthy();
  });

  it('rejects inconsistent fiscal year labels', () => {
    expect(parseFiscalYear('2021-23').valid).toBe(false);
    expect(parseFiscalYear('2021-22')).toMatchObject({ valid: true, startYear: 2021, label: '2021-22' });
    const model = modelWith([accounts({ id: 'Y1', financial_year: '2021-23' })]);
    expect(findIssue(model, 'INVALID_FISCAL_YEAR')).toBeTruthy();
  });

  it('keeps conflicting accounts for one year out of the trend', () => {
    const model = modelWith([
      accounts({ id: 'A1', revenue: 100, profit: 5, filed: '2021-10-01' }),
      accounts({ id: 'A2', revenue: 120, profit: 8, filed: '2021-11-01' }),
    ]);
    expect(findIssue(model, 'CONFLICTING_ACCOUNTS').severity).toBe('critical');
    expect(entryFor(model, '2020-21').status).toBe(SERIES_STATUS.CONFLICT);
  });

  it('never throws on malformed entries inside the filings array', () => {
    const model = modelWith([null, 'text', 42, [], accounts({ id: 'OK1' })]);
    expect(model.status).toBe('ready');
    expect(model.records.filter((record) => record.malformed)).toHaveLength(4);
    expect(model.series.map((entry) => entry.recordId)).toEqual(['OK1']);
  });

  it('returns an error model when filings is not an array', () => {
    expect(buildCompanyModel({ company: 'X', filings: 'nope' })).toMatchObject({ status: 'error' });
    expect(buildCompanyModel(null)).toMatchObject({ status: 'error' });
    expect(buildCompanyModel([])).toMatchObject({ status: 'error' });
  });

  it('reports malformed JSON text as a message instead of throwing', () => {
    const result = parseSourceText('{ "filings": [ ');
    expect(result.ok).toBe(false);
    expect(result.error).toContain('not valid JSON');
    expect(parseSourceText('   ').ok).toBe(false);
  });

  it('handles unknown form types without crashing', () => {
    const model = modelWith([{ id: 'X1', form: 'Charge modification', filed: '2020-01-01' }]);
    expect(findIssue(model, 'UNKNOWN_FORM').severity).toBe('informational');
    expect(model.records[0].status.label).toBe('Recorded');
  });
});
