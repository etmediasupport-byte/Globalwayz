import { useId } from 'react';
import { Field } from '../../../../components/forms/Field.jsx';
import { ToggleButton } from '../../../../components/ui/ToggleButton.jsx';
import { isBlock, isChoice, isFile, isMultiple, problemsOf } from '../../../../utils/formRules.js';
import { today } from '../../../../components/formRenderer/formState.js';
import { ConditionEditor } from './ConditionEditor.jsx';
import { groupsIn, optionsIn, placesIn } from './formLists.js';
import {
  fieldsBefore,
  freeKey,
  keyFrom,
  nameOfField,
  nameOfStep,
  QUESTION_TYPES,
  retyped,
  stepOf,
} from './formModel.js';

const WIDTHS = [
  { id: 'FULL', name: 'Full width' },
  { id: 'HALF', name: 'Half' },
  { id: 'THIRD', name: 'A third' },
];
const FORMATS = [
  { id: 'ANY', name: 'Anything' },
  { id: 'LETTERS', name: 'Letters only' },
  { id: 'DIGITS', name: 'Digits only' },
  { id: 'LETTERS_DIGITS', name: 'Letters and digits only' },
  { id: 'CUSTOM', name: 'A pattern' },
];
const FILE_TYPES = { DOCUMENT: ['PDF', 'DOCX', 'JPG', 'PNG', 'WEBP'], IMAGE: ['JPG', 'PNG', 'WEBP'] };
const SAVE_AS = {
  TEXT: ['NAME', 'This is the name of the customer'],
  EMAIL: ['EMAIL', 'This is the email address of the customer'],
  PHONE: ['PHONE', 'This is the phone number of the customer'],
  ADDRESS: ['DELIVERY', 'This is the delivery address'],
};
const LIMITS = {
  TEXT: ['Fewest characters', 'Most characters'],
  TEXTAREA: ['Fewest characters', 'Most characters'],
  NUMBER: ['Smallest number', 'Largest number'],
  MULTI_SELECT: ['Fewest options', 'Most options'],
  CHECKBOXES: ['Fewest options', 'Most options'],
  DOCUMENT: ['Fewest files', 'Most files'],
  IMAGE: ['Fewest files', 'Most files'],
};
const HAS_PLACEHOLDER = ['TEXT', 'TEXTAREA', 'EMAIL', 'PHONE', 'NUMBER', 'SELECT', 'MULTI_SELECT', 'COUNTRY', 'STATE'];
/** Types whose rules can have a message of their own. */
const HAS_MESSAGE = ['TEXT', 'TEXTAREA', 'NUMBER', 'DATE', 'MULTI_SELECT', 'CHECKBOXES', 'DOCUMENT', 'IMAGE'];
const isPlace = ({ type }) => type === 'COUNTRY' || type === 'STATE';

const Group = ({ title, children }) => (
  <section className="space-y-4 border-t border-line pt-5">
    <h3 className="text-lg font-bold">{title}</h3>
    {children}
  </section>
);
const Pair = ({ children }) => <div className="grid gap-4 sm:grid-cols-2">{children}</div>;

const isDay = (limit) => limit !== '' && limit !== 'TODAY';
/** A fixed day, or the day on which the form is filled in. */
function DateLimit({ label, value, onChange }) {
  return (
    <div className="space-y-2">
      <Field
        label={label}
        kind="select"
        emptyLabel="No limit"
        options={[
          { id: 'TODAY', name: 'The day the form is filled in' },
          { id: 'DAY', name: 'A date' },
        ]}
        value={isDay(value) ? 'DAY' : value}
        onChange={(kind) => onChange(kind === 'DAY' ? today() : kind)}
      />
      {isDay(value) && (
        <Field label={`${label}, date`} type="date" value={value} onChange={onChange} />
      )}
    </div>
  );
}

function Ticks({ label, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="font-semibold">{label}</legend>
      <div className="mt-1 flex max-h-56 flex-wrap gap-x-6 overflow-y-auto">
        {options.map(({ id, name }) => (
          <label key={id} className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-5 accent-primary"
              checked={value.includes(id)}
              onChange={({ target }) =>
                onChange(target.checked ? [...value, id] : value.filter((other) => other !== id))
              }
            />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function DefaultValue({ field, references, onChange }) {
  const { type, defaultValue: value } = field;
  if (type === 'CONSENT' || type === 'ADDRESS' || isFile(field)) return null;
  const options = isChoice(field)
    ? optionsIn(references, field.optionListId)
    : isPlace(field) && placesIn(references, type);
  if (isMultiple(field)) {
    if (options.length === 0) return null;
    return <Ticks label="Ticked in advance" options={options} value={value} onChange={onChange} />;
  }
  const [problem] = value ? problemsOf(field, value, today()) : [];
  const kind = options ? 'select' : type === 'TEXTAREA' ? 'textarea' : 'input';
  return (
    <Field
      label="Default value"
      optional
      kind={kind}
      {...(options && { options, emptyLabel: 'None' })}
      {...(type === 'DATE' && { type: 'date' })}
      {...(!options && { maxLength: 5000 })}
      hint={
        field.saveAs
          ? 'What the customer entered for the quote is used instead.'
          : type === 'PHONE'
            ? 'With the country code, such as +91 98765 43210.'
            : undefined
      }
      value={value}
      error={problem && !options ? `This does not fit the rules below: ${problem[1]}` : undefined}
      onChange={onChange}
    />
  );
}

function OptionSettings({ field, earlier, references, onChange }) {
  if (isChoice(field)) {
    const isEmpty =
      field.optionListId && optionsIn(references, field.optionListId).length === 0;
    return (
      <Field
        label="Option group"
        kind="select"
        options={groupsIn(references, field.optionListId)}
        hint={
          isEmpty
            ? 'This group has no active options yet, so customers do not see this field. Add them under “Dropdowns and Master Data”.'
            : 'Groups are made under “Dropdowns and Master Data”. The extra charge of an option is added to the price. When the quote already asked for it, this field is left out.'
        }
        value={field.optionListId ?? ''}
        onChange={(id) =>
          onChange({ optionListId: id || null, defaultValue: isMultiple(field) ? [] : '' })
        }
      />
    );
  }
  if (!isPlace(field) && field.type !== 'ADDRESS') return null;
  return (
    <>
      {field.type === 'STATE' && (
        <Field
          label="States of the country chosen in"
          kind="select"
          emptyLabel="All states"
          options={earlier
            .filter(({ type }) => type === 'COUNTRY')
            .map((item) => ({ id: item.id, name: nameOfField(item) }))}
          hint="A country field must come before this one."
          value={field.countryFieldId ?? ''}
          onChange={(id) => onChange({ countryFieldId: id || null })}
        />
      )}
      <Field
        label="Also offer inactive countries and states"
        kind="checkbox"
        hint="For questions that are not about where you offer the service, such as nationality."
        value={field.hasAllPlaces}
        onChange={(hasAllPlaces) => onChange({ hasAllPlaces })}
      />
    </>
  );
}

function Rules({ field, onChange }) {
  const { type, min, max } = field;
  const set = (name) => (value) => onChange({ [name]: value });
  const limits = LIMITS[type];
  return (
    <>
      <Field
        label="The customer must answer this"
        kind="checkbox"
        value={field.isRequired}
        onChange={set('isRequired')}
      />
      {isFile(field) && (
        <>
          <Ticks
            label="Accepted file types"
            options={FILE_TYPES[type].map((id) => ({ id, name: id }))}
            value={field.fileTypes}
            onChange={set('fileTypes')}
          />
          <Field
            label="Largest file in MB"
            type="number"
            min={1}
            max={1000}
            optional
            hint="Empty allows the largest file the server accepts."
            value={field.maxSizeMb || ''}
            onChange={(value) => onChange({ maxSizeMb: Math.min(1000, Math.max(0, Number(value))) })}
          />
        </>
      )}
      {type === 'TEXT' && (
        <Field
          label="What can be written"
          kind="select"
          emptyLabel=""
          options={FORMATS}
          value={field.format}
          onChange={set('format')}
        />
      )}
      {type === 'TEXT' && field.format === 'CUSTOM' && (
        <Field
          label="Pattern"
          maxLength={60}
          hint="A is a letter, 9 is a digit and * is either. Everything else is written as it is. A passport number such as M1234567 is A9999999."
          value={field.mask}
          onChange={set('mask')}
        />
      )}
      {limits && !(type === 'TEXT' && field.format === 'CUSTOM') && (
        <Pair>
          <Field label={limits[0]} optional inputMode="numeric" maxLength={20} value={min} onChange={set('min')} />
          <Field
            label={limits[1]}
            optional
            inputMode="numeric"
            maxLength={20}
            hint={isFile(field) ? 'Empty means one file.' : undefined}
            value={max}
            onChange={set('max')}
          />
        </Pair>
      )}
      {type === 'DATE' && (
        <Pair>
          <DateLimit label="Earliest" value={min} onChange={set('min')} />
          <DateLimit label="Latest" value={max} onChange={set('max')} />
        </Pair>
      )}
      {HAS_MESSAGE.includes(type) && (
        <Field
          label="Message when a rule is broken"
          optional
          maxLength={200}
          hint="Empty explains the rule, such as “Write at least 3 characters”."
          value={field.errorMessage}
          onChange={set('errorMessage')}
        />
      )}
    </>
  );
}

/** Messages of the last attempt to publish. */
export function Problems({ messages = [] }) {
  if (messages.length === 0) return null;
  return (
    <ul role="alert" className="space-y-1 rounded-lg bg-red-50 px-4 py-3 font-medium text-red-800">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
}

function StepOfField({ id, steps, onMove }) {
  if (steps.length < 2) return null;
  return (
    <Field
      label="Step"
      kind="select"
      emptyLabel=""
      options={steps.map((step, index) => ({ id: step.id, name: nameOfStep(step, index) }))}
      value={stepOf(steps, id).id}
      onChange={onMove}
    />
  );
}

const ORDER_PARTS = [
  ['service', 'Service'],
  ['countryId', 'Country where you will use it'],
  ['originCountryId', 'Country that issued it'],
  ['stateId', 'State that issued it'],
  ['cityId', 'City that issued it', true],
  ['visaCategoryId', 'Reason for travel', true],
  ['documentCount', 'Number of documents'],
  ['processingOptionId', 'Speed'],
  ['translationOptionId', 'Translation', true],
  ['translationPages', 'Pages to translate'],
];

/** Parts of the application that are no questions. */
function BlockSettings({ field, steps, problems, onChange, onMove }) {
  const { hiddenParts, partLabels } = field;
  const isOrder = field.type === 'ORDER';
  return (
    <div className="space-y-5">
      <Problems messages={problems} />
      <p className="text-muted">
        {isOrder
          ? 'Customers can change what they chose for their quote here. The price is worked out again when they continue. The options come from your services, places and prices, and the questions from “Application fields”.'
          : 'Shows all answers, the price and the time. It must be in the last step. Consent checkboxes can follow it.'}
      </p>
      <Field
        label="Help text"
        optional
        maxLength={500}
        value={field.helpText}
        onChange={(helpText) => onChange({ helpText })}
      />
      {isOrder && (
        <>
          <Ticks
            label="Leave out"
            options={ORDER_PARTS.filter(([, , isOptional]) => isOptional).map(([id, name]) => ({ id, name }))}
            value={hiddenParts}
            onChange={(parts) => onChange({ hiddenParts: parts })}
          />
          <Group title="Labels">
            {ORDER_PARTS.filter(([part]) => !hiddenParts.includes(part)).map(([part, name]) => (
              <Field
                key={part}
                label={name}
                optional
                maxLength={150}
                placeholder={name}
                value={partLabels[part] ?? ''}
                onChange={(text) => onChange({ partLabels: { ...partLabels, [part]: text } })}
              />
            ))}
          </Group>
        </>
      )}
      <Group title="Place in the form">
        <StepOfField {...{ id: field.id, steps, onMove }} />
      </Group>
    </div>
  );
}

/** onChange(values) changes the field, and onMove(stepId) puts it in another step. */
export const FieldSettings = (props) =>
  isBlock(props.field) ? <BlockSettings {...props} /> : <QuestionSettings {...props} />;

function QuestionSettings({ field, steps, references, problems, onChange, onMove }) {
  const widthId = useId();
  const { id, type, label, key } = field;
  const earlier = fieldsBefore(steps, id);
  const set = (name) => (value) => onChange({ [name]: value });
  const isTaken = steps.some(({ fields }) => fields.some((item) => item.id !== id && item.key === key));
  const [saveAs, saveAsText] = SAVE_AS[type] ?? [];
  return (
    <div className="space-y-5">
      <Problems messages={problems} />
      <Field
        label="Label"
        kind={type === 'CONSENT' ? 'textarea' : 'input'}
        maxLength={500}
        hint={type === 'CONSENT' ? 'What the customer agrees to.' : undefined}
        value={label}
        onChange={set('label')}
        onBlur={() => !key && label.trim() && onChange({ key: freeKey(steps, keyFrom(label), id) })}
      />
      <Pair>
        <Field
          label="Type"
          kind="select"
          emptyLabel=""
          options={QUESTION_TYPES}
          value={type}
          onChange={(next) => onChange(retyped(field, next))}
        />
        <Field
          label="Key"
          maxLength={60}
          hint="Names the answer in saved applications. Small letters, digits and _."
          error={key && isTaken ? 'Another field has this key' : undefined}
          value={key}
          onChange={(text) => onChange({ key: text.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
        />
      </Pair>
      <Field label="Help text" optional maxLength={500} value={field.helpText} onChange={set('helpText')} />
      {HAS_PLACEHOLDER.includes(type) && (
        <Field
          label="Placeholder"
          optional
          maxLength={150}
          hint="Shown while the field is empty."
          value={field.placeholder}
          onChange={set('placeholder')}
        />
      )}
      <OptionSettings {...{ field, earlier, references, onChange }} />
      <DefaultValue {...{ field, references }} onChange={set('defaultValue')} />
      {saveAs && (
        <Field
          label={saveAsText}
          kind="checkbox"
          hint="It is also saved in the application itself, where staff search and write to the customer."
          value={field.saveAs === saveAs}
          onChange={(isOn) => onChange({ saveAs: isOn ? saveAs : '' })}
        />
      )}

      <Group title="Rules">
        <Rules field={field} onChange={onChange} />
      </Group>

      <Group title="Place in the form">
        <div role="group" aria-labelledby={widthId}>
          <p id={widthId} className="mb-1.5 font-semibold">
            Width
          </p>
          <div className="flex flex-wrap gap-2">
            {WIDTHS.map((width) => (
              <ToggleButton
                key={width.id}
                isOn={field.width === width.id}
                onClick={() => onChange({ width: width.id })}
              >
                {width.name}
              </ToggleButton>
            ))}
          </div>
          <p className="mt-1.5 text-sm text-muted">On a phone every field has the full width.</p>
        </div>
        <StepOfField {...{ id, steps, onMove }} />
      </Group>

      <Group title="When it is shown">
        <ConditionEditor
          what="field"
          fields={earlier}
          references={references}
          value={field.visibleWhen}
          onChange={set('visibleWhen')}
        />
      </Group>
    </div>
  );
}

export function StepSettings({ step, steps, references, problems, onChange }) {
  const set = (name) => (value) => onChange({ [name]: value });
  return (
    <div className="space-y-5">
      <Problems messages={problems} />
      <Field label="Title" maxLength={150} value={step.title} onChange={set('title')} />
      <Field
        label="Description"
        kind="textarea"
        rows={3}
        optional
        maxLength={1000}
        value={step.description}
        onChange={set('description')}
      />
      <Field
        label="Use this step"
        kind="checkbox"
        hint="Turn it off to prepare it, or to leave it out for now."
        value={step.isEnabled}
        onChange={set('isEnabled')}
      />
      <Group title="When it is shown">
        <Ticks
          label="Only for these services"
          options={references.services
            .filter((service) => !service.archivedAt || step.serviceIds.includes(service.id))
            .map(({ id, name }) => ({ id, name }))}
          value={step.serviceIds}
          onChange={set('serviceIds')}
        />
        <p className="text-sm text-muted">Without any tick, the step is for every service.</p>
        <ConditionEditor
          what="step"
          fields={fieldsBefore(steps, step.id)}
          references={references}
          value={step.visibleWhen}
          onChange={set('visibleWhen')}
        />
      </Group>
    </div>
  );
}
