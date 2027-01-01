// Converts the financial series into rows for charts. Missing years keep their place with null values,
// so charts show a gap instead of a misleading zero.

import { SERIES_STATUS } from './financialSeries.js';

/** "2016-17" -> "16-17" for compact axis labels. */
export function shortFiscalLabel(label) {
  return `${label.slice(2, 4)}-${label.slice(5)}`;
}

export function buildChartRows(model) {
  return model.series.map((entry) => {
    const reported = entry.status === SERIES_STATUS.REPORTED;
    return {
      label: entry.label,
      shortLabel: shortFiscalLabel(entry.label),
      status: entry.status,
      recordId: entry.recordId,
      isRevised: entry.isRevised,
      revenue: reported ? entry.revenueLakh : null,
      profit: reported ? entry.profitLakh : null,
      margin: reported ? entry.marginPercent : null,
      revenueGrowth: entry.revenueGrowthPercent,
      profitChange: entry.profitChangeLakh,
      profitChangePercent: entry.profitChangePercent,
    };
  });
}
