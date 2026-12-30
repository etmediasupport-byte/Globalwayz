import { useState } from 'react';
import { toDay } from '../../utils/formRules.js';
import { optionText } from '../../utils/pricing.js';
import { Field } from '../forms/Field.jsx';
import { PhoneField } from '../forms/PhoneField.jsx';
import { fullPhone } from '../legalization/quoteForm.js';
import { AddressField } from './AddressField.jsx';
import { CheckboxesField, MultiSelectField, RadioField } from './ChoiceFields.jsx';
import { FileField } from './FileField.jsx';
import { splitPhone, today } from './formState.js';

const AUTOCOMPLETE = { NAME: 'name', EMAIL: 'email' };

const textProps = ({ field, value, error, onChange }) => ({
  label: field.label,
  value,
  error,
  onChange,
  hint: field.helpText,
  optional: !field.isRequired,
  placeholder: field.placeholder || undefined,
  autoComplete: AUTOCOMPLETE[field.saveAs],
});

const TextInput = (props) => <Field {...textProps(props)} />;
const EmailInput = (props) => <Field type="email" {...textProps(props)} />;
const TextArea = (props) => <Field kind="textarea" rows={4} {...textProps(props)} />;
// A number input would change its value when someone scrolls over it.
const NumberInput = (props) => <Field inputMode="decimal" {...textProps(props)} />;

function DateInput(props) {
  const { min, max } = props.field;
  return (
    <Field
      type="date"
      min={toDay(min, today()) || undefined}
      max={toDay(max, today()) || undefined}
      {...textProps(props)}
    />
  );
}

function SelectInput(props) {
  const { options, placeholder, helpText } = props.field;
  const chosen = options.find(({ id }) => id === props.value);
  return (
    <Field
      kind="select"
      {...textProps(props)}
      options={options.map((option) => ({ id: option.id, name: optionText(option) }))}
      emptyLabel={placeholder || 'Choose…'}
      hint={chosen?.description || helpText}
    />
  );
}

function PhoneInput({ field, value, error, onChange }) {
  const [phone, setPhone] = useState(() => splitPhone(value));
  return (
    <PhoneField
      label={field.label}
      hint={field.helpText}
      optional={!field.isRequired}
      placeholder={field.placeholder || undefined}
      value={phone}
      error={error}
      onChange={(next) => {
        setPhone(next);
        onChange(fullPhone(next));
      }}
    />
  );
}

const ConsentInput = ({ field, value, error, onChange }) => (
  <Field
    kind="checkbox"
    label={
      <span>
        {field.label}
        {!field.isRequired && <span className="font-normal text-muted"> (optional)</span>}
      </span>
    }
    hint={field.helpText}
    value={value}
    error={error}
    onChange={onChange}
  />
);

const INPUTS = {
  TEXT: TextInput,
  EMAIL: EmailInput,
  PHONE: PhoneInput,
  NUMBER: NumberInput,
  DATE: DateInput,
  SELECT: SelectInput,
  MULTI_SELECT: MultiSelectField,
  RADIO: RadioField,
  CHECKBOXES: CheckboxesField,
  TEXTAREA: TextArea,
  COUNTRY: SelectInput,
  STATE: SelectInput,
  ADDRESS: AddressField,
  DOCUMENT: FileField,
  IMAGE: FileField,
  CONSENT: ConsentInput,
};

/**
 * One field of a form made in the form builder. errors: messages by part, where "" is the field
 * itself. Address and file fields use more of the props than the others.
 */
export function FormField({ errors, ...props }) {
  const Input = INPUTS[props.field.type];
  return <Input {...props} errors={errors} error={errors['']} />;
}
