import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { ListPanel } from '../../../components/tables/ListPanel.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { Panel } from '../../../components/ui/Panel.jsx';
import {
  addApplicationEvent,
  getApplication,
  listItems,
} from '../../../services/legalizationService.js';
import { formatDateTime } from '../../../utils/dates.js';
import { ApplicationDetails } from './ApplicationDetails.jsx';
import { StatusBadge } from './StatusBadge.jsx';
import { APPLICATION_STATUSES } from './statuses.js';
import { LEGALIZATION_KEY, useRefresh } from './useLegalization.js';

const COLUMNS = [
  { label: 'Reference', render: (row) => row.reference },
  { label: 'Customer', render: (row) => row.customerName },
  { label: 'Service', render: (row) => row.service.name },
  { label: 'Last changed', render: (row) => formatDateTime(row.updatedAt) },
  {
    label: 'Status',
    render: (row) => <StatusBadge statuses={APPLICATION_STATUSES} status={row.status} />,
  },
];

const EVENT_FIELDS = [
  { name: 'status', label: 'Status', kind: 'select', options: APPLICATION_STATUSES },
  {
    name: 'note',
    label: 'Note',
    kind: 'textarea',
    optional: true,
    hint: 'The customer sees this if update emails are turned on.',
  },
];

function History({ events }) {
  return (
    <ol className="space-y-6 border-l-2 border-line pl-5">
      {events.map(({ id, status, note, createdAt, createdBy }) => (
        <li key={id} className="relative">
          <span
            aria-hidden="true"
            className="absolute top-2 -left-[1.7rem] size-3 rounded-full bg-primary"
          />
          <StatusBadge statuses={APPLICATION_STATUSES} status={status} />
          {note && <p className="mt-2 wrap-anywhere whitespace-pre-line">{note}</p>}
          <p className="mt-1 text-sm text-muted">
            {formatDateTime(createdAt)}
            {createdBy && `, ${createdBy.email}`}
          </p>
        </li>
      ))}
    </ol>
  );
}

function TrackedApplication({ id, onBack }) {
  const refresh = useRefresh();
  const { data, error, refetch } = useQuery({
    queryKey: [...LEGALIZATION_KEY, 'application', id],
    queryFn: ({ signal }) => getApplication(id, { signal }),
  });

  const save = async (values) => {
    await addApplicationEvent(id, values);
    toast.success('Update saved');
    await refresh();
  };

  return (
    <>
      <Button variant="outline" onClick={onBack} className="mb-5">
        <ArrowLeft aria-hidden="true" className="size-5" />
        All applications
      </Button>
      {error && (
        <LoadError title="The application could not be loaded" error={error} onRetry={refetch} />
      )}
      {!data && !error && <p role="status">Loading…</p>}
      {data && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          <div className="space-y-5">
            {!data.archivedAt && (
              <Panel title="Add an update">
                <RecordForm
                  key={data.events.length}
                  fields={EVENT_FIELDS}
                  values={{ status: data.status }}
                  optionsFor={({ options }) => options}
                  onSave={save}
                />
              </Panel>
            )}
            <Panel title="History">
              <History events={data.events} />
            </Panel>
          </div>
          <Panel title={data.reference}>
            <ApplicationDetails application={data} />
          </Panel>
        </div>
      )}
    </>
  );
}

export function Tracking() {
  const [searchParams, setSearchParams] = useSearchParams();
  const id = searchParams.get('application');
  if (id) return <TrackedApplication key={id} id={id} onBack={() => setSearchParams({})} />;

  return (
    <ListPanel
      title="Find an application"
      searchHint="Reference, name, email or phone"
      queryKey={[...LEGALIZATION_KEY, 'applications']}
      fetchPage={(params, options) => listItems('applications', params, options)}
      filters={[{ name: 'status', label: 'Status', options: APPLICATION_STATUSES }]}
      columns={COLUMNS}
      emptyText="Applications appear here once they are added."
      renderActions={(row) => (
        <Button
          variant="outline"
          aria-label={`Track ${row.reference}`}
          onClick={() => setSearchParams({ application: row.id })}
        >
          Track
        </Button>
      )}
    />
  );
}
