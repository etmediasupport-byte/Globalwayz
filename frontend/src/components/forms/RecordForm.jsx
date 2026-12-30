import { Plus, Trash2 } from 'lucide-react';
import { lazy, Suspense, useId } from 'react';
import { get, set, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Button } from '../ui/Button.jsx';
import { CONTROL } from './controlStyles.js';
import { ChecklistPicker, FilePicker, IconPicker, ImagePicker, TreePicker } from './pickers.jsx';
import { RowsControl } from './RowsControl.jsx';

// Only the dashboard needs it, and it is large.
const RichTextPicker = lazy(() => import('./RichTextPicker.jsx'));

const EMPTY = { checkbox: false, checklist: [], items: [], rows: [] };
const emptyValue = (field) => field.initial ?? EMPTY[field.kind] ?? '';

/** Names may be nested, such as "answers.id". */
function startingValues(fields, values) {
  const result = {};
  for (const field of fields) {
    if (field.kind === 'heading') continue;
    set(result, field.name, get(values, field.name) ?? emptyValue(field));
  }
  return result;
}

const offeredOptions = (field, options = [], values) =>
  field.filterOption
    ? options.filter((option) => field.filterOption(option, values, options))
    : options;

function withoutStaleOnce(fields, formValues, base, optionsFor) {
  const result = structuredClone(formValues);
  for (const field of fields) {
    if (!['select', 'checklist'].includes(field.kind)) continue;
    const values = { ...base, ...result };
    const isShown = !field.showIf || field.showIf(values);
    const ids = new Set(
      isShown ? offeredOptions(field, optionsFor(field), values).map(({ id }) => String(id)) : [],
    );
    const value = get(result, field.name);
    set(
      result,
      field.name,
      field.kind === 'checklist'
        ? value.filter((id) => ids.has(String(id)))
        : ids.has(String(value))
          ? value
          : '',
    );
  }
  return result;
}

/**
 * Choices that are hidden, or no longer offered after another choice changed, are not saved.
 * Dropping one can make another one stale, so this repeats until nothing changes.
 */
function withoutStaleChoices(fields, formValues, base, optionsFor) {
  const next = withoutStaleOnce(fields, formValues, base, optionsFor);
  return JSON.stringify(next) === JSON.stringify(formValues)
    ? next
    : withoutStaleChoices(fields, next, base, optionsFor);
}

function ErrorText({ id, error }) {
  if (!error?.message) return null;
  return (
    <p id={id} className="mt-1.5 text-sm font-medium text-red-700">
      {error.message}
    </p>
  );
}

/** Repeating title and text pairs, such as steps or questions. */
function ItemsControl({ field, control, register, error }) {
  const { fields: rows, append, remove } = useFieldArray({ control, name: field.name });
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{field.label}</legend>
      <ol className="space-y-3">
        {rows.map((row, index) => (
          <li key={row.id} className="space-y-2 rounded-lg border border-line bg-mist p-3">
            <div className="flex gap-2">
              <input
                aria-label={`Item ${index + 1} title`}
                aria-invalid={Boolean(error?.[index]?.title)}
                placeholder="Title"
                className={CONTROL}
                {...register(`${field.name}.${index}.title`)}
              />
              <button
                type="button"
                aria-label={`Remove item ${index + 1}`}
                onClick={() => remove(index)}
                className="flex size-11 shrink-0 items-center justify-center rounded-lg text-red-700 hover:bg-white"
              >
                <Trash2 aria-hidden="true" className="size-5" />
              </button>
            </div>
            <textarea
              aria-label={`Item ${index + 1} text`}
              placeholder="Text (optional)"
              rows={2}
              className={CONTROL}
              {...register(`${field.name}.${index}.text`)}
            />
            <ErrorText error={error?.[index]?.title ?? error?.[index]?.text} />
          </li>
        ))}
      </ol>
      <Button variant="outline" className="mt-3" onClick={() => append({ title: '', text: '' })}>
        <Plus aria-hidden="true" className="size-5" />
        Add item
      </Button>
    </fieldset>
  );
}

function Control({ field, options, value, isDisabled, control, register, error }) {
  const id = useId();
  const { kind = 'text', name, label, optional } = field;
  // A chosen option is described below the dropdown.
  const hint =
    (kind === 'select' && options.find((option) => String(option.id) === String(value))?.description) ||
    field.hint;

  if (kind === 'items') return <ItemsControl {...{ field, control, register, error }} />;
  if (kind === 'rows') return <RowsControl {...{ field, control, register, error }} />;

  if (kind === 'checkbox') {
    return (
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" className="size-5 shrink-0 accent-primary" {...register(name)} />
        <span>
          {label}
          {hint && <span className="block text-sm font-normal text-muted">{hint}</span>}
        </span>
        <ErrorText error={error} />
      </label>
    );
  }

  if (kind === 'heading') return <h3 className="border-t border-line pt-5 text-lg font-bold">{label}</h3>;
  if (kind === 'checklist') {
    return (
      <div>
        <ChecklistPicker {...{ field, options, control }} />
        <ErrorText error={error} />
      </div>
    );
  }
  if (kind === 'icon') return <IconPicker {...{ field, control }} />;
  if (kind === 'image') return <ImagePicker {...{ field, control, error }} />;
  if (kind === 'file') return <FilePicker {...{ field, control, error }} />;
  if (kind === 'richText') {
    return (
      <div>
        <Suspense fallback={<p role="status">Loading the editor…</p>}>
          <RichTextPicker {...{ field, control }} />
        </Suspense>
        <ErrorText error={error} />
      </div>
    );
  }
  if (kind === 'tree') {
    return (
      <div className="space-y-5">
        <TreePicker {...{ field, options, control, error }} />
        <ErrorText error={error} />
      </div>
    );
  }

  const props = {
    id,
    className: CONTROL,
    disabled: isDisabled,
    'aria-invalid': Boolean(error),
    'aria-describedby': `${id}-hint ${id}-error`,
    ...register(name),
  };

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {kind === 'select' && (
        <select {...props}>
          <option value="">{field.emptyLabel ?? 'Choose…'}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      )}
      {kind === 'textarea' && <textarea rows={4} {...props} />}
      {kind === 'text' && <input type={field.inputType ?? 'text'} inputMode={field.inputMode} {...props} />}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      <ErrorText id={`${id}-error`} error={error} />
    </div>
  );
}

/**
 * Builds a form from a list of field descriptions. The API validates the values, and its messages
 * are shown beside the matching inputs.
 *
 * Field: { name, label, kind?, inputType?, options?, filterOption?, hint?, optional?, initial?,
 *          emptyLabel?, isDisabled?, showIf? }
 * kind:  text (default), textarea, select, checkbox, items, rows (RowsControl.jsx), richText
 *        (RichTextPicker.jsx), or one of pickers.jsx: checklist, tree, icon, image and file.
 *        "heading" is only a title between fields.
 * isDisabled: true, or a function of the values. The value is still sent.
 * filterOption(option, values, options) narrows the options using the other values in the form.
 *
 * Without onSave the form is only a preview and has no buttons.
 */
export function RecordForm({
  fields,
  values,
  optionsFor,
  onSave,
  onCancel,
  saveLabel = 'Save',
}) {
  const {
    control,
    register,
    handleSubmit,
    clearErrors,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: startingValues(fields, values),
  });
  const current = { ...values, ...useWatch({ control }) };
  const visible = fields.filter(({ showIf }) => !showIf || showIf(current));

  const submit = async (formValues) => {
    if (!onSave) return;
    try {
      await onSave(withoutStaleChoices(fields, formValues, values, optionsFor));
    } catch (error) {
      const isVisible = (name) =>
        visible.some((field) => name === field.name || name.startsWith(`${field.name}.`));
      const problems = (error.details ?? []).map(({ field, message }) => ({
        name: field.replace(/^body\./, ''),
        message,
      }));
      const shown = problems.filter(({ name }) => isVisible(name));
      shown.forEach(({ name, message }) => setError(name, { message }));
      if (shown.length < problems.length || problems.length === 0) {
        const hidden = problems.find((problem) => !shown.includes(problem));
        setError('root', { message: hidden?.message ?? error.message });
      }
    }
  };

  return (
    <form
      onSubmit={(event) => {
        // Messages about a whole list would otherwise stop the form from being sent again.
        clearErrors();
        return handleSubmit(submit)(event);
      }}
      noValidate
      className="space-y-5"
    >
      {visible.map((field) => (
        <Control
          key={field.name}
          field={field}
          options={offeredOptions(field, optionsFor(field), current)}
          value={get(current, field.name)}
          isDisabled={
            typeof field.isDisabled === 'function' ? field.isDisabled(current) : field.isDisabled
          }
          control={control}
          register={register}
          error={get(errors, field.name)}
        />
      ))}
      {errors.root && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 font-medium text-red-800">
          {errors.root.message}
        </p>
      )}
      {onSave && (
        <div className="flex justify-end gap-3 border-t border-line pt-5">
          {onCancel && (
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Please wait…' : saveLabel}
          </Button>
        </div>
      )}
    </form>
  );
}
