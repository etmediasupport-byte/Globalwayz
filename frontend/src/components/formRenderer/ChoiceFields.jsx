import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { optionText } from '../../utils/pricing.js';
import { CONTROL } from '../forms/controlStyles.js';
import { Group } from './Group.jsx';

const SEARCH_FROM = 10;

function Choice({ option, ...props }) {
  return (
    <label className="flex min-h-11 items-start gap-3 py-2.5">
      <input className="mt-0.5 size-5 shrink-0 accent-primary" {...props} />
      <span>
        {optionText(option)}
        {option.description && (
          <span className="block text-sm text-muted">{option.description}</span>
        )}
      </span>
    </label>
  );
}

export function RadioField({ field, value, error, onChange }) {
  const name = useId();
  return (
    <Group field={field} error={error}>
      {field.options.map((option) => (
        <Choice
          key={option.id}
          option={option}
          type="radio"
          name={name}
          checked={value === option.id}
          onChange={() => onChange(option.id)}
        />
      ))}
      {!field.isRequired && value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="min-h-9 text-sm font-semibold hover:underline"
        >
          Clear
        </button>
      )}
    </Group>
  );
}

function Checkboxes({ options, value, onChange }) {
  return options.map((option) => (
    <Choice
      key={option.id}
      option={option}
      type="checkbox"
      checked={value.includes(option.id)}
      onChange={({ target }) =>
        onChange(
          target.checked ? [...value, option.id] : value.filter((other) => other !== option.id),
        )
      }
    />
  ));
}

export function CheckboxesField({ field, value, error, onChange }) {
  return (
    <Group field={field} error={error}>
      <Checkboxes options={field.options} value={value} onChange={onChange} />
    </Group>
  );
}

/** A dropdown that stays open while several options are chosen. */
export function MultiSelectField({ field, value, error, onChange }) {
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const chosen = field.options.filter(({ id }) => value.includes(id));
  const shown = field.options.filter(({ label }) =>
    label.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <Group field={field} error={error}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setIsOpen(!isOpen)}
        className={`${CONTROL} flex items-center justify-between gap-3 text-left`}
      >
        <span className={chosen.length > 0 ? '' : 'text-muted'}>
          {chosen.map(({ label }) => label).join(', ') || field.placeholder || 'Choose…'}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-5 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      <div
        id={listId}
        hidden={!isOpen}
        className="mt-1 max-h-72 overflow-y-auto rounded-lg border border-line px-3 py-1.5"
      >
        {field.options.length >= SEARCH_FROM && (
          <input
            type="search"
            aria-label={`Search ${field.label}`}
            placeholder="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
            className={`${CONTROL} my-1.5`}
          />
        )}
        {shown.length === 0 && <p className="py-2 text-muted">Nothing matches.</p>}
        <Checkboxes options={shown} value={value} onChange={onChange} />
      </div>
    </Group>
  );
}
