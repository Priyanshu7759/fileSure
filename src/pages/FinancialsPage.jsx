import { useMemo } from 'react';
import { buildChartRows } from '../processing/chartData.js';
import { SERIES_STATUS } from '../processing/financialSeries.js';
import { SUPPORTED_UNITS } from '../utils/financials.js';
import Card, { CardHeader } from '../components/common/Card.jsx';
import GroupedBarChart from '../components/charts/GroupedBarChart.jsx';
import MarginLineChart from '../components/charts/MarginLineChart.jsx';
import GrowthBars from '../components/charts/GrowthBars.jsx';
import { CHART_COLORS } from '../components/charts/chartTheme.js';
import FinancialRecordsTable from '../components/financials/FinancialRecordsTable.jsx';
import { EmptyState } from '../components/common/StatesPanel.jsx';

const REVENUE_SERIES = [{ key: 'revenue', label: 'Revenue', color: CHART_COLORS.revenue }];
const PROFIT_SERIES = [{ key: 'profit', label: 'Profit / (loss)', color: CHART_COLORS.profitPositive, signedColors: true }];

export default function FinancialsPage({ model, selectedFY, onSelectFY }) {
  const chartRows = useMemo(() => buildChartRows(model), [model]);
  const hasSeries = model.series.length > 0;
  const missingLabels = model.series.filter((entry) => entry.status === SERIES_STATUS.MISSING).map((entry) => entry.label);
  const reportedCount = model.series.filter((entry) => entry.status === SERIES_STATUS.REPORTED).length;

  if (!hasSeries) {
    return (
      <EmptyState
        title="No accounts in this extract"
        message="Financial performance needs at least one accounts filing with a financial year, unit, revenue and profit."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Financial performance</p>
        <h2 className="mt-1 text-xl font-bold">How revenue and profit moved</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-navy-600">
          All money values are in INR lakh. Rupees are divided by 1,00,000, crores are multiplied by 100 and lakh values are
          used as filed. Units supported: {SUPPORTED_UNITS.join(', ')}. Where a year has revised accounts, the revised
          figures are used. {reportedCount} of {model.series.length} years have reported accounts.
          {missingLabels.length > 0 ? ` Missing: ${missingLabels.map((label) => `FY ${label}`).join(', ')}, shown as gaps.` : ''}
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader eyebrow="Revenue trend" title="Revenue by year (INR lakh)" />
          <div className="px-3 pb-5 pt-4 sm:px-6">
            <GroupedBarChart rows={chartRows} series={REVENUE_SERIES} ariaLabel="Revenue by financial year in INR lakh" />
          </div>
        </Card>

        <Card>
          <CardHeader eyebrow="Profit trend" title="Profit and loss by year (INR lakh)" description="Losses are shown in red." />
          <div className="px-3 pb-5 pt-4 sm:px-6">
            <GroupedBarChart rows={chartRows} series={PROFIT_SERIES} ariaLabel="Profit or loss by financial year in INR lakh" />
          </div>
        </Card>

        <Card>
          <CardHeader eyebrow="Profit margin" title="Profit as a share of revenue" description="Margin is profit divided by revenue for each reported year." />
          <div className="px-3 pb-5 pt-4 sm:px-6">
            <MarginLineChart rows={chartRows} ariaLabel="Profit margin percentage by financial year" />
          </div>
        </Card>

        <Card>
          <CardHeader
            eyebrow="Year-over-year"
            title="Growth and profit change"
            description="Compared with the previous year only when that year is reported. Bars are capped for display; printed values are exact."
          />
          <div className="grid gap-8 px-5 py-5 sm:px-6 md:grid-cols-2">
            <GrowthBars entries={model.series} field="revenueGrowthPercent" title="Revenue growth" />
            <GrowthBars entries={model.series} field="profitChangePercent" title="Profit change (%)" />
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          eyebrow="Financial records"
          title="Year-by-year records"
          description="Click a year to select it. The selection also updates the year picker and the key figures."
        />
        <div className="px-3 py-4 sm:px-5">
          <FinancialRecordsTable entries={model.series} selectedFY={selectedFY} onSelectFY={onSelectFY} />
        </div>
      </Card>
    </div>
  );
}
