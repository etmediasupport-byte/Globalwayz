import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { CALLING_CODES } from '../../constants/callingCodes.js';
import { CONTROL } from './controlStyles.js';
import { FieldError } from './Field.jsx';

/** A phone number with a list of country codes. value: { country, number } */
export function PhoneField({ label, value, onChange, error, hint, optional, placeholder }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  const { code } = CALLING_CODES.find(({ country }) => country === value.country);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      <div className="flex gap-2">
        {/* Closed, the list shows only the code. Its options also have the name of the country. */}
        <div className="relative flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-primary/50 bg-white px-3 focus-within:outline-2 focus-within:outline-offset-2 hover:border-primary">
          <span aria-hidden="true">+{code}</span>
          <ChevronDown aria-hidden="true" className="size-4" />
          <select
            aria-label="Country code"
            autoComplete="tel-country-code"
            value={value.country}
            onChange={(event) => onChange({ ...value, country: event.target.value })}
            className="absolute inset-0 w-full cursor-pointer bg-white text-primary opacity-0"
          >
            {CALLING_CODES.map((item) => (
              <option key={item.country} value={item.country}>
                {item.name} (+{item.code})
              </option>
            ))}
          </select>
        </div>
        <input
          id={id}
          type="tel"
          autoComplete="tel-national"
          placeholder={placeholder}
          value={value.number}
          onChange={(event) => onChange({ ...value, number: event.target.value })}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className={CONTROL}
        />
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
