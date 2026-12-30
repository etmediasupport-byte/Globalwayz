import { Ban } from 'lucide-react';
import { useId } from 'react';
import { SERVICE_ICONS } from '../../constants/serviceIcons.js';
import { ServiceIcon } from '../legalization/ServiceIcon.jsx';

/** hasNone adds a choice without an icon, which is an empty value. */
export function IconChoice({ label, value, onChange, hasNone = false }) {
  const group = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {[...(hasNone ? [''] : []), ...Object.keys(SERVICE_ICONS)].map((name) => (
          <label
            key={name}
            title={name || 'No icon'}
            className="flex size-11 cursor-pointer items-center justify-center rounded-lg border border-line has-checked:border-primary has-checked:bg-primary has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-secondary"
          >
            <input
              type="radio"
              name={group}
              aria-label={name.replaceAll('-', ' ') || 'No icon'}
              checked={value === name}
              onChange={() => onChange(name)}
              className="sr-only"
            />
            {name ? <ServiceIcon name={name} /> : <Ban aria-hidden="true" className="size-5" />}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
