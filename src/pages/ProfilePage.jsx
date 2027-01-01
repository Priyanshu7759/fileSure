import { Building2, Users, Landmark, Coins, Info } from 'lucide-react';
import Card, { CardHeader } from '../components/common/Card.jsx';
import KpiCard from '../components/common/KpiCard.jsx';
import { EmptyState } from '../components/common/StatesPanel.jsx';
import Badge from '../components/common/Badge.jsx';
import { formatCrore, formatIsoDate, formatInteger, formatLakh, formatRupees } from '../utils/format.js';

export default function ProfilePage({ model, dataset }) {
  const { company, directors, shareholders, records } = model;
  const usable = (record) => !record.malformed && !record.excluded;
  const allotments = records.filter((record) => usable(record) && record.form === 'Share allotment' && record.filedIso);
  const loans = records.filter((record) => usable(record) && (record.form === 'Loan registered' || record.form === 'Loan repaid') && record.filedIso);

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Company profile</p>
        <h2 className="mt-1 text-xl font-bold">{company.name}</h2>
        {company.note ? <p className="mt-2 text-sm text-navy-600">{company.note}</p> : null}
      </div>

      <section aria-label="Profile summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Incorporated"
          value={company.incorporationIso ? formatIsoDate(company.incorporationIso) : 'Not in extract'}
          missing={!company.incorporationIso}
          icon={Building2}
        />
        <KpiCard
          label="Share capital at incorporation"
          value={company.shareCapitalInr !== null ? formatRupees(company.shareCapitalInr) : 'Not stated'}
          missing={company.shareCapitalInr === null}
          icon={Coins}
        />
        <KpiCard
          label="Current directors"
          value={directors.current.length}
          icon={Users}
          hint={directors.current.join(', ') || 'None recorded'}
        />
        <KpiCard
          label="Shareholders (latest return)"
          value={shareholders ? formatInteger(shareholders.count) : 'Not reported'}
          missing={!shareholders}
          hint={shareholders ? `As of ${formatIsoDate(shareholders.asOf)}, filing ${shareholders.sourceId}` : undefined}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader eyebrow="Directors" title="Board history" description="Derived from the incorporation record and director joined and left filings." />
          <div className="px-5 py-5 sm:px-6">
            {directors.history.length === 0 ? (
              <EmptyState title="No director records" message="The extract has no incorporation or director filings." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {directors.history.map((item) => (
                  <li key={`${item.sourceId}-${item.name}-${item.kind}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-navy-900">{item.name}</p>
                      <p className="text-xs text-navy-400">
                        {item.event} {item.iso ? `on ${formatIsoDate(item.iso)}` : ''} · {item.sourceId}
                      </p>
                    </div>
                    <Badge tone={item.kind === 'left' ? 'warning' : 'positive'}>{item.kind === 'left' ? 'Left' : 'Joined'}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader eyebrow="Capital and borrowing" title="Share allotments and loans" description="Amounts converted from the rupee values in each filing." />
          <div className="space-y-5 px-5 py-5 sm:px-6">
            {allotments.length === 0 && loans.length === 0 ? (
              <EmptyState title="No capital or loan filings" message="The extract has no share allotment or loan records." />
            ) : null}
            {allotments.map((record) => (
              <div key={record.id} className="flex items-start gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-accent-700">
                  <Coins aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-navy-900">Share allotment, {formatIsoDate(record.filedIso)}</p>
                  <p className="text-sm text-navy-600">
                    {formatInteger(record.raw.shares)} shares, {formatLakh(record.raw.raised_inr / 100000)} raised · {record.id}
                  </p>
                </div>
              </div>
            ))}
            {loans.map((record) => (
              <div key={record.id} className="flex items-start gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-navy-600">
                  <Landmark aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-navy-900">
                    {record.form} · {formatIsoDate(record.filedIso)}
                  </p>
                  <p className="text-sm text-navy-600">
                    {record.raw.lender ?? 'Lender not stated'}, {formatCrore(record.raw.amount_inr / 100000)} · {record.id}
                  </p>
                  {record.form === 'Loan repaid' ? (
                    <p className="mt-1 text-xs text-warning-700">Check the dates of this and the related registration. See data quality.</p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader eyebrow="Method" title="How these figures were produced" />
        <div className="grid gap-6 px-5 py-5 sm:px-6 md:grid-cols-2">
          <ul className="space-y-3 text-sm leading-relaxed text-navy-700">
            <li>All revenue and profit values are converted to INR lakh: rupees divided by 1,00,000, crores multiplied by 100, lakh used as given.</li>
            <li>Duplicate filing IDs with identical content are counted once. The first copy is kept.</li>
            <li>Where a year has a revised filing, the revised figures are used and the original is kept in the record.</li>
            <li>Years with no accounts filing are shown as gaps and never estimated.</li>
          </ul>
          <ul className="space-y-3 text-sm leading-relaxed text-navy-700">
            <li>Growth is calculated only between adjacent reported years.</li>
            <li>Issues are potential anomalies with a stated rule. None is treated as proven misconduct.</li>
            <li>No external service is called. Every figure comes from the loaded file.</li>
            <li className="flex gap-2 text-navy-600">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy-400" />
              Active dataset: {dataset.label}, {model.counts.filings} filing records.
            </li>
          </ul>
        </div>
      </Card>
    </div>
  );
}
