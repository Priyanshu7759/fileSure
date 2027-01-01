import Card from '../common/Card.jsx';

function SourceChips({ ids }) {
  if (!ids || ids.length === 0) return null;
  return (
    <span className="mt-1 inline-flex flex-wrap gap-1.5">
      {ids.map((id, position) => (
        <span key={`${id}-${position}`} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold tabular text-navy-600">
          {id}
        </span>
      ))}
    </span>
  );
}

/**
 * Company story. Reported facts and analytical observations are visually separated,
 * and every line lists the filings it depends on.
 */
export default function StorySections({ sections }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {sections.map((section) => (
        <Card key={section.id} className="flex flex-col p-5 sm:p-6" aria-labelledby={`story-${section.id}`}>
          <h3 id={`story-${section.id}`} className="text-base font-bold">
            {section.title}
          </h3>

          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-navy-400">Reported facts</p>
          <ul className="mt-2 space-y-2.5 text-sm leading-relaxed text-navy-800">
            {section.facts.map((item, index) => (
              <li key={index} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-navy-400" />
                <span className="min-w-0">
                  {item.text}
                  <SourceChips ids={item.sourceIds} />
                </span>
              </li>
            ))}
          </ul>

          {section.observations.length > 0 ? (
            <>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-700">Analytical observations</p>
              <ul className="mt-2 space-y-2.5 rounded-xl bg-accent-50/60 p-3.5 text-sm leading-relaxed text-navy-700">
                {section.observations.map((item, index) => (
                  <li key={index} className="flex gap-2.5">
                    <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-accent-500" />
                    <span className="min-w-0">
                      {item.text}
                      <SourceChips ids={item.sourceIds} />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
