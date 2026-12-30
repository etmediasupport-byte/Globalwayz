import { Plus, Trash2 } from 'lucide-react';
import { Field } from '../../../../components/forms/Field.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { IconButton } from '../../../../components/ui/IconButton.jsx';
import { isChoice } from '../../../../utils/formRules.js';
import { nameOfField, needsValue, operatorsFor, ruleAbout } from './formModel.js';
import { optionsIn, placesIn } from './formLists.js';

const MATCHES = [
  { id: 'ALL', name: 'All of these are true' },
  { id: 'ANY', name: 'At least one of these is true' },
];

function ValueField({ field, references, label, value, onChange }) {
  const shared = { label, value, onChange };
  if (isChoice(field)) {
    return <Field kind="select" options={optionsIn(references, field.optionListId)} {...shared} />;
  }
  if (field.type === 'COUNTRY' || field.type === 'STATE') {
    return <Field kind="select" options={placesIn(references, field.type)} {...shared} />;
  }
  return <Field type={field.type === 'DATE' ? 'date' : 'text'} maxLength={200} {...shared} />;
}

function Rule({ rule, number, fields, references, onChange, onRemove }) {
  const field = fields.find(({ id }) => id === rule.fieldId);
  return (
    <li className="rounded-lg border border-line bg-mist p-3 pt-2">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">Rule {number}</p>
        <IconButton
          label={`Remove rule ${number}`}
          icon={Trash2}
          className="text-red-700"
          onClick={onRemove}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field
          label="Field"
          kind="select"
          options={fields.map((item) => ({ id: item.id, name: nameOfField(item) }))}
          value={field ? rule.fieldId : ''}
          error={rule.fieldId && !field && 'That field was deleted or comes later now'}
          onChange={(id) => onChange(ruleAbout(fields.find((item) => item.id === id)))}
        />
        {field && (
          <Field
            label="Comparison"
            kind="select"
            emptyLabel=""
            options={operatorsFor(field)}
            value={rule.operator}
            onChange={(operator) =>
              onChange({ ...rule, operator, value: needsValue(operator) ? rule.value : '' })
            }
          />
        )}
        {field && needsValue(rule.operator) && (
          <ValueField
            label="Value"
            field={field}
            references={references}
            value={rule.value}
            onChange={(value) => onChange({ ...rule, value })}
          />
        )}
      </div>
    </li>
  );
}

/** When a step or field is shown. fields: those that come before it. value: a condition, or null. */
export function ConditionEditor({ what, fields, references, value, onChange }) {
  const setRules = (rules) => onChange({ ...value, rules });
  if (fields.length === 0 && !value) {
    return (
      <p className="text-muted">
        This {what} is always shown. A condition needs a field that comes before it.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <Field
        kind="checkbox"
        label={`Show this ${what} only when something else was answered`}
        value={value}
        onChange={(isOn) => onChange(isOn ? { match: 'ALL', rules: [ruleAbout()] } : null)}
      />
      {value && (
        <>
          {value.rules.length > 1 && (
            <Field
              label={`Show the ${what} when`}
              kind="select"
              emptyLabel=""
              options={MATCHES}
              value={value.match}
              onChange={(match) => onChange({ ...value, match })}
            />
          )}
          <ol className="space-y-3">
            {value.rules.map((rule, index) => (
              <Rule
                key={index}
                rule={rule}
                number={index + 1}
                fields={fields}
                references={references}
                onChange={(next) => setRules(value.rules.with(index, next))}
                onRemove={() => {
                  const rules = value.rules.toSpliced(index, 1);
                  if (rules.length > 0) setRules(rules);
                  else onChange(null);
                }}
              />
            ))}
          </ol>
          <Button variant="outline" onClick={() => setRules([...value.rules, ruleAbout()])}>
            <Plus aria-hidden="true" className="size-5" />
            Add rule
          </Button>
        </>
      )}
    </div>
  );
}
