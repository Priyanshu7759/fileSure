// Shared colours and axis styling for Recharts. Keep in sync with the Tailwind theme in styles.css.
export const CHART_COLORS = Object.freeze({
  revenue: '#6d28d9',
  profitPositive: '#16a34a',
  profitNegative: '#dc2626',
  margin: '#7c3aed',
  grid: '#e2e8f0',
  axis: '#64748b',
  zero: '#94a3b8',
  gap: '#d97706',
});

export const AXIS_TICK = Object.freeze({ fontSize: 12, fill: CHART_COLORS.axis });
