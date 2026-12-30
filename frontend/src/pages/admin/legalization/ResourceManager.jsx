import {
  Archive,
  ArrowUpDown,
  ArchiveRestore,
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
import { copyOf } from './copyOf.js';
import { ReorderDialog } from './ReorderDialog.jsx';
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
const bulkActions = ({ hasPublish, isContent }) => [
  ...(hasPublish
    ? [
        { id: 'publish', label: 'Publish' },
        { id: 'unpublish', label: 'Unpublish' },
      ]
    : []),
  { id: 'activate', label: isContent ? 'Publish' : 'Activate' },
  { id: 'deactivate', label: isContent ? 'Unpublish' : 'Deactivate' },
  { id: 'archive', label: 'Archive' },
];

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
  const extraFilters = isOneLevel ? [] : (resource.extraFilters ?? []);
  const columns = resource.columns.filter(
    ({ isParent, isPlace }) => !(isParent && parentId) && !(isPlace && isOneLevel),
  );
  const fields = resource.fields.filter((field) => !(field.name in scope));
  const scopeParams = {
    ...(parentId && { parentId }),
    ...(isOneLevel &&
      Object.fromEntries(
        ['countryId', 'originCountryId', 'stateId'].map((key) => [key, scope[key] ?? 'none']),
      )),
  };
  const { isContent, isFixed, nameOf = (row) => row.name, toValues = (row) => row } = resource;
  const { hasOrder, canRemove = () => true } = resource;
  const words = isContent ? CONTENT_WORDS : RECORD_WORDS;

  const navigate = useNavigate();
  const openEditor = (path) => navigate(`${PATHS.ADMIN}/legalization/${name}/${path}`);
  const openContent = ({ id }) => navigate(`${PATHS.ADMIN}/legalization/service-mapping/${id}`);
  const references = useReferences();
  const refresh = useRefresh();
  const [open, setOpen] = useState(null); // { mode: add | bulk | order | copy | edit | view | delete, row }
  const close = () => setOpen(null);

  const status = useChange(({ row }) =>
    legalizationService.setItemStatus(name, row.id, !row.isActive),
  );
  const publish = useChange(({ row }) =>
    legalizationService.setItemPublished(name, row.id, !row.isPublished),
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
    render: ({ isActive, isPublished, archivedAt }) =>
      archivedAt ? (
        <Badge tone="quiet">Archived</Badge>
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
    ...(filter ? [{ name: 'parentId', label: filter.label, options: optionsFor(filter) }] : []),
    ...extraFilters.map(({ noneLabel, ...extra }) => ({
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
        { id: 'active', name: words.on },
        { id: 'inactive', name: words.off },
        ...(isFixed ? [] : [{ id: 'archived', name: 'Archived' }]),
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
        {button(
          row.isActive ? words.turnOff : words.turnOn,
          row.isActive ? ToggleRight : ToggleLeft,
          () => status.mutate({ row, message: row.isActive ? words.off : words.on }),
        )}
        {hasContentPage && button('Content of', FileText, () => openContent(row))}
        {pageTarget &&
          button('Edit the page of', NotebookPen, () => navigate(pageEditorPath(pageTarget(row))))}
        {!hasContentPage && !hasEditor && button('View', Eye, show('view'))}
        {button('Edit', Pencil, hasEditor ? () => openEditor(row.id) : show('edit'))}
        {!isFixed && button(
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
                  bulk.mutate({ ids, action, message: `Changed ${ids.length}` }),
                nameOf,
                isBusy: bulk.isPending,
              }
        }
        emptyText={`Add the first ${singular} to begin.`}
      />

      {open?.mode === 'bulk' && (
        <BulkMapping serviceId={serviceId} references={references.data} onClose={close} />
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
      {open && !['delete', 'bulk', 'order'].includes(open.mode) && (
        <Modal title={`${TITLES[open.mode]} ${singular}`} onClose={close}>
          {open.mode === 'copy' && copyNote && <p className="mb-5 text-muted">{copyNote}</p>}
          {open.mode === 'view' ? (
            <DetailList
              rows={[
                ...fields
                  .filter(({ kind, showIf }) => kind !== 'heading' && (!showIf || showIf(values)))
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
