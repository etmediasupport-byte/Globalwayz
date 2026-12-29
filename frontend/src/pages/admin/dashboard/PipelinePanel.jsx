import { Panel } from '../../../components/ui/Panel.jsx';
import { formatNumber } from './format.js';
import { STAGES } from './stages.js';

/** Open applications along the same route visitors see on the home page. */
export function PipelinePanel({ pipeline }) {
  return (
    <Panel title="Where visa applications are now">
      <ol className="grid lg:grid-cols-5">
        {STAGES.map(({ key, label, hint }, index) => {
          const count = pipeline[key];
          const isLast = index === STAGES.length - 1;
          const tone = isLast
            ? 'border-teal bg-teal text-primary'
            : 'border-primary bg-primary text-white';
          return (
            <li
              key={key}
              className="relative flex items-center gap-4 pb-6 last:pb-0 lg:block lg:pr-4 lg:pb-0"
            >
              {!isLast && (
                <span
                  aria-hidden="true"
                  className="absolute top-14 bottom-0 left-7 border-l-2 border-dashed border-primary/35 lg:top-7 lg:right-0 lg:bottom-auto lg:left-14 lg:border-t-2 lg:border-l-0"
                />
              )}
              <span
                className={`relative flex h-14 min-w-14 items-center justify-center rounded-full border-2 px-3 font-display text-xl font-bold lg:inline-flex ${
                  count === 0 ? 'border-primary/35 bg-white text-muted' : tone
                }`}
              >
                {formatNumber(count)}
              </span>
              <div className="lg:mt-3">
                <h3 className="font-semibold">{label}</h3>
                <p className="text-sm text-muted">{hint}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
