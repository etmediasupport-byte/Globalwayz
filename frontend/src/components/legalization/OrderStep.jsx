import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useLegalizationOverview } from '../../hooks/useLegalizationOverview.js';
import { Field } from '../forms/Field.jsx';
import { FormProblem, LoadProblem, OrderChoices } from './OrderChoices.jsx';
import { missingValues, toErrors } from './quoteForm.js';
import { useOrder } from './useOrder.js';

/**
 * The service and choices of a quote inside an application form.
 *
 * field: the ORDER field of the form. value: { service, choices, answers }, where service is a slug.
 * steps: of the form. A question is left out when one of them offers the same options, unless it was
 *        answered in the quote or is required.
 * ref gets: read() resolves what is wrong first, and returns the order or null.
 *           refuse(error) shows why the server did not accept it.
 */
export function OrderStep({ ref, field, steps, value, onChange }) {
  const { service: slug, choices: chosen, answers: entered } = value;
  const root = useRef(null);
  const [errors, setErrors] = useState({});
  const [failures, setFailures] = useState(0);
  const overview = useLegalizationOverview();
  const order = useOrder({ slug, chosen, entered });
  const { service, estimate, choices, priced, answers, isUnavailable } = order;
  const askedLater = new Set(
    steps.flatMap((step) => step.fields).flatMap(({ options = [] }) => options.map(({ id }) => id)),
  );
  const fields = order.fields.filter(
    ({ id, isRequired, options }) =>
      isRequired || answers[id] || !options.some((option) => askedLater.has(option.id)),
  );
  const listed = overview.data?.services ?? [];
  // A service that is no longer listed can still be the one of the quote.
  const services =
    !service || listed.some((item) => item.slug === slug) ? listed : [service, ...listed];

  useEffect(() => {
    if (failures > 0) {
      root.current?.querySelector('[aria-invalid="true"], [data-form-error]')?.focus();
    }
  }, [failures]);
  const fail = (problems) => {
    setErrors(problems);
    setFailures((count) => count + 1);
  };
  const clearErrors = (names) =>
    setErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([name]) => !names.includes(name))),
    );

  useImperativeHandle(ref, () => ({
    read: () => {
      const missing = missingValues({ slug, choices, answers, lists: service, fields });
      if (slug && !estimate.data) missing.form = 'Wait until the choices are loaded.';
      if (isUnavailable) missing.form = 'This service is not available for these choices.';
      if (Object.keys(missing).length > 0) {
        fail(missing);
        return null;
      }
      return { service: slug, choices: priced, answers };
    },
    refuse: (error) => {
      const shown = new Set([
        'service',
        ...Object.keys(choices),
        ...fields.map(({ id }) => `answers.${id}`),
      ]);
      fail(toErrors(error, (name) => shown.has(name)));
    },
  }));

  return (
    <div ref={root} className="space-y-4">
      {field.helpText && <p className="text-muted">{field.helpText}</p>}
      <Field
        kind="select"
        label={field.partLabels.service || 'Service'}
        options={services.map((item) => ({ id: item.slug, name: item.name }))}
        value={slug}
        onChange={(service) => {
          onChange({ ...value, service, answers: {} });
          setErrors({});
        }}
        error={errors.service}
      />
      {overview.error && (
        <LoadProblem onRetry={overview.refetch}>The services could not be loaded.</LoadProblem>
      )}
      <OrderChoices
        slug={slug}
        order={{ ...order, fields }}
        errors={errors}
        labels={field.partLabels}
        hidden={field.hiddenParts}
        setChoices={(change) => {
          onChange({ ...value, choices: change(choices) });
          clearErrors([...Object.keys(choices), 'form']);
        }}
        setAnswer={(id, answer) => {
          onChange({ ...value, answers: { ...entered, [id]: answer } });
          clearErrors([`answers.${id}`]);
        }}
      />
      {isUnavailable && !errors.form && (
        <p role="status" className="rounded-lg bg-mist p-4 font-medium">
          This service is not available for these choices. Try another country or state.
        </p>
      )}
      <FormProblem>{errors.form}</FormProblem>
      <p className="text-sm text-muted">We update your price when you continue.</p>
    </div>
  );
}
