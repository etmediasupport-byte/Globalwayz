import { useId } from 'react';
import { CONTROL } from './controlStyles.js';

export function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-sm font-medium text-red-700">
      {message}
    </p>
  );
}

/**
 * One labelled input whose value is kept by the parent. For whole forms, use RecordForm.
 * kind: input (default), textarea, select or checkbox. options: [{ id, name }], for a select.
 * onChange receives the value itself. Anything else is passed to the input.
 */
export function Field({
  label,
  kind = 'input',
  options = [],
  emptyLabel = 'Choose…',
  value,
  onChange,
  error,
  hint,
  optional,
  ...props
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  const shared = {
    id,
    'aria-invalid': Boolean(error),
    'aria-describedby': describedBy || undefined,
    ...props,
  };

  if (kind === 'checkbox') {
    return (
      <div>
        <label htmlFor={id} className="flex min-h-11 items-center gap-3 font-semibold">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) => onChange(event.target.checked)}
            className="size-5 shrink-0 accent-primary"
            {...shared}
          />
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="text-sm text-muted">
            {hint}
          </p>
        )}
        <FieldError id={`${id}-error`} message={error} />
      </div>
    );
  }

  const Control = kind;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      <Control
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={CONTROL}
        {...shared}
      >
        {kind === 'select' ? (
          <>
            {emptyLabel && <option value="">{emptyLabel}</option>}
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </>
        ) : undefined}
      </Control>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
