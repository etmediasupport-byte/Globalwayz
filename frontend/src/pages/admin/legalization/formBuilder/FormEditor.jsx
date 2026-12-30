import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Eye, Globe, GlobeLock, History, MapPin, Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmModal } from '../../../../components/modals/ConfirmModal.jsx';
import { Badge } from '../../../../components/ui/Badge.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { LoadError } from '../../../../components/ui/LoadError.jsx';
import { PATHS } from '../../../../constants/paths.js';
import { getForm, saveForm, saveFormSettings, unpublishForm } from '../../../../services/formsService.js';
import { formatDateTime } from '../../../../utils/dates.js';
import { createDraftSaver } from '../pageEditor/draftSaver.js';
import { useReferences, useRefresh } from '../useLegalization.js';
import { FieldSettings, StepSettings } from './FieldSettings.jsx';
import { AddFieldDialog, PreviewDialog, SettingsDialog, VersionsDialog } from './FormDialogs.jsx';
import {
  addField,
  allFields,
  changeField,
  changeStep,
  duplicateField,
  duplicateStep,
  moveField,
  moveStep,
  moveToStep,
  nameOfField,
  nameOfStep,
  newField,
  newGuid,
  newStep,
  removeField,
  stepOf,
  typeOf,
} from './formModel.js';
import { StepList } from './StepList.jsx';
import { usedFor } from './formSettings.js';

const LIST_PATH = `${PATHS.ADMIN}/legalization/form-builder`;
const SAVE_TEXT = {
  unsaved: 'Changes not saved yet',
  saving: 'Saving…',
  failed: 'Not saved',
  conflict: 'Not saved',
};
// One message at a time, however often saving is tried again.
const showError = (message) => toast.error(message, { id: 'form-editor-error' });
const bringIntoView = (element) => element?.scrollIntoView?.({ block: 'center' });

/** Messages by the id of the step or field they are about. "steps" is the whole form. */
function byId(details) {
  const problems = {};
  for (const { field, message } of details) problems[field] = [...(problems[field] ?? []), message];
  return problems;
}
const without = (problems, id) =>
  Object.fromEntries(Object.entries(problems).filter(([key]) => key !== id));

function Workspace({ initial, references, onReload }) {
  const { id } = initial;
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  const [state, setState] = useState({ status: 'saved', form: initial, error: null });
  const [steps, setSteps] = useState(initial.steps);
  const [selectedId, setSelectedId] = useState(initial.steps[0]?.id);
  const [problems, setProblems] = useState({});
  const [dialog, setDialog] = useState(null); // { name, stepId? }
  const [isBusy, setIsBusy] = useState(false);
  // What the saver sends. It must not wait for the next render.
  const latest = useRef(steps);
  const settings = useRef(null);
  const { status, form, error } = state;
  const close = () => setDialog(null);

  const [saver] = useState(() =>
    createDraftSaver({
      send: async ({ version, document, event }) => {
        const values = { version, steps: document, isPublishing: event === 'PUBLISHED' };
        try {
          const saved = await saveForm(id, values);
          if (values.isPublishing) setProblems({});
          return saved;
        } catch (saveError) {
          if (saveError.code !== 'FORM_INCOMPLETE') throw saveError;
          // The draft is saved in any case.
          setProblems(byId(saveError.details));
          return saveForm(id, { ...values, isPublishing: false });
        }
      },
      version: initial.version,
      onChange: ({ page, ...change }) => {
        setState((current) => ({ ...current, error: null, ...change, ...(page && { form: page }) }));
        if (change.status === 'failed') showError(`Not saved: ${change.error.message}`);
      },
    }),
  );
  useEffect(() => saver.connect(() => latest.current), [saver]);
  useEffect(
    () => () => {
      saver.close().catch((closeError) => toast.error(`The form was not saved: ${closeError.message}`));
      queryClient.invalidateQueries({ queryKey: ['form-templates'] });
    },
    [saver, queryClient],
  );

  const isSaved = status === 'saved';
  useEffect(() => {
    if (isSaved) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isSaved]);

  /** Runs one action at a time, and reports a failure. */
  const run = async (action) => {
    setIsBusy(true);
    try {
      await action();
    } catch (actionError) {
      showError(actionError.message);
    } finally {
      setIsBusy(false);
    }
  };

  const show = (next) => {
    latest.current = next;
    setSteps(next);
    saver.touch();
  };
  const select = (itemId) => {
    setSelectedId(itemId);
    // On a narrow screen the settings are below the list.
    if (window.matchMedia?.('(width < 64rem)').matches) {
      requestAnimationFrame(() => settings.current?.scrollIntoView?.({ behavior: 'smooth' }));
    }
  };
  const isStep = (itemId) => latest.current.some((step) => step.id === itemId);
  const change = (itemId, values) => {
    show((isStep(itemId) ? changeStep : changeField)(latest.current, itemId, values));
    setProblems((current) => without(current, itemId));
  };

  const actions = {
    select,
    moveStep: (from, to) => show(moveStep(latest.current, from, to)),
    moveField: (stepId, from, to) => show(moveField(latest.current, stepId, from, to)),
    addField: (stepId) => setDialog({ name: 'add', stepId }),
    addStep: () => {
      const step = newStep();
      show([...latest.current, step]);
      select(step.id);
    },
    duplicate: (itemId) => {
      const copyId = newGuid();
      show((isStep(itemId) ? duplicateStep : duplicateField)(latest.current, itemId, copyId));
      setSelectedId(copyId);
    },
    remove: (itemId) => {
      const before = latest.current;
      const index = before.findIndex((step) => step.id === itemId);
      const list = index < 0 ? stepOf(before, itemId).fields : before;
      const at = list.findIndex((item) => item.id === itemId);
      const next = list[at + 1] ?? list[at - 1] ?? stepOf(before, itemId);
      const name = index < 0 ? nameOfField(list[at]) : nameOfStep(list[at], index);
      show(index < 0 ? removeField(before, itemId) : before.toSpliced(index, 1));
      setSelectedId(next?.id);
      const removed = list[at];
      const stepId = stepOf(before, itemId)?.id;
      toast(`“${name}” was deleted`, {
        duration: 10_000,
        action: {
          label: 'Undo',
          onClick: () => {
            // Its step may have been deleted since.
            if (index < 0 && !isStep(stepId)) return;
            show(
              index < 0
                ? addField(latest.current, stepId, removed, at)
                : latest.current.toSpliced(index, 0, removed),
            );
            setSelectedId(itemId);
          },
        },
      });
    },
  };
  /** A new field goes below the selected one. */
  const add = (type) => {
    const field = newField(type);
    const step = latest.current.find((item) => item.id === dialog.stepId);
    const index = step.fields.findIndex((item) => item.id === selectedId);
    show(addField(latest.current, step.id, field, index < 0 ? undefined : index + 1));
    close();
    select(field.id);
  };

  const saveNow = () =>
    run(async () => {
      await saver.save({ event: 'SAVED' });
      toast.success('Draft saved');
    });
  const publish = () =>
    run(async () => {
      const { publishedNumber } = await saver.save({ event: 'PUBLISHED' });
      if (publishedNumber === form.publishedNumber) {
        showError('Not published yet. Your draft is saved. Complete what is marked in red.');
        return;
      }
      toast.success(`Published as version ${publishedNumber}`);
      await refresh();
    });
  const unpublish = () =>
    run(async () => {
      const saved = await unpublishForm(id);
      setState((current) => ({ ...current, form: { ...current.form, ...saved } }));
      close();
      toast.success('Unpublished');
      await refresh();
    });
  const saveSettings = async (values) => {
    const saved = await saveFormSettings(id, values);
    // The steps stay as they are in this window.
    setState((current) => ({ ...current, form: { ...current.form, ...saved } }));
    close();
    toast.success('Saved');
    await refresh();
  };
  const restore = (version) =>
    run(async () => {
      close();
      show(version);
      setSelectedId(version[0]?.id);
      setProblems({});
      await saver.save();
      toast.success('Restored as a draft');
    });
  const keepMine = () =>
    run(async () => {
      const other = await getForm(id);
      await saver.overwrite(other.version);
      toast.success('Your version was saved');
    });

  const isConflict = status === 'conflict';
  const isLocked = isBusy || isConflict;
  const isPublished = form.publishedNumber !== null;
  const openStep = steps.find((step) => step.id === selectedId) ?? stepOf(steps, selectedId);
  const field = allFields(steps).find((item) => item.id === selectedId);
  const problemCount = Object.values(problems).flat().length;

  return (
    <div
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          if (!isLocked) saveNow();
        }
      }}
    >
      <div className="mt-1 mb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-extrabold tracking-tight text-primary">{form.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge tone={isPublished ? 'good' : 'waiting'}>
              {isPublished ? `Published, version ${form.publishedNumber}` : 'Draft'}
            </Badge>
            {form.hasUnpublishedChanges && <Badge tone="waiting">Unpublished changes</Badge>}
            <span role="status" className="text-muted">
              {isSaved ? `Saved ${formatDateTime(form.updatedAt)}` : SAVE_TEXT[status]}
              {status === 'failed' && `: ${error.message}. Keep this window open.`}
            </span>
          </p>
          <p className="mt-2 text-muted">
            {form.assignments.length > 0
              ? `Used for: ${form.assignments.map(usedFor).join('; ')}`
              : 'Not used anywhere yet. Choose the services or places it is for.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isPublished && (
            <Button variant="outline" disabled={isLocked} onClick={() => setDialog({ name: 'unpublish' })}>
              <GlobeLock aria-hidden="true" className="size-5" />
              Unpublish
            </Button>
          )}
          <Button variant="outline" disabled={isLocked} onClick={saveNow}>
            <Save aria-hidden="true" className="size-5" />
            Save draft
          </Button>
          <Button disabled={isLocked} onClick={publish}>
            <Globe aria-hidden="true" className="size-5" />
            Publish
          </Button>
        </div>
      </div>

      {isConflict && (
        <div
          ref={bringIntoView}
          role="alert"
          className="mb-4 rounded-xl border border-red-700 bg-red-50 p-4 sm:p-5"
        >
          <p className="font-bold">This form was changed in another window or by someone else.</p>
          <p className="mt-1">
            Your last changes are only in this window. The version you do not choose is lost.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button disabled={isBusy} onClick={keepMine}>
              Keep mine
            </Button>
            <Button variant="outline" disabled={isBusy} onClick={onReload}>
              Open the other one
            </Button>
          </div>
        </div>
      )}

      {problemCount > 0 && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 font-medium text-red-800">
          {problems.steps?.join('. ') ??
            `${problemCount === 1 ? 'One thing is' : `${problemCount} things are`} left to complete before you can publish. Open what is marked in the list.`}
        </p>
      )}

      <div className="mb-3 flex flex-wrap gap-2">
        <Button variant="outline" className="bg-white" disabled={isLocked} onClick={() => setDialog({ name: 'settings' })}>
          <MapPin aria-hidden="true" className="size-5" />
          Name and places
        </Button>
        <Button variant="outline" className="bg-white" disabled={isLocked} onClick={() => setDialog({ name: 'versions' })}>
          <History aria-hidden="true" className="size-5" />
          Versions
        </Button>
        <Button variant="outline" className="bg-white" onClick={() => setDialog({ name: 'preview' })}>
          <Eye aria-hidden="true" className="size-5" />
          Preview
        </Button>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[23rem_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:p-0.5">
          <StepList
            steps={steps}
            openStepId={openStep?.id}
            selectedId={selectedId}
            problems={problems}
            actions={actions}
          />
        </div>
        <div ref={settings} className="min-w-0 scroll-mt-20">
          {openStep ? (
            <section className="rounded-xl border border-line bg-white p-5 sm:p-6">
              <p className="text-muted">{field ? typeOf(field).name : 'Step'}</p>
              <h2 className="mb-5 text-xl font-bold wrap-anywhere">
                {field ? nameOfField(field) : nameOfStep(openStep, steps.indexOf(openStep))}
              </h2>
              {field ? (
                <FieldSettings
                  key={field.id}
                  field={field}
                  steps={steps}
                  references={references}
                  problems={problems[field.id]}
                  onChange={(values) => change(field.id, values)}
                  onMove={(stepId) => show(moveToStep(latest.current, field.id, stepId))}
                />
              ) : (
                <StepSettings
                  key={openStep.id}
                  step={openStep}
                  steps={steps}
                  references={references}
                  problems={problems[openStep.id]}
                  onChange={(values) => change(openStep.id, values)}
                />
              )}
            </section>
          ) : (
            <p className="rounded-xl border border-dashed border-primary/40 p-8 text-center text-muted">
              {steps.length > 0 ? 'Choose a step or a field to change it.' : 'Add the first step.'}
            </p>
          )}
        </div>
      </div>

      {dialog?.name === 'add' && <AddFieldDialog steps={steps} onAdd={add} onClose={close} />}
      {dialog?.name === 'settings' && (
        <SettingsDialog form={form} references={references} onSave={saveSettings} onClose={close} />
      )}
      {dialog?.name === 'preview' && (
        <PreviewDialog steps={steps} references={references} onClose={close} />
      )}
      {dialog?.name === 'versions' && (
        <VersionsDialog form={form} references={references} onRestore={restore} onClose={close} />
      )}
      {dialog?.name === 'unpublish' && (
        <ConfirmModal
          title={`Unpublish ${form.name}?`}
          confirmLabel="Unpublish"
          isBusy={isBusy}
          onConfirm={unpublish}
          onClose={close}
        >
          Customers get the next form that fits, or the questions under “Application fields”. Your
          draft, its versions and earlier applications stay.
        </ConfirmModal>
      )}
    </div>
  );
}

/** Builds one form template. */
export function FormEditor({ id }) {
  const references = useReferences();
  const { data, error, dataUpdatedAt, refetch } = useQuery({
    queryKey: ['form-template', id],
    queryFn: ({ signal }) => getForm(id, { signal }),
    // The builder holds the newest version, so it is loaded only when the form opens.
    staleTime: Infinity,
    gcTime: 0,
  });
  const failed = error ?? references.error;
  return (
    <>
      <Link to={LIST_PATH} className="inline-flex min-h-11 items-center gap-2 font-medium hover:underline">
        <ArrowLeft aria-hidden="true" className="size-5" />
        All forms
      </Link>
      {failed && (
        <LoadError
          title="The form could not be loaded"
          error={failed}
          onRetry={() => Promise.all([refetch(), references.refetch()])}
        />
      )}
      {!failed && !(data && references.data) && <p role="status">Loading…</p>}
      {!failed && data?.archivedAt && (
        <p className="rounded-xl border border-line bg-white p-5">
          “{data.name}” is in the archive. Restore it in the list of forms to change it.
        </p>
      )}
      {!failed && data && !data.archivedAt && references.data && (
        <Workspace
          key={`${id} ${dataUpdatedAt}`}
          initial={data}
          references={references.data}
          onReload={() => refetch()}
        />
      )}
    </>
  );
}
