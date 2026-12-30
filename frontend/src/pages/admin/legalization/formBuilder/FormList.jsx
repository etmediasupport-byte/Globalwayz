import { useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, CopyPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { RecordForm } from '../../../../components/forms/RecordForm.jsx';
import { ConfirmModal } from '../../../../components/modals/ConfirmModal.jsx';
import { Modal } from '../../../../components/modals/Modal.jsx';
import { ListPanel } from '../../../../components/tables/ListPanel.jsx';
import { Badge } from '../../../../components/ui/Badge.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { IconButton } from '../../../../components/ui/IconButton.jsx';
import { PATHS } from '../../../../constants/paths.js';
import { createForm, deleteForm, listForms, setFormArchived } from '../../../../services/formsService.js';
import { formatDateTime } from '../../../../utils/dates.js';
import { useChange } from '../useLegalization.js';
import { NAME_FIELDS, usedFor } from './formSettings.js';

const LIST_KEY = ['form-templates'];
const SHOWN_PLACES = 3;

function Places({ assignments }) {
  const more = assignments.length - SHOWN_PLACES;
  if (assignments.length === 0) return <span className="text-muted">Nowhere yet</span>;
  return (
    <ul>
      {assignments.slice(0, SHOWN_PLACES).map((assignment) => (
        <li key={usedFor(assignment)}>{usedFor(assignment)}</li>
      ))}
      {more > 0 && <li className="text-muted">and {more} more</li>}
    </ul>
  );
}

function Status({ form }) {
  if (form.archivedAt) return <Badge tone="quiet">Archived</Badge>;
  if (form.publishedNumber === null) return <Badge tone="waiting">Draft</Badge>;
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge tone="good">Published, version {form.publishedNumber}</Badge>
      {form.hasUnpublishedChanges && <Badge tone="waiting">Unpublished changes</Badge>}
    </span>
  );
}

const COLUMNS = [
  { label: 'Name', render: (form) => form.name },
  { label: 'Used for', render: ({ assignments }) => <Places assignments={assignments} /> },
  { label: 'Status', render: (form) => <Status form={form} /> },
  { label: 'Last changed', render: ({ updatedAt }) => formatDateTime(updatedAt) },
];
const FILTERS = [
  {
    name: 'status',
    label: 'Status',
    options: [
      { id: 'published', name: 'Published' },
      { id: 'draft', name: 'Draft' },
      { id: 'archived', name: 'Archived' },
    ],
  },
];

/** Every form template. */
export function FormList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null); // { name: add | copy | archive | delete, form }
  const { form } = dialog ?? {};
  const close = () => setDialog(null);
  const open = ({ id }) => navigate(`${PATHS.ADMIN}/legalization/form-builder/${id}`);
  const onSettled = () => {
    close();
    return queryClient.invalidateQueries({ queryKey: LIST_KEY });
  };
  const archive = useChange((row) => setFormArchived(row.id, !row.archivedAt), { onSettled });
  const remove = useChange((row) => deleteForm(row.id), { onSettled });

  return (
    <>
      <ListPanel
        title="Forms"
        intro="The application form that customers fill in after their quote. Build it in steps, choose the services and places it is for, and publish it. Where no form is used, customers get the questions under “Application fields”."
        searchHint="Search by name"
        queryKey={LIST_KEY}
        fetchPage={listForms}
        filters={FILTERS}
        columns={COLUMNS}
        emptyText="Add the first form to begin."
        action={
          <Button onClick={() => setDialog({ name: 'add' })}>
            <Plus aria-hidden="true" className="size-5" />
            Add form
          </Button>
        }
        renderActions={(row) => (
          <>
            {!row.archivedAt && (
              <IconButton label={`Edit ${row.name}`} icon={Pencil} onClick={() => open(row)} />
            )}
            <IconButton
              label={`Duplicate ${row.name}`}
              icon={CopyPlus}
              onClick={() => setDialog({ name: 'copy', form: row })}
            />
            {row.archivedAt ? (
              <>
                <IconButton
                  label={`Restore ${row.name}`}
                  icon={ArchiveRestore}
                  disabled={archive.isPending}
                  onClick={() => archive.mutate({ ...row, message: 'Restored as a draft' })}
                />
                <IconButton
                  label={`Delete ${row.name}`}
                  icon={Trash2}
                  onClick={() => setDialog({ name: 'delete', form: row })}
                />
              </>
            ) : (
              <IconButton
                label={`Archive ${row.name}`}
                icon={Archive}
                onClick={() => setDialog({ name: 'archive', form: row })}
              />
            )}
          </>
        )}
      />
      {(dialog?.name === 'add' || dialog?.name === 'copy') && (
        <Modal title={form ? `Duplicate ${form.name}` : 'Add form'} onClose={close}>
          {form && (
            <p className="mb-5 text-muted">
              The copy starts as a draft with the same steps, and is not used anywhere yet.
            </p>
          )}
          <RecordForm
            fields={NAME_FIELDS}
            values={form && { name: `${form.name} (copy)`.slice(0, 120), description: form.description }}
            optionsFor={() => []}
            saveLabel={form ? 'Duplicate' : 'Add form'}
            onSave={async (values) => {
              const created = await createForm({ ...values, copyOf: form?.id });
              toast.success(form ? 'Duplicated' : 'Added');
              queryClient.invalidateQueries({ queryKey: LIST_KEY });
              open(created);
            }}
            onCancel={close}
          />
        </Modal>
      )}
      {dialog?.name === 'archive' && (
        <ConfirmModal
          title={`Archive ${form.name}?`}
          confirmLabel="Archive"
          isBusy={archive.isPending}
          onConfirm={() => archive.mutate({ ...form, message: 'Archived' })}
          onClose={close}
        >
          It is unpublished and removed from the services and places it is used for. Earlier
          applications keep it. You can restore it as a draft.
        </ConfirmModal>
      )}
      {dialog?.name === 'delete' && (
        <ConfirmModal
          title={`Delete ${form.name}?`}
          confirmLabel="Delete"
          isBusy={remove.isPending}
          onConfirm={() => remove.mutate({ ...form, message: 'Deleted' })}
          onClose={close}
        >
          The form and its versions are deleted for good. This is not possible once an application was
          made with it.
        </ConfirmModal>
      )}
    </>
  );
}
