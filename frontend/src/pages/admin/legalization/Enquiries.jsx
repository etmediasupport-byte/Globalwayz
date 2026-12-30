import { Archive, ArchiveRestore, Eye, FilePlus2 } from 'lucide-react';
import { useState } from 'react';
import { CONTROL } from '../../../components/forms/controlStyles.js';
import { Modal } from '../../../components/modals/Modal.jsx';
import { ListPanel } from '../../../components/tables/ListPanel.jsx';
import { DetailList } from '../../../components/ui/DetailList.jsx';
import { IconButton } from '../../../components/ui/IconButton.jsx';
import {
  listItems,
  setEnquiryStatus,
  setItemArchived,
} from '../../../services/legalizationService.js';
import { answerRows } from '../../../utils/answerFields.js';
import { formatDateTime } from '../../../utils/dates.js';
import { formatMoney } from '../../../utils/money.js';
import { issuedIn } from '../../../utils/places.js';
import { translationText } from '../../../utils/pricing.js';
import { ApplicationForm } from './ApplicationForm.jsx';
import { SavedQuote } from './SavedQuote.jsx';
import { StatusBadge } from './StatusBadge.jsx';
import { ARCHIVED, ENQUIRY_STATUSES } from './statuses.js';
import { LEGALIZATION_KEY, useChange, useReferences } from './useLegalization.js';

function About({ kind, reference, total, currency }) {
  if (kind !== 'QUOTE') return 'Question';
  return (
    <>
      {total === null ? 'Custom quote' : `Quote of ${formatMoney(total, currency)}`}
      {reference && <span className="block text-sm whitespace-nowrap text-muted">{reference}</span>}
    </>
  );
}

function EnquiryDetails({ enquiry }) {
  const isQuote = enquiry.kind === 'QUOTE';
  return (
    <>
      <DetailList
        rows={[
          ...(isQuote ? [['Reference', enquiry.reference]] : []),
          ['Name', enquiry.name],
          ['Email', enquiry.email],
          ['Phone', enquiry.phone],
          ['Service', enquiry.service?.name],
          ['Used in', enquiry.country?.name],
          ['Issued in', issuedIn(enquiry)],
          ...(isQuote
            ? [
                ['Visa category', enquiry.visaCategory?.name],
                ['Documents', enquiry.documentCount],
                ['Speed', enquiry.processingOption?.name],
                ['Translation', translationText(enquiry)],
                ...answerRows(enquiry.answers),
              ]
            : []),
          ['Message', enquiry.message],
          ['Received', formatDateTime(enquiry.createdAt)],
        ]}
      />
      {isQuote && <SavedQuote quote={enquiry.quote} snapshot={enquiry.pricingSnapshot} />}
    </>
  );
}

export function Enquiries() {
  const references = useReferences();
  const [open, setOpen] = useState(null); // { mode: view | convert, row }
  const close = () => setOpen(null);
  const archive = useChange(({ row }) => setItemArchived('enquiries', row.id, !row.archivedAt));
  const status = useChange(({ row, value }) => setEnquiryStatus(row.id, value));

  const columns = [
    { label: 'Name', render: (row) => row.name },
    { label: 'Email', render: (row) => row.email },
    { label: 'Service', render: (row) => row.service?.name ?? 'Not chosen' },
    { label: 'About', render: (row) => <About {...row} /> },
    { label: 'Received', render: (row) => formatDateTime(row.createdAt) },
    {
      label: 'Status',
      render: (row) =>
        row.application || row.archivedAt ? (
          <StatusBadge statuses={ENQUIRY_STATUSES} status={row.status} />
        ) : (
          <select
            aria-label={`Status of ${row.name}`}
            value={row.status}
            disabled={status.isPending}
            onChange={(event) =>
              status.mutate({ row, value: event.target.value, message: 'Status changed' })
            }
            className={`${CONTROL} min-w-36`}
          >
            {ENQUIRY_STATUSES.filter(({ id }) => id !== 'CONVERTED').map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        ),
    },
  ];

  return (
    <>
      <ListPanel
        title="Enquiries"
        searchHint="Name, email, phone or reference"
        queryKey={[...LEGALIZATION_KEY, 'enquiries']}
        fetchPage={(params, options) => listItems('enquiries', params, options)}
        filters={[
          { name: 'status', label: 'Status', options: [...ENQUIRY_STATUSES, ARCHIVED] },
          { name: 'parentId', label: 'Service', options: references.data?.services ?? [] },
        ]}
        columns={columns}
        emptyText="Quotes and questions from your service pages arrive here."
        renderActions={(row) => (
          <>
            <IconButton
              label={`View the enquiry from ${row.name}`}
              icon={Eye}
              onClick={() => setOpen({ mode: 'view', row })}
            />
            {!row.application && !row.archivedAt && (
              <IconButton
                label={`Start an application for ${row.name}`}
                icon={FilePlus2}
                onClick={() => setOpen({ mode: 'convert', row })}
              />
            )}
            <IconButton
              label={`${row.archivedAt ? 'Restore' : 'Archive'} the enquiry from ${row.name}`}
              icon={row.archivedAt ? ArchiveRestore : Archive}
              disabled={archive.isPending}
              onClick={() =>
                archive.mutate({ row, message: row.archivedAt ? 'Restored' : 'Archived' })
              }
            />
          </>
        )}
      />
      {open?.mode === 'view' && (
        <Modal title="Enquiry" onClose={close}>
          <EnquiryDetails enquiry={open.row} />
        </Modal>
      )}
      {open?.mode === 'convert' && <ApplicationForm enquiry={open.row} onClose={close} />}
    </>
  );
}
