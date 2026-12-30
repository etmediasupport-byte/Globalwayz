import { CircleAlert, Copy, GitBranch, Plus, Trash2 } from 'lucide-react';
import { createElement } from 'react';
import { Button } from '../../../../components/ui/Button.jsx';
import { IconButton } from '../../../../components/ui/IconButton.jsx';
import { isBlock } from '../../../../utils/formRules.js';
import { SortableList } from '../pageEditor/SortableList.jsx';
import { nameOfField, nameOfStep, typeOf } from './formModel.js';

const Marks = ({ item, hasProblem }) => (
  <>
    {item.visibleWhen && (
      <GitBranch aria-label="Only shown sometimes" className="size-4 shrink-0 text-muted" />
    )}
    {hasProblem && <CircleAlert aria-label="Not complete" className="size-5 shrink-0 text-red-700" />}
  </>
);

function CopyAndDelete({ name, onCopy, onDelete }) {
  return (
    <>
      {onCopy && <IconButton label={`Duplicate ${name}`} icon={Copy} onClick={onCopy} />}
      <IconButton label={`Delete ${name}`} icon={Trash2} onClick={onDelete} />
    </>
  );
}

const countText = ({ length }) => (length === 1 ? '1 field' : `${length} fields`);

/**
 * The steps, with the fields of the open one. problems: messages by id.
 * actions: { select, moveStep, moveField, duplicate, remove, addStep, addField }
 */
export function StepList({ steps, openStepId, selectedId, problems, actions }) {
  const nameOf = (step, index) => nameOfStep(step, index);
  const hasProblem = ({ id, fields }) =>
    Boolean(problems[id]) || fields.some((field) => problems[field.id]);

  const drawField = (field, index, handle) => {
    const name = nameOfField(field);
    const isSelected = field.id === selectedId;
    return (
      <div className={`flex items-center rounded-lg ${isSelected ? 'bg-mist' : ''}`}>
        {handle}
        <button
          type="button"
          aria-pressed={isSelected}
          onClick={() => actions.select(field.id)}
          className={`flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 text-left hover:bg-mist ${isSelected ? 'font-semibold' : ''}`}
        >
          {createElement(typeOf(field).icon, {
            'aria-hidden': true,
            className: 'size-4.5 shrink-0 text-secondary',
          })}
          <span className="truncate">
            {name}
            {field.isRequired && (
              <>
                <span aria-hidden="true" className="text-red-700"> *</span>
                <span className="sr-only">, required</span>
              </>
            )}
          </span>
          <Marks item={field} hasProblem={problems[field.id]} />
        </button>
        {isSelected && (
          <CopyAndDelete
            name={name}
            onCopy={isBlock(field) ? undefined : () => actions.duplicate(field.id)}
            onDelete={() => actions.remove(field.id)}
          />
        )}
      </div>
    );
  };

  return (
    <div>
      <SortableList
        label="Steps"
        items={steps}
        nameOf={nameOf}
        onMove={actions.moveStep}
        className="space-y-2"
        rowClassName={({ id }) =>
          `rounded-xl border bg-white ${id === selectedId ? 'border-primary ring-1 ring-primary' : 'border-line'}`
        }
      >
        {(step, index, handle) => {
          const name = nameOf(step, index);
          return (
            <>
              <div className="flex items-center p-1.5">
                {handle}
                <button
                  type="button"
                  aria-pressed={step.id === selectedId}
                  aria-expanded={step.id === openStepId}
                  onClick={() => actions.select(step.id)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-mist"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{name}</span>
                    <span className="block text-sm text-muted">
                      Step {index + 1}, {countText(step.fields)}
                      {!step.isEnabled && ', turned off'}
                      {step.isEnabled && step.serviceIds.length > 0 && ', some services'}
                    </span>
                  </span>
                  <Marks item={step} hasProblem={hasProblem(step)} />
                </button>
                {step.id === selectedId && (
                  <CopyAndDelete
                    name={name}
                    onCopy={() => actions.duplicate(step.id)}
                    onDelete={() => actions.remove(step.id)}
                  />
                )}
              </div>
              {step.id === openStepId && (
                <div className="border-t border-line p-1.5">
                  <SortableList
                    label={`Fields of ${name}`}
                    items={step.fields}
                    nameOf={nameOfField}
                    onMove={(from, to) => actions.moveField(step.id, from, to)}
                    rowClassName={() => 'rounded-lg bg-white'}
                  >
                    {drawField}
                  </SortableList>
                  <Button
                    variant="outline"
                    className="mt-1.5 w-full"
                    onClick={() => actions.addField(step.id)}
                  >
                    <Plus aria-hidden="true" className="size-5" />
                    Add a field
                  </Button>
                </div>
              )}
            </>
          );
        }}
      </SortableList>
      <Button variant="outline" className="mt-3 w-full bg-white" onClick={actions.addStep}>
        <Plus aria-hidden="true" className="size-5" />
        Add a step
      </Button>
    </div>
  );
}
