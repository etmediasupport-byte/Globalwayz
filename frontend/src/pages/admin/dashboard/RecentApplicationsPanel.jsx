import { Link } from 'react-router-dom';
import { EmptyState, Panel } from '../../../components/ui/Panel.jsx';
import { formatShortDate } from './format.js';
import { STAGE_LABELS } from './stages.js';

export function RecentApplicationsPanel({ applications }) {
  return (
    <Panel
      title="Latest visa applications"
      className="lg:col-span-2"
      action={
        <Link to="applications" className="font-semibold text-primary hover:underline">
          View all
        </Link>
      }
    >
      {applications.length === 0 ? (
        <EmptyState title="No applications yet">
          New applications will appear here as soon as they are started.
        </EmptyState>
      ) : (
        <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
          <table className="w-full min-w-xl text-left">
            <thead className="text-sm text-muted">
              <tr>
                {['Reference', 'Customer', 'Destination', 'Status', 'Received'].map((heading) => (
                  <th key={heading} scope="col" className="pr-4 pb-2.5 font-medium last:pr-0">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {applications.map((item) => (
                <tr key={item.id} className="border-t border-line">
                  <td className="py-3.5 pr-4 font-semibold text-primary">{item.reference}</td>
                  <td className="py-3.5 pr-4">{item.customer}</td>
                  <td className="py-3.5 pr-4">{item.destination}</td>
                  <td className="py-3.5 pr-4">
                    <span className="rounded-full bg-mist px-3 py-1 text-sm font-semibold">
                      {STAGE_LABELS[item.status]}
                    </span>
                  </td>
                  <td className="py-3.5 whitespace-nowrap">{formatShortDate(item.receivedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
