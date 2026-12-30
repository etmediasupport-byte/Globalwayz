import { useId } from 'react';
import { FieldError } from '../forms/Field.jsx';

/** A question with several controls. */
export function Group({ field, error, children }) {
  const id = useId();
  const { label, helpText, isRequired } = field;
  return (
    <fieldset
      aria-describedby={[helpText && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}
      className="min-w-0"
    >
      <legend className="mb-1.5 font-semibold">
        {label}
        {!isRequired && <span className="font-normal text-muted"> (optional)</span>}
      </legend>
      {helpText && (
        <p id={`${id}-hint`} className="mb-2 text-sm text-muted">
          {helpText}
        </p>
      )}
      {children}
      <FieldError id={`${id}-error`} message={error} />
    </fieldset>
  );
}
