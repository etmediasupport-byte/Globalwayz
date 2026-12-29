import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { PATHS } from '../../../constants/paths.js';
import { getStatistics } from '../../../services/legalizationService.js';
import { formatNumber } from '../dashboard/format.js';
import { LEGALIZATION_KEY } from './useLegalization.js';

const GROUPS = [
  {
    title: 'Applications',
    items: [
      { key: 'pendingApplications', label: 'Pending', page: 'applications' },
      { key: 'processingApplications', label: 'Processing', page: 'applications' },
      { key: 'completedApplications', label: 'Completed', page: 'applications' },
      { key: 'totalEnquiries', label: 'Total enquiries', page: 'applications?tab=enquiries' },
    ],
  },
  {
    title: 'What you offer',
    items: [
      { key: 'totalServices', label: 'Total services', page: 'services' },
      { key: 'activeCountries', label: 'Active countries', page: 'countries' },
      { key: 'activeStates', label: 'Active states', page: 'states-and-cities' },
    ],
  },
];

/** Live counts from the database. Shown on the main dashboard and the module's overview. */
export function StatisticsPanel({ heading: Heading = 'h2', title }) {
  const { data, error, refetch } = useQuery({
    queryKey: [...LEGALIZATION_KEY, 'statistics'],
    queryFn: getStatistics,
  });

  if (error) {
    return (
      <LoadError title="The statistics could not be loaded" error={error} onRetry={refetch} />
    );
  }
  return (
    <section className="rounded-xl border border-line bg-white p-5 sm:p-6">
      {title && <Heading className="mb-5 text-lg font-bold">{title}</Heading>}
      <div className="grid gap-8 lg:grid-cols-[4fr_3fr]">
        {GROUPS.map(({ title: groupTitle, items }) => (
          <div key={groupTitle}>
            <h3 className="text-muted">{groupTitle}</h3>
            <ul className="mt-2 grid grid-cols-2 gap-x-6 sm:flex sm:gap-0">
              {items.map(({ key, label, page }) => (
                <li key={key} className="flex-1 border-t-2 border-line sm:pr-4">
                  <Link
                    to={`${PATHS.ADMIN}/legalization/${page}`}
                    className="group block py-3"
                  >
                    <span className="block font-display text-4xl font-extrabold">
                      {data ? formatNumber(data[key]) : '–'}
                    </span>
                    <span className="mt-1 block group-hover:underline">{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
