import { useMemo } from 'react';
import { IndianRupee, Percent, ShieldAlert, Wallet } from 'lucide-react';
import { buildCompanyStory } from '../narrative/buildStory.js';
import { buildChartRows } from '../processing/chartData.js';
import { SERIES_STATUS } from '../processing/financialSeries.js';
import { formatLakh, formatPercent, formatSignedLakh } from '../utils/format.js';
import Card, { CardHeader } from '../components/common/Card.jsx';
import KpiCard from '../components/common/KpiCard.jsx';
import GroupedBarChart from '../components/charts/GroupedBarChart.jsx';
import { CHART_COLORS } from '../components/charts/chartTheme.js';
import StorySections from '../components/overview/StorySections.jsx';
import DataQualitySummary from '../components/overview/DataQualitySummary.jsx';
import Timeline, { TimelineLegend } from '../components/timeline/Timeline.jsx';
import { EmptyState } from '../components/common/StatesPanel.jsx';

const CHART_SERIES = [
  { key: 'revenue', label: 'Revenue', color: CHART_COLORS.revenue },
  { key: 'profit', label: 'Profit / (loss)', color: CHART_COLORS.profitPositive, signedColors: true },
];

function kpiFor(entry, field) {
  if (!entry) return { value: 'No accounts', missing: true };
  if (entry.status !== SERIES_STATUS.REPORTED) {
    return { value: entry.status === SERIES_STATUS.MISSING ? 'No filing' : 'Excluded', missing: true };
  }
  return { value: formatLakh(entry[field]) };
}

export default function OverviewPage({ model, selectedFY, selectedEntry, onNavigate }) {
  const story = useMemo(() => buildCompanyStory(model), [model]);
  const chartRows = useMemo(() => buildChartRows(model), [model]);

  const isLatest = selectedFY === null || selectedFY === model.latestFY;
  const yearLabel = selectedFY ? `FY ${selectedFY}` : 'selected year';
  const revenueKpi = kpiFor(selectedEntry, 'revenueLakh');
  const profitKpi = kpiFor(selectedEntry, 'profitLakh');
  const reportedSelected = selectedEntry?.status === SERIES_STATUS.REPORTED;
  const profitTone = reportedSelected ? (selectedEntry.profitLakh < 0 ? 'critical' : 'positive') : 'default';
  const marginValue = reportedSelected && selectedEntry.marginPercent !== null
    ? formatPercent(selectedEntry.marginPercent, { signed: false })
    : 'n/a';
  const { critical, high, medium, total } = model.issueCounts;

  const missingLabels = model.series.filter((entry) => entry.status === SERIES_STATUS.MISSING).map((entry) => `FY ${entry.label}`);
  const revisedEntries = model.series.filter((entry) => entry.isRevised && entry.originalRecord);

  return (
    <div className="space-y-6">
      <section aria-label="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={isLatest ? 'Latest revenue' : `Revenue, ${yearLabel}`}
          value={revenueKpi.value}
          missing={revenueKpi.missing}
          icon={IndianRupee}
          hint={reportedSelected ? `Filing ${selectedEntry.recordId}${selectedEntry.isRevised ? ' (revised)' : ''}` : 'Not estimated'}
        />
        <KpiCard
          label={isLatest ? 'Latest profit' : `Profit, ${yearLabel}`}
          value={profitKpi.value}
          missing={profitKpi.missing}
          tone={profitTone}
          icon={Wallet}
          hint={reportedSelected && selectedEntry.profitChangeLakh !== null
            ? `Change from prior year: ${formatSignedLakh(selectedEntry.profitChangeLakh)} lakh`
            : 'No prior-year comparison'}
        />
        <KpiCard
          label="Profit margin"
          value={marginValue}
          missing={marginValue === 'n/a'}
          tone={reportedSelected && selectedEntry.marginPercent < 0 ? 'critical' : 'default'}
          icon={Percent}
          hint="Profit as a share of revenue"
        />
        <KpiCard
          label="Detected issues"
          value={total}
          tone={critical + high > 0 ? 'warning' : 'default'}
          icon={ShieldAlert}
          hint={`${critical} critical, ${high} high, ${medium} medium`}
        />
      </section>

      <Card>
        <CardHeader
          eyebrow="Revenue and profit"
          title="Year-by-year results (INR lakh)"
          description={missingLabels.length > 0
            ? `${missingLabels.join(', ')} has no accounts filing in the extract. It is shown as a gap and not estimated.`
            : 'Every year reported in the extract.'}
          action={
            <button type="button" onClick={() => onNavigate('financials')} className="btn-secondary">
              Full financials
            </button>
          }
        />
        <div className="px-3 pb-5 pt-4 sm:px-6">
          <GroupedBarChart
            rows={chartRows}
            series={CHART_SERIES}
            ariaLabel="Bar chart of revenue and profit by financial year in INR lakh"
            height={300}
          />
          {revisedEntries.length > 0 ? (
            <p className="mt-4 rounded-xl bg-accent-50/60 px-4 py-3 text-xs leading-relaxed text-navy-700">
              {revisedEntries.map((entry) => `FY ${entry.label} uses revised accounts (${entry.recordId}). The original (${entry.originalRecord.id}) is kept in the filing history.`).join(' ')}
            </p>
          ) : null}
        </div>
      </Card>

      <section aria-labelledby="story-heading" className="space-y-4">
        <div>
          <p className="eyebrow">Narrative</p>
          <h2 id="story-heading" className="mt-1 text-xl font-bold">The company story</h2>
          <p className="mt-1 text-sm text-navy-600">
            Reported facts are listed first. Analytical observations are marked separately. Each line cites its filings.
          </p>
        </div>
        {story.sections.length > 0 ? (
          <StorySections sections={story.sections} />
        ) : (
          <EmptyState title="No story yet" message="The story is generated once the extract contains usable filings." />
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card>
          <CardHeader
            eyebrow="Company timeline"
            title="What happened, in order"
            description="Incorporation, accounts, share and loan events, director changes and revised accounts."
            action={
              <button type="button" onClick={() => onNavigate('filings')} className="btn-secondary">
                Filing register
              </button>
            }
          />
          <div className="space-y-4 px-5 py-5 sm:px-6">
            <TimelineLegend />
            <div className="max-h-[520px] overflow-y-auto pr-2">
              <Timeline events={model.timeline} compact />
            </div>
          </div>
        </Card>

        <DataQualitySummary
          issues={model.issues}
          counts={model.issueCounts}
          onOpen={() => onNavigate('data-quality')}
        />
      </div>
    </div>
  );
}
