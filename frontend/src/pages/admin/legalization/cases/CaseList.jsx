import { useMutation } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Download, Eye } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ListPanel } from '../../../../components/tables/ListPanel.jsx';
import { Badge } from '../../../../components/ui/Badge.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { IconButton } from '../../../../components/ui/IconButton.jsx';
import { exportCases, listCases, setCaseArchived } from '../../../../services/casesService.js';
import { formatDateTime } from '../../../../utils/dates.js';
import { downloadFile } from '../../../../utils/downloadFile.js';
import { formatMoney } from '../../../../utils/money.js';
import { issuedIn } from '../../../../utils/places.js';
import { translationText } from '../../../../utils/pricing.js';
import { ARCHIVED } from '../statuses.js';
import { LEGALIZATION_KEY, useChange, useReferences } from '../useLegalization.js';
import { CaseStatus } from './CaseStatus.jsx';
import { useWorkspace } from './useWorkspace.js';

const Lines = ({ first, others }) => (
  <>
    <span className="block">{first}</span>
    {others.filter(Boolean).map((text, index) => (
      <span key={index} className="block text-sm wrap-anywhere text-muted">
        {text}
      </span>
    ))}
  </>
);

const documentsText = ({ documentCount }) =>
  `${documentCount} ${documentCount === 1 ? 'document' : 'documents'}`;

const COLUMNS = [
  {
    label: 'Service',
    render: (row) => (
      <Lines
        first={row.service?.name ?? 'Not chosen'}
        others={[
          issuedIn(row) && `Issued in ${issuedIn(row)}`,
          row.country && `Used in ${row.country.name}`,
          row.visaCategory?.name,
        ]}
      />
    ),
  },
  {
    label: 'Order',
    render: (row) => (
      <Lines
        first={documentsText(row)}
        others={[
          row.processingOption?.name,
          row.translationOption && `Translation: ${translationText(row)}`,
        ]}
      />
    ),
  },
  {
    label: 'Price',
    render: ({ quote, total, currency }) =>
      total === null ? (quote ? 'Custom quote' : 'None') : formatMoney(total, currency),
  },
  { label: 'Received', render: (row) => formatDateTime(row.createdAt) },
  {
    label: 'Assigned to',
    isForAll: true,
    render: (row) =>
      row.assignedTo ? (
        <span className="wrap-anywhere">{row.assignedTo.email}</span>
      ) : (
        <span className="text-muted">Nobody</span>
      ),
  },
  { label: 'Status', render: (row) => <CaseStatus status={row.status} /> },
];

function Export({ kind, params }) {
  const file = useMutation({
    mutationFn: () => exportCases(kind, { ...params, page: undefined }),
    onSuccess: (blob) =>
      downloadFile(blob, kind === 'enquiry' ? 'enquiries.csv' : 'applications.csv'),
    onError: () => toast.error('The list could not be exported. Please try again.'),
  });
  return (
    <Button variant="outline" disabled={file.isPending} onClick={() => file.mutate()}>
      <Download aria-hidden="true" className="size-5" />
      {file.isPending ? 'Exporting…' : 'Export CSV'}
    </Button>
  );
}

/** kind: enquiry or application. action: a button beside the title. */
export function CaseList({ kind, title, emptyText, action }) {
  const navigate = useNavigate();
  const { seesAll, casePath } = useWorkspace();
  const { data: references } = useReferences();
  const archive = useChange(({ row }) => setCaseArchived(kind, row.id, !row.archivedAt));
  const {
    statuses = [],
    services = [],
    countries = [],
    states = [],
    staff = [],
  } = references ?? {};
  const isForKind = kind === 'enquiry' ? 'isForEnquiries' : 'isForApplications';

  return (
    <ListPanel
      title={title}
      rememberAs={`${kind} ${seesAll}`}
      searchHint="Name, email, phone, reference or place"
      action={(params) => (
        <div className="flex flex-wrap gap-2">
          {seesAll && <Export kind={kind} params={params} />}
          {action}
        </div>
      )}
      queryKey={[...LEGALIZATION_KEY, kind]}
      fetchPage={(params, options) => listCases(kind, params, options)}
      filters={[
        {
          name: 'status',
          label: 'Status',
          options: [...statuses.filter((status) => status[isForKind]), ARCHIVED],
        },
        { name: 'parentId', label: 'Service', options: services },
        { name: 'countryId', label: 'Used in', options: countries },
        {
          name: 'stateId',
          label: 'Issued in',
          options: states.map((state) => ({ ...state, name: state.fullName })),
        },
        ...(seesAll
          ? [
              {
                name: 'assignedTo',
                label: 'Assigned to',
                options: [{ id: 'me', name: 'Me' }, { id: 'none', name: 'Nobody' }, ...staff],
              },
            ]
          : []),
        { name: 'news', label: 'Customer', options: [{ id: 'yes', name: 'Waits for an answer' }] },
        { name: 'from', label: 'From', kind: 'date' },
        { name: 'to', label: 'To', kind: 'date' },
      ]}
      columns={[
        {
          label: 'Applicant',
          render: (row) => (
            <>
              <Link to={casePath(kind, row.id)} className="block whitespace-nowrap underline">
                {row.reference}
              </Link>
              <span className="font-normal">
                <Lines first={row.customerName ?? row.name} others={[row.email, row.phone]} />
              </span>
              {row.hasCustomerNews && <Badge tone="waiting">New from the customer</Badge>}
            </>
          ),
        },
        ...COLUMNS.filter(({ isForAll }) => seesAll || !isForAll),
      ]}
      emptyText={seesAll ? emptyText : 'What is assigned to you appears here.'}
      renderActions={(row) => (
        <>
          <IconButton
            label={`Open ${row.reference}`}
            icon={Eye}
            onClick={() => navigate(casePath(kind, row.id))}
          />
          <IconButton
            label={`${row.archivedAt ? 'Restore' : 'Archive'} ${row.reference}`}
            icon={row.archivedAt ? ArchiveRestore : Archive}
            disabled={archive.isPending}
            onClick={() =>
              archive.mutate({ row, message: row.archivedAt ? 'Restored' : 'Archived' })
            }
          />
        </>
      )}
    />
  );
}
