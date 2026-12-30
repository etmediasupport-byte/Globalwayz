import { Link } from 'react-router-dom';
import { ListPanel } from '../../../../components/tables/ListPanel.jsx';
import { listAudit } from '../../../../services/casesService.js';
import { formatDateTime } from '../../../../utils/dates.js';
import { LEGALIZATION_KEY, useReferences } from '../useLegalization.js';
import { actorOf, eventTitle } from './caseEvents.js';
import { EventDetails } from './CaseHistory.jsx';
import { useWorkspace } from './useWorkspace.js';

const TYPES = [
  { id: 'CREATED', name: 'Received' },
  { id: 'STATUS', name: 'Status changed' },
  { id: 'NOTE', name: 'Internal note' },
  { id: 'MESSAGE', name: 'Message' },
  { id: 'EDITED', name: 'Details changed' },
  { id: 'ASSIGNED', name: 'Assigned' },
  { id: 'QUOTE_REVISED', name: 'Price changed' },
  { id: 'DOCUMENTS_REQUESTED', name: 'Documents requested' },
  { id: 'DOCUMENT_RECEIVED', name: 'Document received' },
  { id: 'DOCUMENT_CHECKED', name: 'Document checked' },
  { id: 'FILE_OPENED', name: 'Document downloaded' },
  { id: 'ARCHIVED', name: 'Archived' },
  { id: 'RESTORED', name: 'Restored' },
  { id: 'EXPORTED', name: 'List exported' },
];

function About({ about }) {
  const { casePath } = useWorkspace();
  if (!about) return 'Lists';
  return (
    <>
      <Link to={casePath(about.kind, about.id)} className="whitespace-nowrap underline">
        {about.reference}
      </Link>
      <span className="block text-sm font-normal wrap-anywhere text-muted">{about.customer}</span>
    </>
  );
}

const COLUMNS = [
  { label: 'About', render: (row) => <About about={row.case} /> },
  { label: 'When', render: (row) => formatDateTime(row.createdAt) },
  { label: 'Who', render: (row) => <span className="wrap-anywhere">{actorOf(row)}</span> },
  {
    label: 'What',
    render: (row) => (
      <div className="min-w-60 wrap-anywhere">
        {eventTitle(row)}
        <EventDetails {...row} />
      </div>
    ),
  },
];

/** What happened to every enquiry and application. Nothing here can be changed. */
export function AuditTrail() {
  const { data: references } = useReferences();
  return (
    <ListPanel
      title="Audit trail"
      intro="Every action by your team, your customers and the website. Entries cannot be changed or deleted."
      hasSearch={false}
      queryKey={[...LEGALIZATION_KEY, 'audit']}
      fetchPage={(params, options) => listAudit(params, options)}
      filters={[
        { name: 'type', label: 'What', options: TYPES },
        { name: 'createdById', label: 'Who', options: references?.staff ?? [] },
        { name: 'from', label: 'From', kind: 'date' },
        { name: 'to', label: 'To', kind: 'date' },
      ]}
      columns={COLUMNS}
      emptyText="What happens to enquiries and applications appears here."
    />
  );
}
