import { Link } from 'react-router-dom';
import { LEGALIZATION_PAGES } from '../../../constants/legalizationPages.js';
import { PATHS } from '../../../constants/paths.js';
import { StatisticsPanel } from './StatisticsPanel.jsx';

export function Overview() {
  return (
    <div className="space-y-6">
      <StatisticsPanel />
      <section>
        <h2 className="mb-3 text-lg font-bold">Manage</h2>
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {LEGALIZATION_PAGES.filter(({ path }) => path).map(({ path, label }) => (
            <li key={path}>
              <Link
                to={`${PATHS.ADMIN}/legalization/${path}`}
                className="flex min-h-13 items-center rounded-lg border border-line bg-white px-4 font-medium transition-colors hover:border-primary"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
