import { ArrowRight, CircleCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatNumber } from './format.js';

const QUEUES = [
  {
    key: 'apostilleEnquiries',
    label: 'New apostille enquiries',
    to: 'legalization/applications?tab=enquiries',
  },
  {
    key: 'apostilleApplications',
    label: 'Pending apostille applications',
    to: 'legalization/applications',
  },
  { key: 'documentsToCheck', label: 'Documents to check', to: 'documents' },
  { key: 'unassignedApplications', label: 'Visa applications with no staff', to: 'applications' },
  { key: 'partnerApprovals', label: 'Partners to approve', to: 'partners' },
  { key: 'refundRequests', label: 'Refund requests', to: 'payments' },
];

/** The first thing to act on, so it is the only strongly coloured panel on the page. */
export function AttentionPanel({ attention }) {
  const total = QUEUES.reduce((sum, { key }) => sum + attention[key], 0);

  return (
    <section className="overflow-hidden rounded-xl bg-primary text-white">
      <div aria-hidden="true" className="h-1.5 bg-brand" />
      <h2 className="flex items-center gap-3 px-5 pt-6 pb-5 text-2xl font-bold sm:px-7">
        {total === 0 && <CircleCheck aria-hidden="true" className="size-7 text-teal" />}
        {total === 0
          ? 'Nothing is waiting for you'
          : `${formatNumber(total)} ${total === 1 ? 'thing needs' : 'things need'} your attention`}
      </h2>
      <ul className="grid grid-cols-2 gap-px border-t border-white/20 bg-white/20 lg:grid-cols-3">
        {QUEUES.map(({ key, label, to }) => {
          const count = attention[key];
          return (
            <li key={key} className="bg-primary">
              <Link
                to={to}
                className="group flex h-full flex-col px-5 py-5 transition-colors hover:bg-secondary focus-visible:-outline-offset-3 focus-visible:outline-teal sm:px-7"
              >
                <span
                  className={`font-display text-4xl font-extrabold ${count === 0 ? 'text-white/60' : ''}`}
                >
                  {formatNumber(count)}
                </span>
                <span className="mt-1.5 flex items-start justify-between gap-2 text-white/85">
                  {label}
                  <ArrowRight
                    aria-hidden="true"
                    className="mt-0.5 hidden size-5 shrink-0 text-teal transition-transform group-hover:translate-x-1 sm:block"
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
