import { Plus, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { useFieldArray } from 'react-hook-form';
import { Button } from '../ui/Button.jsx';
import { CONTROL } from './controlStyles.js';

function Cell({ column, name, label, register, error }) {
  const id = useId();
  const { kind = 'text', options, placeholder, inputMode, isWide } = column;
  if (kind === 'checkbox') {
    return (
      <label className="flex min-h-11 items-center gap-3 sm:col-span-2">
        <input type="checkbox" className="size-5 shrink-0 accent-primary" {...register(name)} />
        {column.label}
      </label>
    );
  }
  const props = {
    id,
    className: CONTROL,
    'aria-label': label,
    'aria-invalid': Boolean(error),
    'aria-describedby': `${id}-error`,
    ...register(name),
  };
  return (
    <div className={isWide ? 'sm:col-span-2' : ''}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {column.label}
      </label>
      {kind === 'select' ? (
        <select {...props}>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      ) : (
        <input type="text" inputMode={inputMode} placeholder={placeholder} {...props} />
      )}
      {error?.message && (
        <p id={`${id}-error`} className="mt-1 text-sm font-medium text-red-700">
          {error.message}
        </p>
      )}
    </div>
  );
}

/**
 * Repeating rows with several values, such as the charges of a price.
 * field: { name, label, hint?, rowName, newRow, columns }
 * column: { name, label, kind?, options?, placeholder?, inputMode?, isWide? }, where kind is text
 * (default), select or checkbox.
 */
export function RowsControl({ field, control, register, error }) {
  const { fields: rows, append, remove } = useFieldArray({ control, name: field.name });
  return (
    <fieldset>
      <legend className="font-semibold">{field.label}</legend>
      {field.hint && <p className="mt-1 text-sm text-muted">{field.hint}</p>}
      <ol className="mt-3 space-y-3">
        {rows.map((row, index) => (
          <li key={row.id} className="relative rounded-lg border border-line bg-mist p-3 pt-2">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted">
                {field.rowName} {index + 1}
              </p>
              <button
                type="button"
                aria-label={`Remove ${field.rowName.toLowerCase()} ${index + 1}`}
                onClick={() => remove(index)}
                className="flex size-11 items-center justify-center rounded-lg text-red-700 hover:bg-white"
              >
                <Trash2 aria-hidden="true" className="size-5" />
              </button>
            </div>
            <div className="grid items-start gap-3 sm:grid-cols-2">
              {field.columns.map((column) => (
                <Cell
                  key={column.name}
                  column={column}
                  name={`${field.name}.${index}.${column.name}`}
                  label={`${column.label}, ${field.rowName.toLowerCase()} ${index + 1}`}
                  register={register}
                  error={error?.[index]?.[column.name]}
                />
              ))}
            </div>
          </li>
        ))}
      </ol>
      {error?.message && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-700">
          {error.message}
        </p>
      )}
      <Button variant="outline" className="mt-3" onClick={() => append({ ...field.newRow })}>
        <Plus aria-hidden="true" className="size-5" />
        Add {field.rowName.toLowerCase()}
      </Button>
    </fieldset>
  );
}
