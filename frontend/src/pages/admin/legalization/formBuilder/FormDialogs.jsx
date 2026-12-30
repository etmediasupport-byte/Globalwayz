import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { createElement, useRef, useState } from 'react';
import { FormRenderer } from '../../../../components/formRenderer/FormRenderer.jsx';
import { OrderStep } from '../../../../components/legalization/OrderStep.jsx';
import { startingChoices } from '../../../../components/legalization/priceDefaults.js';
import { ReviewStep } from '../../../../components/legalization/ReviewStep.jsx';
import { Field } from '../../../../components/forms/Field.jsx';
import { RecordForm } from '../../../../components/forms/RecordForm.jsx';
import { Modal } from '../../../../components/modals/Modal.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { LoadError } from '../../../../components/ui/LoadError.jsx';
import { ToggleButton } from '../../../../components/ui/ToggleButton.jsx';
import { getFormVersion, getFormVersions, previewForm } from '../../../../services/formsService.js';
import { formatDateTime } from '../../../../utils/dates.js';
import { newGuid, typesToAdd } from './formModel.js';
import { NAME_FIELDS } from './formSettings.js';

export function AddFieldDialog({ steps, onAdd, onClose }) {
  return (
    <Modal title="Add a field" isWide onClose={onClose}>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {typesToAdd(steps).map(({ id, name, hint, icon }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onAdd(id)}
              className="flex h-full w-full items-start gap-3 rounded-xl border border-line p-4 text-left transition-colors hover:border-primary hover:bg-mist"
            >
              {createElement(icon, {
                'aria-hidden': true,
                className: 'mt-0.5 size-5 shrink-0 text-secondary',
              })}
              <span>
                <span className="block font-bold">{name}</span>
                <span className="mt-0.5 block text-sm text-muted">{hint}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

// --- Name and places ---

const isKept = ({ archivedAt }) => !archivedAt;
const listOf = (items, emptyName) => [
  { id: '', name: emptyName },
  ...items.filter(isKept).map(({ id, name, fullName }) => ({ id, name: fullName ?? name })),
];
const placeColumns = ({ services, countries, states }) => [
  { name: 'serviceId', label: 'Service', kind: 'select', options: listOf(services, 'Every service') },
  { name: 'countryId', label: 'Destination country', kind: 'select', options: listOf(countries, 'Any destination') },
  { name: 'originCountryId', label: 'Issuing country', kind: 'select', options: listOf(countries, 'Any country') },
  { name: 'stateId', label: 'Issuing state', kind: 'select', options: listOf(states, 'Any state') },
];
const NO_PLACE = { serviceId: '', countryId: '', originCountryId: '', stateId: '' };
const placeOf = (values) =>
  Object.fromEntries(Object.keys(NO_PLACE).map((key) => [key, values[key] ?? '']));

export function SettingsDialog({ form, references, onSave, onClose }) {
  const { name, description, assignments } = form;
  return (
    <Modal title="Name and places" onClose={onClose}>
      <RecordForm
        fields={[
          ...NAME_FIELDS,
          {
            name: 'assignments',
            label: 'Where the form is used',
            kind: 'rows',
            rowName: 'Place',
            newRow: NO_PLACE,
            hint: 'Each place can be a service, a country, a state or a combination. When several forms fit, one for the service comes first, then one for the destination, the issuing state and the issuing country. Changes apply as soon as you save them.',
            columns: placeColumns(references),
          },
        ]}
        values={{ name, description, assignments: assignments.map(placeOf) }}
        optionsFor={() => []}
        onSave={onSave}
        onCancel={onClose}
      />
    </Modal>
  );
}

// --- Preview ---

const SCREENS = [
  { id: 'max-w-3xl', name: 'Computer' },
  { id: 'max-w-90', name: 'Phone' },
];

/** The form as customers get it, without a quote. */
function PreviewForm({ form, onDone }) {
  const orderStep = useRef(null);
  const [order, setOrder] = useState({ service: '', choices: startingChoices(), answers: {} });
  return (
    <FormRenderer
      form={form}
      submitLabel="Send application"
      renderOrder={(field) => (
        <OrderStep ref={orderStep} field={field} steps={form.steps} value={order} onChange={setOrder} />
      )}
      renderReview={(field, entered) => (
        <ReviewStep
          {...{ field, form }}
          quote={null}
          orderRows={[['Service and choices', 'What the customer chose']]}
          {...entered}
        />
      )}
      onNext={async ({ fields }) =>
        !fields.some(({ type }) => type === 'ORDER') || orderStep.current.read() !== null
      }
      onUpload={async (field, { name, size }) => ({ id: newGuid(), name, size })}
      onSubmit={async () => onDone()}
    />
  );
}

/** The form with real options. Nothing in it is sent or saved. */
export function FormPreviewPanel({ steps, references }) {
  const [place, setPlace] = useState(NO_PLACE);
  const [screen, setScreen] = useState(SCREENS[0].id);
  const [isDone, setIsDone] = useState(false);
  const { data, error, refetch, dataUpdatedAt } = useQuery({
    queryKey: ['form-preview', steps, place],
    queryFn: ({ signal }) => previewForm({ steps, ...place }, { signal }),
    placeholderData: keepPreviousData,
    gcTime: 0,
  });
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {placeColumns(references).map(({ name, label, options }) => (
          <Field
            key={name}
            label={label}
            kind="select"
            emptyLabel=""
            options={options.map((option) => (option.id ? option : { id: '', name: 'Not chosen' }))}
            value={place[name]}
            onChange={(id) => setPlace({ ...place, [name]: id })}
          />
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        {SCREENS.map(({ id, name }) => (
          <ToggleButton key={id} isOn={id === screen} onClick={() => setScreen(id)}>
            {name}
          </ToggleButton>
        ))}
      </div>
      <div className="mt-4 rounded-xl bg-mist p-3 sm:p-6">
        {error && <LoadError title="The preview could not be loaded" error={error} onRetry={refetch} />}
        {!error && !data && <p role="status">Loading…</p>}
        {!error && data && (
          <div className={`mx-auto rounded-xl border border-line bg-white p-5 ${screen}`}>
            {isDone ? (
              <div role="status">
                <p className="text-lg font-bold">The form is complete</p>
                <p className="mt-1 text-muted">This is only a preview, so nothing was sent.</p>
                <Button variant="outline" className="mt-4" onClick={() => setIsDone(false)}>
                  Start again
                </Button>
              </div>
            ) : (
              <PreviewForm key={dataUpdatedAt} form={data} onDone={() => setIsDone(true)} />
            )}
          </div>
        )}
      </div>
    </>
  );
}

export const PreviewDialog = ({ steps, references, onClose }) => (
  <Modal title="Preview" isWide onClose={onClose}>
    <FormPreviewPanel steps={steps} references={references} />
  </Modal>
);

// --- Published versions ---

const countText = (count) =>
  count === 0 ? 'No applications' : count === 1 ? '1 application' : `${count} applications`;

/** onRestore(steps) puts an earlier version back into the builder. */
export function VersionsDialog({ form, references, onRestore, onClose }) {
  const [chosen, setChosen] = useState(null);
  const list = useQuery({
    queryKey: ['form-versions', form.id],
    queryFn: ({ signal }) => getFormVersions(form.id, { signal }),
    staleTime: 0,
  });
  const id = chosen ?? list.data?.[0]?.id;
  const version = useQuery({
    queryKey: ['form-version', form.id, id],
    queryFn: ({ signal }) => getFormVersion(form.id, id, { signal }),
    enabled: Boolean(id),
    staleTime: Infinity,
  });
  const failed = [list, version].find(({ error }) => error);

  return (
    <Modal title="Published versions" isWide onClose={onClose}>
      {failed && (
        <LoadError title="The versions could not be loaded" error={failed.error} onRetry={failed.refetch} />
      )}
      {list.isPending && <p role="status">Loading…</p>}
      {list.data?.length === 0 && (
        <p className="text-muted">
          There are none yet. Every time you publish, a version is kept here. Applications always keep
          the version they were filled in with.
        </p>
      )}
      {!failed && list.data?.length > 0 && (
        <div className="grid gap-5 md:grid-cols-[15rem_minmax(0,1fr)]">
          <ol className="max-h-48 space-y-1 overflow-y-auto md:max-h-[70vh]">
            {list.data.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={item.id === id}
                  onClick={() => setChosen(item.id)}
                  className="w-full rounded-lg px-3 py-2 text-left hover:bg-mist aria-pressed:bg-primary aria-pressed:text-white"
                >
                  <span className="block font-semibold">
                    Version {item.number}
                    {item.number === form.publishedNumber && ', in use'}
                  </span>
                  <span className="block text-sm">{formatDateTime(item.createdAt)}</span>
                  <span className="block text-sm">{countText(item.applications)}</span>
                  {item.author && <span className="block text-sm break-all">{item.author}</span>}
                </button>
              </li>
            ))}
          </ol>
          {version.data && (
            <div>
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <Button onClick={() => onRestore(version.data.steps)}>Restore this version</Button>
                <p className="text-sm text-muted">
                  It replaces your draft. Customers get it only when you publish.
                </p>
              </div>
              <FormPreviewPanel key={id} steps={version.data.steps} references={references} />
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
