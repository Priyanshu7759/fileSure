import { FileText, LayoutDashboard, Building2, ShieldCheck, TrendingUp } from 'lucide-react';

/** Sidebar destinations. `id` is the hash route (#/overview, #/financials, ...). */
export const ROUTES = Object.freeze([
  { id: 'overview', label: 'Overview', description: 'The company story in one screen', icon: LayoutDashboard },
  { id: 'financials', label: 'Financial performance', description: 'Revenue, profit and growth by year', icon: TrendingUp },
  { id: 'filings', label: 'Filings and events', description: 'Searchable filing register and timeline', icon: FileText },
  { id: 'data-quality', label: 'Data quality', description: 'Detected issues and how to verify them', icon: ShieldCheck },
  { id: 'profile', label: 'Company profile', description: 'Directors, share capital and method', icon: Building2 },
]);

export function findRoute(id) {
  return ROUTES.find((route) => route.id === id) ?? ROUTES[0];
}
