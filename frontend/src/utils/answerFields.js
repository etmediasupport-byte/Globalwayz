import { optionsByField } from './options.js';
import { isClosest } from './places.js';
import { withFee } from './pricing.js';

const INPUTS = {
  TEXT: {},
  TEXTAREA: { kind: 'textarea' },
  NUMBER: { inputMode: 'decimal' },
  EMAIL: { inputType: 'email' },
  PHONE: { inputType: 'tel' },
  DATE: { inputType: 'date' },
  CHECKBOX: { kind: 'checkbox' },
  SELECT: { kind: 'select' },
};

/** A service's own fields can be replaced by those of a destination or issuing place. */
function isAsked(field, fields, values) {
  const { serviceId } = field;
  if (!serviceId) return true;
  const sameService = fields.filter((other) => other.serviceId === serviceId);
  return serviceId === values.serviceId && isClosest(field, sameService, values);
}

/**
 * Turns fields made in the form builder into RecordForm fields.
 * fixedOptionIds: options that were chosen before and are not in this form.
 */
export function toAnswerFields(fields, fixedOptionIds) {
  const offeredBy = (values) =>
    optionsByField(
      fields.filter((field) => isAsked(field, fields, values)),
      values,
      fixedOptionIds,
    );
  return fields.map((field) => toAnswerField(field, fields, offeredBy));
}

function toAnswerField(field, fields, offeredBy) {
  const { id, type, label, helpText, isRequired, options } = field;
  return {
    ...(type === 'FILE'
      ? // Shown so the form is complete, but files cannot be sent until uploads are built.
        { hint: 'File uploads are not available yet.', isDisabled: true }
      : { hint: helpText }),
    ...INPUTS[type],
    name: `answers.${id}`,
    label,
    optional: !isRequired,
    ...(type === 'SELECT' && {
      options: options.map((option) => ({
        id: option.id,
        name: withFee({ ...option, name: option.label }),
        description: option.description,
      })),
      filterOption: (option, values) =>
        Boolean(offeredBy(values).get(id)?.some((offered) => offered.id === option.id)),
    }),
    // Without anything to choose, a dropdown is left out.
    showIf: (values) =>
      isAsked(field, fields, values) &&
      (type !== 'SELECT' || offeredBy(values).get(id).length > 0),
  };
}

const answerText = ({ type, value, text }) => (type === 'CHECKBOX' ? 'Yes' : (text ?? value));

/** Saved answers as rows for a DetailList. */
export const answerRows = (answers) =>
  (answers ?? []).map((answer) => [answer.label, answerText(answer)]);
