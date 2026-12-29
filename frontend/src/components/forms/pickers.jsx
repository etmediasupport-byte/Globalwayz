import { ImageUp, LoaderCircle, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useController } from 'react-hook-form';
import { SERVICE_ICONS } from '../../constants/serviceIcons.js';
import { uploadImage } from '../../services/legalizationService.js';
import { imageUrl } from '../../utils/images.js';
import { ServiceIcon } from '../legalization/ServiceIcon.jsx';
import { Button } from '../ui/Button.jsx';
import { CONTROL } from './controlStyles.js';

const SEARCH_FROM = 10;

/** Checkboxes with a search box when the list is long. The value is an array of ids. */
export function ChecklistPicker({ field, options, control }) {
  const { field: input } = useController({ name: field.name, control });
  const [search, setSearch] = useState('');
  const nameOf = (option) => option.fullName ?? option.name;
  const shown = options.filter((option) =>
    nameOf(option).toLowerCase().includes(search.trim().toLowerCase()),
  );
  // Choices that another field ruled out are neither counted nor kept.
  const chosen = input.value.filter((id) => options.some((option) => option.id === id));
  const toggle = (id) =>
    input.onChange(chosen.includes(id) ? chosen.filter((item) => item !== id) : [...chosen, id]);
  const addShown = () => input.onChange([...new Set([...chosen, ...shown.map(({ id }) => id)])]);
  const listName = field.label.toLowerCase();

  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">
        {field.label}
        <span className="font-normal text-muted">
          {' '}
          ({chosen.length === 0 ? field.noneLabel : `${chosen.length} chosen`})
        </span>
      </legend>
      {field.hint && <p className="mb-2 text-sm text-muted">{field.hint}</p>}
      {options.length >= SEARCH_FROM && (
        <input
          type="search"
          aria-label={`Search ${listName}`}
          placeholder="Search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={`${CONTROL} mb-2`}
        />
      )}
      <div className="max-h-56 overflow-y-auto rounded-lg border border-line px-3 py-1.5">
        {shown.length === 0 && <p className="py-2 text-muted">Nothing to choose from.</p>}
        {shown.map((option) => (
          <label key={option.id} className="flex min-h-9 items-center gap-3">
            <input
              type="checkbox"
              checked={chosen.includes(option.id)}
              onChange={() => toggle(option.id)}
              className="size-5 accent-primary"
            />
            {nameOf(option)}
          </label>
        ))}
      </div>
      {options.length > 1 && (
        <div className="mt-1 flex gap-5 text-sm font-semibold">
          <button
            type="button"
            aria-label={`Select all ${listName}${search ? ' that match' : ''}`}
            onClick={addShown}
            className="min-h-9 hover:underline"
          >
            {search ? 'Select all that match' : 'Select all'}
          </button>
          {chosen.length > 0 && (
            <button
              type="button"
              aria-label={`Clear ${listName}`}
              onClick={() => input.onChange([])}
              className="min-h-9 hover:underline"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </fieldset>
  );
}

/** One dropdown per level of nested options. The value is the deepest choice. */
export function TreePicker({ field, options, control, error }) {
  const id = useId();
  const { field: input } = useController({ name: field.name, control });
  const byId = new Map(options.map((option) => [option.id, option]));

  const path = [];
  for (let item = byId.get(input.value); item; item = byId.get(item.parentId)) path.unshift(item);

  const levels = [...path, null]
    .map((chosen, depth) => ({
      chosen,
      above: path[depth - 1]?.id ?? '',
      choices: options.filter(({ parentId }) =>
        depth === 0 ? !byId.has(parentId) : parentId === path[depth - 1].id,
      ),
    }))
    .filter(({ choices }) => choices.length > 0);

  return levels.map(({ chosen, above, choices }, depth) => (
    <div key={depth}>
      <label htmlFor={`${id}-${depth}`} className="mb-1.5 block font-semibold">
        {depth === 0 ? field.label : field.levelLabel}
        {(depth > 0 || field.optional) && (
          <span className="font-normal text-muted"> (optional)</span>
        )}
      </label>
      <select
        id={`${id}-${depth}`}
        value={chosen?.id ?? ''}
        aria-invalid={depth === 0 && Boolean(error)}
        onChange={(event) => input.onChange(event.target.value || above)}
        className={CONTROL}
      >
        <option value="">{depth === 0 ? (field.emptyLabel ?? 'Choose…') : 'None'}</option>
        {choices.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  ));
}

export function IconPicker({ field, control }) {
  const { field: input } = useController({ name: field.name, control });
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{field.label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {Object.keys(SERVICE_ICONS).map((name) => (
          <label
            key={name}
            title={name}
            className="flex size-11 cursor-pointer items-center justify-center rounded-lg border border-line has-checked:border-primary has-checked:bg-primary has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-secondary"
          >
            <input
              type="radio"
              name={field.name}
              aria-label={name.replaceAll('-', ' ')}
              checked={input.value === name}
              onChange={() => input.onChange(name)}
              className="sr-only"
            />
            <ServiceIcon name={name} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ImagePicker({ field, control, error }) {
  const id = useId();
  const { field: input } = useController({ name: field.name, control });
  const [isUploading, setIsUploading] = useState(false);
  const [problem, setProblem] = useState('');

  const upload = async (event) => {
    const [file] = event.target.files;
    event.target.value = ''; // Lets the same file be chosen again.
    if (!file) return;
    setProblem('');
    setIsUploading(true);
    try {
      input.onChange(await uploadImage(file));
    } catch (uploadError) {
      setProblem(uploadError.message);
    } finally {
      setIsUploading(false);
    }
  };

  const Icon = isUploading ? LoaderCircle : ImageUp;
  const message = problem || error?.message;
  return (
    <div>
      <p className="mb-1.5 font-semibold">
        {field.label} <span className="font-normal text-muted">(optional)</span>
      </p>
      {input.value && (
        <img
          src={imageUrl(input.value)}
          alt={`Current ${field.label.toLowerCase()}`}
          className="mb-3 max-h-40 rounded-lg border border-line"
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={id}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-primary/50 px-4 font-semibold hover:bg-mist has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-secondary"
        >
          <Icon aria-hidden="true" className={`size-5 ${isUploading ? 'animate-spin' : ''}`} />
          {isUploading ? 'Uploading…' : input.value ? 'Replace image' : 'Upload image'}
          <input
            id={id}
            type="file"
            aria-label={field.label}
            accept="image/jpeg,image/png,image/webp"
            disabled={isUploading}
            onChange={upload}
            className="sr-only"
          />
        </label>
        {input.value && (
          <Button variant="outline" onClick={() => input.onChange('')}>
            <Trash2 aria-hidden="true" className="size-5" />
            Remove
          </Button>
        )}
      </div>
      <p className="mt-1.5 text-sm text-muted">{field.hint}</p>
      {message && (
        <p role="alert" className="mt-1.5 text-sm font-medium text-red-700">
          {message}
        </p>
      )}
    </div>
  );
}
