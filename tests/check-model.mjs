import { readFileSync } from 'node:fs';
import { buildCompanyModel } from '../src/processing/companyModel.js';

const source = JSON.parse(readFileSync(new URL('../src/data/filings.json', import.meta.url), 'utf8'));
const model = buildCompanyModel(source);
console.log(JSON.stringify({
  status: model.status,
  error: model.error,
  latestFY: model.latestFY,
  counts: model.counts,
  series: model.series.map((e) => [e.label, e.status, e.recordId, e.revenueLakh, e.profitLakh, e.marginPercent, e.revenueGrowthPercent, e.profitChangePercent, e.comparisonNote]),
  issues: model.issues.map((i) => [i.id, i.severity, i.title, i.sourceIds]),
  timeline: model.timeline.map((t) => [t.iso, t.type, t.title, t.flagged]),
  directors: model.directors,
  shareholders: model.shareholders,
  statuses: model.records.map((r) => [r.id, r.index, r.status?.label, r.revenueLakh, r.profitLakh]),
}, null, 1));
