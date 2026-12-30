import { Download, FilePlus2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { RecordForm } from '../../../../components/forms/RecordForm.jsx';
import { Modal } from '../../../../components/modals/Modal.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { Panel } from '../../../../components/ui/Panel.jsx';
import { checkRequest, requestDocuments } from '../../../../services/casesService.js';
import { applicationFileUrl } from '../../../../services/formsService.js';
import { formatDateTime } from '../../../../utils/dates.js';
import { StatusBadge } from '../StatusBadge.jsx';
import { REQUEST_STATUSES } from '../statuses.js';
import { useChange, useRefresh } from '../useLegalization.js';

const Files = ({ id, files }) => (
  <ul className="space-y-1">
    {files.map((file) => (
      <li key={file.id}>
        <a
          href={applicationFileUrl(id, file.id)}
          className="inline-flex min-h-9 items-center gap-2 wrap-anywhere underline"
        >
          <Download aria-hidden="true" className="size-4 shrink-0" />
          {file.name}
        </a>
        <span className="text-sm text-muted"> {formatDateTime(file.createdAt)}</span>
      </li>
    ))}
  </ul>
);

const NEW_DOCUMENT = { name: '', note: '' };
const REQUEST_FIELDS = [
  {
    name: 'items',
    label: 'Documents you need',
    kind: 'rows',
    rowName: 'Document',
    newRow: NEW_DOCUMENT,
    initial: [NEW_DOCUMENT],
    columns: [
      { name: 'name', label: 'Name', placeholder: 'Passport', isWide: true },
      {
        name: 'note',
        label: 'What the customer should know (optional)',
        placeholder: 'Both sides, in colour',
        isWide: true,
      },
    ],
  },
];
const PROBLEM_FIELDS = [
  {
    name: 'problem',
    label: 'What is wrong with it',
    kind: 'textarea',
    hint: 'The customer sees this, and can send the document again.',
  },
];

function Request({ request, isLocked, onCheck, onAskAgain, isBusy }) {
  const { name, note, status, problem, files } = request;
  const isOpen = status === 'OPEN';
  const canCheck = !isLocked && ['OPEN', 'SENT'].includes(status);
  const canAskAgain = !isLocked && ['SENT', 'ACCEPTED'].includes(status);
  const button = (label, onClick) => (
    <Button
      variant="outline"
      disabled={isBusy}
      aria-label={`${label}: ${name}`}
      onClick={onClick}
      className="px-3!"
    >
      {label}
    </Button>
  );
  return (
    <li className="py-4 first:pt-0">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h3 className="font-semibold wrap-anywhere">{name}</h3>
        <StatusBadge statuses={REQUEST_STATUSES} status={status} />
      </div>
      {note && <p className="wrap-anywhere whitespace-pre-line text-muted">{note}</p>}
      {problem && <p className="wrap-anywhere text-red-800">Asked again: {problem}</p>}
      {files}
      {(canCheck || canAskAgain) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {canCheck && button(isOpen ? 'Mark as received' : 'Accept', () => onCheck('ACCEPTED'))}
          {canAskAgain && button('Ask again', onAskAgain)}
          {canCheck && button('Not needed', () => onCheck('CANCELLED'))}
        </div>
      )}
    </li>
  );
}

/** What was uploaded with the application form, and what staff asked for later. */
export function DocumentsPanel({ application, isLocked }) {
  const { id, requests, files } = application;
  const [open, setOpen] = useState(null); // 'new', or the request to ask for again.
  const refresh = useRefresh();
  const check = useChange(({ request, status }) => checkRequest(id, request.id, { status }));
  const requested = new Set(requests.flatMap((request) => request.files.map((file) => file.id)));
  const inForm = files.filter((file) => !requested.has(file.id));

  const save = (change, message) => async (values) => {
    await change(values);
    toast.success(message);
    setOpen(null);
    await refresh();
  };

  return (
    <Panel
      title="Documents"
      action={
        !isLocked && (
          <Button variant="outline" onClick={() => setOpen('new')}>
            <FilePlus2 aria-hidden="true" className="size-5" />
            Request documents
          </Button>
        )
      }
    >
      {files.length + requests.length === 0 && (
        <p className="text-muted">No documents were uploaded or asked for yet.</p>
      )}
      {inForm.length > 0 && (
        <>
          <h3 className="mb-1 font-semibold">Uploaded with the application</h3>
          <Files id={id} files={inForm} />
        </>
      )}
      {requests.length > 0 && (
        <ul className={`divide-y divide-line ${inForm.length > 0 ? 'mt-5 border-t border-line pt-4' : ''}`}>
          {requests.map((request) => (
            <Request
              key={request.id}
              request={{ ...request, files: <Files id={id} files={request.files} /> }}
              isLocked={isLocked}
              isBusy={check.isPending}
              onCheck={(status) => check.mutate({ request, status, message: 'Saved' })}
              onAskAgain={() => setOpen(request)}
            />
          ))}
        </ul>
      )}
      {open === 'new' && (
        <Modal title="Request documents" onClose={() => setOpen(null)}>
          <p className="mb-5 text-muted">
            The customer can upload them on the tracking page. The status changes to Documents
            Awaited.
          </p>
          <RecordForm
            fields={REQUEST_FIELDS}
            optionsFor={() => []}
            saveLabel="Send request"
            onCancel={() => setOpen(null)}
            onSave={save(({ items }) => requestDocuments(id, items), 'Request sent')}
          />
        </Modal>
      )}
      {open && open !== 'new' && (
        <Modal title={`Ask for ${open.name} again`} onClose={() => setOpen(null)}>
          <RecordForm
            fields={PROBLEM_FIELDS}
            optionsFor={() => []}
            saveLabel="Ask again"
            onCancel={() => setOpen(null)}
            onSave={save(
              ({ problem }) => checkRequest(id, open.id, { status: 'OPEN', problem }),
              'Request sent',
            )}
          />
        </Modal>
      )}
    </Panel>
  );
}
