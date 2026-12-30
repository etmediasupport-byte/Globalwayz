import {
  Archive,
  ArrowUpDown,
  ArchiveRestore,
  CircleCheck,
  CircleX,
  CopyPlus,
  Eye,
  FileText,
  Globe,
  GlobeLock,
  Pencil,
  Layers,
  NotebookPen,
  Plus,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { ConfirmModal } from '../../../components/modals/ConfirmModal.jsx';
import { Modal } from '../../../components/modals/Modal.jsx';
import { ListPanel } from '../../../components/tables/ListPanel.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { PATHS } from '../../../constants/paths.js';
import { DetailList } from '../../../components/ui/DetailList.jsx';
import { IconButton } from '../../../components/ui/IconButton.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import * as legalizationService from '../../../services/legalizationService.js';
import { imageUrl } from '../../../utils/images.js';
import { formatDateTime } from '../../../utils/dates.js';
import { pageEditorPath } from '../../../utils/pageTarget.js';
import { BulkMapping } from './BulkMapping.jsx';
import { CopyItemsDialog } from './CopyItemsDialog.jsx';
import { copyOf } from './copyOf.js';
import { PagePreviewDialog } from './PagePreviewDialog.jsx';
import { RecordPreview } from './RecordPreview.jsx';
import { ReorderDialog } from './ReorderDialog.jsx';
import { StatusBadge } from './StatusBadge.jsx';
import { ARCHIVED, REVIEW_STATUSES } from './statuses.js';
import { LEGALIZATION_KEY, useChange, useReferences, useRefresh } from './useLegalization.js';

const CONTENT_WORDS = { on: 'Published', off: 'Draft', turnOn: 'Publish', turnOff: 'Unpublish' };
const RECORD_WORDS = {
  on: 'Active',
  off: 'Inactive',
  turnOn: 'Activate',
  turnOff: 'Deactivate',
};

const TITLES = { add: 'Add', copy: 'Duplicate', edit: 'Edit', view: 'View' };

function displayValue({ kind, name, noneLabel, toText }, value, options) {
  if (kind === 'checkbox') return value ? 'Yes' : 'No';
  if (kind === 'image') {
    return value && <img src={imageUrl(value)} alt="" className="max-h-32 rounded-lg" />;
  }
  if (kind === 'file') {
    return (
      value && (
        <a href={imageUrl(value)} target="_blank" rel="noreferrer" className="underline">
          Open the file
        </a>
      )
    );
  }
  if (kind === 'select' || kind === 'tree') return options.find(({ id }) => id === value)?.name ?? value;
  if (kind === 'checklist') {
    if (value.length === 0) return `No limit: ${noneLabel}`;
    return options
      .filter(({ id }) => value.includes(id))
      .map((option) => option.fullName ?? option.name)
      .join(', ');
  }
  if (kind === 'rows') return value.map(toText).join('\n');
  if (kind === 'items') {
    return value.map(({ title, text }) => (text ? `${title}: ${text}` : title)).join('\n');
  }
  return name === 'sortOrder' ? String(value) : value;
}

/** Bulk actions offered for ticked rows. */
const bulkActions = ({ hasPublish, hasApproval, hasScope, isContent }) => [
  ...(hasApproval
    ? [
        { id: 'approve', label: 'Approve' },
        { id: 'reject', label: 'Reject' },
      ]
    : [
        { id: 'activate', label: isContent ? 'Publish' : 'Activate' },
        { id: 'deactivate', label: isContent ? 'Unpublish' : 'Deactivate' },
      ]),
  ...(hasPublish
    ? [
        { id: 'publish', label: 'Publish' },
        { id: 'unpublish', label: 'Unpublish' },
      ]
    : []),
  ...(hasScope ? [{ id: 'copy-to', label: 'Copy to…' }] : []),
  { id: 'archive', label: 'Archive' },
];

const bulkMessage = (ids, action) => (count) =>
  action === 'approve' && count < ids.length
    ? `Approved ${count} of ${ids.length}. The others need a source and a permission note first.`
    : `Changed ${count}`;

/**
 * Manages the items of one entry of LEGALIZATION_RESOURCES.
 * scope limits it to the items of one service, { serviceId }, or of one level of a service,
 * { serviceId, countryId, originCountryId, stateId } where null means "any", or to the options of
 * one list, { optionListId }.
 */
export function ResourceManager({ name, resource, scope = {} }) {
  const { label, singular, intro, hasSearch, hasPublish, hasEditor, copyNote } = resource;
  const { hasContentPage, hasBulkAdd, pageTarget } = resource;
  const { serviceId } = scope;
  const parentId = serviceId ?? scope.optionListId;
  const isOneLevel = 'countryId' in scope;
  const filter = parentId ? null : resource.filter;
  const extraFilters = (resource.extraFilters ?? []).filter(
    ({ name: key, isParent }) =>
      !(isParent && parentId) && !(isOneLevel && ['countryId', 'stateId'].includes(key)),
  );
  const columns = resource.columns.filter(
    ({ isParent, isPlace }) => !(isParent && parentId) && !(isPlace && isOneLevel),
  );
  const fields = resource.fields
    // A service already belongs to its category.
    .filter((field) => !(field.name in scope) && !(serviceId && field.name === 'categoryId'))
    // Without the headings that have nothing left below them.
    .filter(({ kind }, index, all) => kind !== 'heading' || (all[index + 1]?.kind ?? kind) !== kind);
  const scopeParams = {
    ...(parentId && { parentId }),
    ...(isOneLevel &&
      Object.fromEntries(
        ['countryId', 'originCountryId', 'stateId'].map((key) => [key, scope[key] ?? 'none']),
      )),
  };
  const { isContent, isFixed, nameOf = (row) => row.name, toValues = (row) => row } = resource;
  const { hasOrder, hasApproval, hasPreview, canRemove = () => true } = resource;
  const words = isContent ? CONTENT_WORDS : RECORD_WORDS;

  const navigate = useNavigate();
  const openEditor = (path) => navigate(`${PATHS.ADMIN}/legalization/${name}/${path}`);
  const openContent = ({ id }) => navigate(`${PATHS.ADMIN}/legalization/service-mapping/${id}`);
  const references = useReferences();
  const refresh = useRefresh();
  const [open, setOpen] = useState(null); // { mode: add | bulk | order | preview | copy-to | copy | edit | view | delete, row, ids }
  const close = () => setOpen(null);

  const status = useChange(({ row }) =>
    legalizationService.setItemStatus(name, row.id, !row.isActive),
  );
  const publish = useChange(({ row }) =>
    legalizationService.setItemPublished(name, row.id, !row.isPublished),
  );
  const approval = useChange(({ row, to }) =>
    legalizationService.setItemApproval(name, row.id, to),
  );
  const bulk = useChange(({ ids, action }) => legalizationService.changeItems(name, ids, action));
  const archive = useChange(({ row }) =>
    legalizationService.setItemArchived(name, row.id, !row.archivedAt),
  );
  const removal = useChange(({ row }) => legalizationService.deleteItem(name, row.id), {
    onSettled: close,
  });

  if (references.error) {
    return (
      <LoadError
        title={`${label} could not be loaded`}
        error={references.error}
        onRetry={references.refetch}
      />
    );
  }

  const isReady = Boolean(references.data);
  const optionsFor = ({ options = [] }) =>
    typeof options === 'string' ? (references.data?.[options] ?? []) : options;

  const save = async (formValues) => {
    const values = { ...formValues, ...scope };
    if (open.mode === 'copy' && hasContentPage) {
      await legalizationService.duplicateMapping(open.row.id, values);
    } else {
      await legalizationService.saveItem(name, open.mode === 'edit' ? open.row.id : null, values);
    }
    toast.success('Saved');
    close();
    await refresh();
  };

  const statusColumn = {
    label: 'Status',
    render: ({ isActive, isPublished, archivedAt, status: approved }) =>
      archivedAt ? (
        <Badge tone="quiet">Archived</Badge>
      ) : hasApproval ? (
        <StatusBadge statuses={REVIEW_STATUSES} status={approved} />
      ) : (
        <span className="flex flex-wrap gap-1.5">
          {hasPublish && (
            <Badge tone={isPublished ? 'good' : 'waiting'}>
              {isPublished ? 'Published' : 'Draft'}
            </Badge>
          )}
          <Badge tone={isActive ? 'good' : 'quiet'}>{isActive ? words.on : words.off}</Badge>
        </span>
      ),
  };

  const filters = [
    ...[...(filter ? [{ ...filter, name: 'parentId' }] : []), ...extraFilters].map(({ noneLabel, ...extra }) => ({
      ...extra,
      options: [
        ...(noneLabel ? [{ id: 'none', name: noneLabel }] : []),
        ...optionsFor(extra).map((option) => ({ ...option, name: option.fullName ?? option.name })),
      ],
    })),
    {
      name: 'status',
      label: 'Status',
      options: [
        ...(hasPublish
          ? [
              { id: 'published', name: 'Published' },
              { id: 'draft', name: 'Draft' },
            ]
          : []),
        ...(hasApproval
          ? REVIEW_STATUSES.map((item) => ({ ...item, id: item.id.toLowerCase() }))
          : [
              { id: 'active', name: words.on },
              { id: 'inactive', name: words.off },
            ]),
        ...(isFixed ? [] : [ARCHIVED]),
      ],
    },
  ];

  const renderActions = (row) => {
    const button = (text, icon, onClick, props) => (
      <IconButton
        label={`${text} ${nameOf(row)}`}
        icon={icon}
        disabled={!isReady || status.isPending || publish.isPending || archive.isPending}
        onClick={onClick}
        {...props}
      />
    );
    const show = (mode) => () => setOpen({ mode, row });

    if (row.archivedAt) {
      return (
        <>
          {button('View', Eye, show('view'))}
          {button('Restore', ArchiveRestore, () => archive.mutate({ row, message: 'Restored' }))}
          {button('Delete', Trash2, show('delete'), { className: 'text-red-700' })}
        </>
      );
    }
    return (
      <>
        {hasPublish &&
          button(
            row.isPublished ? 'Unpublish' : 'Publish',
            row.isPublished ? GlobeLock : Globe,
            () => publish.mutate({ row, message: row.isPublished ? 'Unpublished' : 'Published' }),
          )}
        {hasApproval &&
          row.status !== 'APPROVED' &&
          button('Approve', CircleCheck, () =>
            approval.mutate({ row, to: 'APPROVED', message: 'Approved' }),
          )}
        {hasApproval &&
          row.status !== 'REJECTED' &&
          button('Reject', CircleX, () =>
            approval.mutate({ row, to: 'REJECTED', message: 'Rejected' }),
          )}
        {!hasApproval &&
          button(
            row.isActive ? words.turnOff : words.turnOn,
            row.isActive ? ToggleRight : ToggleLeft,
            () => status.mutate({ row, message: row.isActive ? words.off : words.on }),
          )}
        {hasContentPage && button('Content of', FileText, () => openContent(row))}
        {pageTarget &&
          button('Edit the page of', NotebookPen, () => navigate(pageEditorPath(pageTarget(row))))}
        {!hasContentPage && !hasEditor && button('View', Eye, show('view'))}
        {button('Edit', Pencil, hasEditor ? () => openEditor(row.id) : show('edit'))}
        {!isFixed &&
          !hasApproval &&
          button(
            'Duplicate',
            CopyPlus,
            hasEditor ? () => openEditor(`new?from=${row.id}`) : show('copy'),
          )}
        {!isFixed &&
          canRemove(row) &&
          button('Archive', Archive, () => archive.mutate({ row, message: 'Archived' }))}
      </>
    );
  };

  // The form also needs the service and place that are fixed here.
  const values = { ...scope, ...(open?.row && toValues(open.row)) };
  return (
    <>
      <ListPanel
        title={label}
        intro={intro}
        hasSearch={hasSearch}
        action={
          !isFixed && (
            <div className="flex flex-wrap gap-2">
              {hasBulkAdd && (
                <Button
                  variant="outline"
                  onClick={() => setOpen({ mode: 'bulk' })}
                  disabled={!isReady}
                >
                  <Layers aria-hidden="true" className="size-5" />
                  Map in bulk
                </Button>
              )}
              {hasPreview && (
                <Button
                  variant="outline"
                  onClick={() => setOpen({ mode: 'preview' })}
                  disabled={!isReady}
                >
                  <Eye aria-hidden="true" className="size-5" />
                  Preview
                </Button>
              )}
              {hasOrder && (
                <Button variant="outline" onClick={() => setOpen({ mode: 'order' })}>
                  <ArrowUpDown aria-hidden="true" className="size-5" />
                  Change order
                </Button>
              )}
              <Button
                onClick={() => (hasEditor ? openEditor('new') : setOpen({ mode: 'add' }))}
                disabled={!isReady}
              >
                <Plus aria-hidden="true" className="size-5" />
                Add {singular}
              </Button>
            </div>
          )
        }
        queryKey={[...LEGALIZATION_KEY, name, scopeParams]}
        fetchPage={(params, options) =>
          legalizationService.listItems(name, { ...params, ...scopeParams }, options)
        }
        filters={filters}
        columns={[...columns, statusColumn]}
        renderActions={renderActions}
        bulk={
          isFixed
            ? undefined
            : {
                actions: bulkActions(resource),
                onRun: (ids, action) =>
                  action === 'copy-to'
                    ? setOpen({ mode: action, ids })
                    : bulk.mutate({ ids, action, message: bulkMessage(ids, action) }),
                nameOf,
                isBusy: bulk.isPending,
              }
        }
        emptyText={`Add the first ${singular} to begin.`}
      />

      {open?.mode === 'bulk' && (
        <BulkMapping serviceId={serviceId} references={references.data} onClose={close} />
      )}
      {open?.mode === 'preview' && (
        <PagePreviewDialog
          {...{ name, resource, serviceId }}
          references={references.data}
          onClose={close}
        />
      )}
      {open?.mode === 'copy-to' && (
        <CopyItemsDialog
          {...{ name, resource, optionsFor }}
          ids={open.ids}
          onClose={close}
        />
      )}
      {open?.mode === 'order' && (
        <ReorderDialog
          name={name}
          title={`Order of ${label.toLowerCase()}`}
          params={scopeParams}
          nameOf={nameOf}
          onClose={close}
        />
      )}
      {open?.mode === 'delete' && (
        <ConfirmModal
          title={`Delete ${nameOf(open.row)}?`}
          confirmLabel="Delete"
          isBusy={removal.isPending}
          onConfirm={() => removal.mutate({ row: open.row, message: 'Deleted' })}
          onClose={close}
        >
          This is permanent and cannot be undone.
        </ConfirmModal>
      )}
      {open && ['add', 'edit', 'copy', 'view'].includes(open.mode) && (
        <Modal
          title={`${TITLES[open.mode]} ${singular}`}
          isWide={open.mode !== 'view' && fields.some(({ kind }) => kind === 'richText')}
          onClose={close}
        >
          {open.mode === 'copy' && copyNote && <p className="mb-5 text-muted">{copyNote}</p>}
          {open.mode === 'view' && hasPreview && (
            <div className="mb-6">
              <p className="mb-2 font-semibold">On the website</p>
              <RecordPreview name={name} rows={[open.row]} />
            </div>
          )}
          {open.mode === 'view' ? (
            <DetailList
              rows={[
                ...fields
                  .filter(
                    ({ kind, showIf }) =>
                      // The formatted text is in the preview above.
                      !['heading', 'richText'].includes(kind) && (!showIf || showIf(values)),
                  )
                  .map((field) => [
                    field.label,
                    displayValue(field, values[field.name], optionsFor(field)),
                  ]),
                ['Last changed', formatDateTime(open.row.updatedAt)],
              ]}
            />
          ) : (
            <RecordForm
              fields={fields}
              values={open.mode === 'copy' ? copyOf(values, fields) : values}
              optionsFor={optionsFor}
              onSave={save}
              onCancel={close}
            />
          )}
        </Modal>
      )}
    </>
  );
}
