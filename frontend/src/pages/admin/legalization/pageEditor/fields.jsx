import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { CONTROL } from '../../../../components/forms/controlStyles.js';
import { IconChoice } from '../../../../components/forms/IconChoice.jsx';
import { ImageUpload } from '../../../../components/forms/ImageUpload.jsx';

/** A text box with its label. rows makes it a larger one. */
export function TextField({ label, value, onChange, rows, hint, error, ...props }) {
  const id = useId();
  const Control = rows ? 'textarea' : 'input';
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <Control
        id={id}
        rows={rows}
        value={value}
        aria-invalid={Boolean(error)}
        aria-describedby={hint || error ? `${id}-note` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`${CONTROL} ${rows ? 'field-sizing-content max-h-96' : ''}`}
        {...props}
      />
      {(error || hint) && (
        <p
          id={`${id}-note`}
          className={`mt-1.5 text-sm ${error ? 'font-medium text-red-700' : 'text-muted'}`}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}

/** options: [{ id, name }] */
export function SelectField({ label, value, onChange, options }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={CONTROL}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function CheckField({ label, value, onChange, hint }) {
  return (
    <label className="flex items-start gap-3 py-1.5">
      <input
        type="checkbox"
        checked={value}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-primary"
      />
      <span>
        <span className="font-semibold">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

const RATINGS = [5, 4, 3, 2, 1].map((id) => ({ id, name: `${id} ${id === 1 ? 'star' : 'stars'}` }));

/** One field of a repeating entry, as described in constants/sectionTypes.js. */
export function ItemField({ field: { label, kind, placeholder, maxLength = 300 }, value, onChange }) {
  const props = { label, value, onChange };
  switch (kind) {
    case 'textarea':
      return <TextField {...props} rows={2} maxLength={5000} />;
    case 'checkbox':
      return <CheckField {...props} />;
    case 'icon':
      return <IconChoice {...props} hasNone />;
    case 'image':
      return <ImageUpload {...props} />;
    case 'rating':
      return <SelectField {...props} options={RATINGS} onChange={(stars) => onChange(Number(stars))} />;
    default:
      return <TextField {...props} placeholder={placeholder} maxLength={maxLength} />;
  }
}

/** Settings that are not always needed. They start open when they are used. */
export function FieldGroup({ title, note, isUsed, children }) {
  const [isOpen, setIsOpen] = useState(isUsed);
  return (
    <details
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      className="group border-t border-line"
    >
      <summary className="flex min-h-13 cursor-pointer items-center gap-2 py-2 font-bold hover:underline [&::-webkit-details-marker]:hidden">
        {title}
        {note && <span className="font-normal text-muted">{note}</span>}
        <ChevronDown
          aria-hidden="true"
          className="ml-auto size-5 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="space-y-5 pt-1 pb-6">{children}</div>
    </details>
  );
}
