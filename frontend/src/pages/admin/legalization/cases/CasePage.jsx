import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Calculator,
  ClipboardList,
  FilePlus2,
  Pencil,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../../components/ui/Badge.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { DetailList } from '../../../../components/ui/DetailList.jsx';
import { LoadError } from '../../../../components/ui/LoadError.jsx';
import { Panel } from '../../../../components/ui/Panel.jsx';
import { getCase, setCaseArchived } from '../../../../services/casesService.js';
import { answerRows } from '../../../../utils/answerFields.js';
import { formatDateTime } from '../../../../utils/dates.js';
import { issuedIn } from '../../../../utils/places.js';
import { translationText } from '../../../../utils/pricing.js';
import { ApplicationForm } from '../ApplicationForm.jsx';
import { FilledForm, FilledFormDialog } from '../FilledForm.jsx';
import { ReviewLink } from '../ReviewLink.jsx';
import { SavedQuote } from '../SavedQuote.jsx';
import { LEGALIZATION_KEY, useChange } from '../useLegalization.js';
import { AssigneePanel, StatusPanel, WritePanel } from './CaseActions.jsx';
import { CaseHistory } from './CaseHistory.jsx';
import { CaseStatus } from './CaseStatus.jsx';
import { DocumentsPanel } from './DocumentsPanel.jsx';
import { QuoteDialog } from './QuoteDialog.jsx';
import { useWorkspace } from './useWorkspace.js';

const deliveryText = ({ deliveryAddress, deliveryState, deliveryCountry }) =>
  [deliveryAddress, deliveryState?.name, deliveryCountry?.name].filter(Boolean).join('\n');

function Details({ kind, item }) {
  const { casePath } = useWorkspace();
  return (
    <DetailList
      rows={[
        ['Reference', item.reference],
        ...(item.enquiry
          ? [
              [
                'Started from',
                <Link key="enquiry" to={casePath('enquiry', item.enquiry.id)} className="underline">
                  {item.enquiry.reference}
                </Link>,
              ],
            ]
          : []),
        ['Applicant', item.customerName ?? item.name],
        ['Email', item.email],
        ['Phone', item.phone],
        ['Service', item.service?.name],
        ['Issued in', issuedIn(item)],
        ['Used in', item.country?.name],
        ['Visa category', item.visaCategory?.name],
        ['Documents', item.documentCount],
        ['Processing type', item.processingOption?.name],
        ['Translation', translationText(item) ?? 'Not needed'],
        ...(kind === 'application' ? [['Deliver to', deliveryText(item)]] : []),
        ...answerRows(item.answers),
        ...(item.message ? [['Message', item.message]] : []),
        ['Submitted', formatDateTime(item.createdAt)],
        ['Last changed', formatDateTime(item.updatedAt)],
      ]}
    />
  );
}

function LoadedCase({ kind, item }) {
  const { seesAll, casePath } = useWorkspace();
  const [open, setOpen] = useState(null); // edit, form, quote or convert
  const close = () => setOpen(null);
  const archive = useChange(() => setCaseArchived(kind, item.id, !item.archivedAt));
  const isApplication = kind === 'application';
  const becameApplication = !isApplication && item.application;
  const isLocked = Boolean(item.archivedAt || becameApplication);
  const action = (label, Icon, onClick, props) => (
    <Button variant="outline" onClick={onClick} {...props}>
      <Icon aria-hidden="true" className="size-5" />
      {label}
    </Button>
  );

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight text-primary">{item.reference}</h1>
          <p className="mt-1 text-lg wrap-anywhere">{item.customerName ?? item.name}</p>
          <p className="mt-2 flex flex-wrap gap-2">
            <CaseStatus status={item.status} />
            {item.hasCustomerNews && <Badge tone="waiting">New from the customer</Badge>}
            {item.archivedAt && <Badge tone="quiet">Archived</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isLocked && isApplication && (
            <>
              {action('Edit', Pencil, () => setOpen('edit'))}
              {action('Application form', ClipboardList, () => setOpen('form'))}
            </>
          )}
          {!isLocked &&
            !isApplication &&
            action('Start application', FilePlus2, () => setOpen('convert'), { variant: 'primary' })}
          {action(
            item.archivedAt ? 'Restore' : 'Archive',
            item.archivedAt ? ArchiveRestore : Archive,
            () => archive.mutate({ message: item.archivedAt ? 'Restored' : 'Archived' }),
            { disabled: archive.isPending },
          )}
        </div>
      </div>
      {becameApplication && (
        <p className="mb-5 rounded-lg border border-line bg-white px-4 py-3">
          This enquiry became an application.{' '}
          <Link
            to={casePath('application', item.application.id)}
            className="font-semibold underline"
          >
            Open the application
          </Link>
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[3fr_2fr]">
        <div className="min-w-0 space-y-5">
          <Panel title={isApplication ? 'Application' : 'Enquiry'}>
            <Details kind={kind} item={item} />
          </Panel>
          <Panel
            title="Price"
            action={
              !isLocked &&
              item.service &&
              action(item.total === null ? 'Set price' : 'Revise price', Calculator, () =>
                setOpen('quote'),
              )
            }
          >
            {item.quote ? (
              <SavedQuote quote={item.quote} snapshot={item.pricingSnapshot} />
            ) : (
              <p className="text-muted">
                {item.service
                  ? 'The customer has no price yet.'
                  : 'Start an application and choose a service to set a price.'}
              </p>
            )}
          </Panel>
          {isApplication && (
            <>
              <DocumentsPanel application={item} isLocked={isLocked} />
              {item.formVersion && (
                <Panel title="Application form">
                  <FilledForm application={item} />
                </Panel>
              )}
              <ReviewLink key={item.id} application={item} />
            </>
          )}
        </div>
        <div className="min-w-0 space-y-5">
          {!isLocked && <StatusPanel kind={kind} item={item} />}
          {!isLocked && seesAll && <AssigneePanel kind={kind} item={item} />}
          <WritePanel kind={kind} item={item} canMessage={!isLocked} />
          <Panel title="History">
            <CaseHistory events={item.events} />
          </Panel>
        </div>
      </div>

      {open === 'edit' && <ApplicationForm application={item} onClose={close} />}
      {open === 'convert' && <ApplicationForm enquiry={item} onClose={close} />}
      {open === 'form' && <FilledFormDialog application={item} onClose={close} />}
      {open === 'quote' && <QuoteDialog kind={kind} item={item} onClose={close} />}
    </>
  );
}

/** One enquiry or application, with everything staff can do with it. */
export function CasePage({ kind, id }) {
  const { listPath } = useWorkspace();
  const { data, error, refetch } = useQuery({
    queryKey: [...LEGALIZATION_KEY, kind, 'one', id],
    queryFn: ({ signal }) => getCase(kind, id, { signal }),
  });
  return (
    <>
      <Link
        to={listPath(kind)}
        className="mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
        {kind === 'enquiry' ? 'All enquiries' : 'All applications'}
      </Link>
      {error && <LoadError title="This could not be loaded" error={error} onRetry={refetch} />}
      {!data && !error && <p role="status">Loading…</p>}
      {data && <LoadedCase kind={kind} item={data} />}
    </>
  );
}
