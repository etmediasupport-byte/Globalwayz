import { Archive, ArchiveRestore, ClipboardList, Eye, History, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../../../components/modals/Modal.jsx';
import { ListPanel } from '../../../components/tables/ListPanel.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { IconButton } from '../../../components/ui/IconButton.jsx';
import { PATHS } from '../../../constants/paths.js';
import { listItems, setItemArchived } from '../../../services/legalizationService.js';
import { formatDateTime } from '../../../utils/dates.js';
import { formatMoney } from '../../../utils/money.js';
import { ApplicationDetails } from './ApplicationDetails.jsx';
import { ApplicationForm } from './ApplicationForm.jsx';
import { FilledFormDialog } from './FilledForm.jsx';
import { StatusBadge } from './StatusBadge.jsx';
import { APPLICATION_STATUSES, ARCHIVED } from './statuses.js';
import { LEGALIZATION_KEY, useChange, useReferences } from './useLegalization.js';

const COLUMNS = [
  { label: 'Reference', render: (row) => row.reference },
  { label: 'Customer', render: (row) => row.customerName },
  { label: 'Service', render: (row) => row.service.name },
  { label: 'Used in', render: (row) => row.country?.name ?? 'Not chosen' },
  { label: 'Total', render: (row) =>
      row.total === null ? 'Custom quote' : formatMoney(row.total, row.currency) },
  { label: 'Received', render: (row) => formatDateTime(row.createdAt) },
  {
    label: 'Status',
    render: (row) => <StatusBadge statuses={APPLICATION_STATUSES} status={row.status} />,
  },
];

export function Applications() {
  const navigate = useNavigate();
  const references = useReferences();
  const [open, setOpen] = useState(null); // { mode: add | edit | view | form, row }
  const close = () => setOpen(null);
  const archive = useChange(({ row }) => setItemArchived('applications', row.id, !row.archivedAt));

  return (
    <>
      <ListPanel
        title="Applications"
        searchHint="Reference, name, email or phone"
        action={
          <Button onClick={() => setOpen({ mode: 'add' })}>
            <Plus aria-hidden="true" className="size-5" />
            Add application
          </Button>
        }
        queryKey={[...LEGALIZATION_KEY, 'applications']}
        fetchPage={(params, options) => listItems('applications', params, options)}
        filters={[
          { name: 'status', label: 'Status', options: [...APPLICATION_STATUSES, ARCHIVED] },
          { name: 'parentId', label: 'Service', options: references.data?.services ?? [] },
        ]}
        columns={COLUMNS}
        emptyText="Add one, or start one from an enquiry."
        renderActions={(row) => (
          <>
            <IconButton
              label={`View ${row.reference}`}
              icon={Eye}
              onClick={() => setOpen({ mode: 'view', row })}
            />
            <IconButton
              label={`Track ${row.reference}`}
              icon={History}
              onClick={() =>
                navigate(`${PATHS.ADMIN}/legalization/tracking?application=${row.id}`)
              }
            />
            {!row.archivedAt && (
              <>
                <IconButton
                  label={`Edit ${row.reference}`}
                  icon={Pencil}
                  onClick={() => setOpen({ mode: 'edit', row })}
                />
                <IconButton
                  label={`Form of ${row.reference}`}
                  icon={ClipboardList}
                  onClick={() => setOpen({ mode: 'form', row })}
                />
              </>
            )}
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
      {open?.mode === 'view' && (
        <Modal title={open.row.reference} onClose={close}>
          <ApplicationDetails application={open.row} />
        </Modal>
      )}
      {open?.mode === 'form' && <FilledFormDialog application={open.row} onClose={close} />}
      {(open?.mode === 'add' || open?.mode === 'edit') && (
        <ApplicationForm application={open.row} onClose={close} />
      )}
    </>
  );
}
