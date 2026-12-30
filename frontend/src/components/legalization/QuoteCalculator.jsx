import { useEffect, useRef, useState } from 'react';
import { HOME_COUNTRY } from '../../constants/callingCodes.js';
import { useLegalizationOverview } from '../../hooks/useLegalizationOverview.js';
import { createQuote } from '../../services/legalizationService.js';
import { Field } from '../forms/Field.jsx';
import { PhoneField } from '../forms/PhoneField.jsx';
import { Button } from '../ui/Button.jsx';
import { FormProblem, LoadProblem, OrderChoices } from './OrderChoices.jsx';
import { startingChoices } from './priceDefaults.js';
import { fullPhone, missingValues, toErrors } from './quoteForm.js';
import { QuoteResult } from './QuoteResult.jsx';
import { SpamTrap } from './SpamTrap.jsx';
import { estimateFor, useOrder } from './useOrder.js';

const NO_DETAILS = { name: '', email: '', phone: { country: HOME_COUNTRY, number: '' } };
const DETAIL_NAMES = ['service', 'name', 'email', 'phone'];

/**
 * "Get Instant Quote and Timeline": asks for the customer's details and choices, and shows the
 * price, the time and a way to continue. Everything that can be chosen comes from the API.
 *
 * service: the one the page is about, as returned by the API. It is chosen from the start.
 * services: the ones that can be chosen. Without it, all of them.
 * initial: the places of the page. isPreview: calculates prices, but never saves anything.
 */
export function QuoteCalculator({ service: pageService, services, initial, isPreview = false }) {
  const form = useRef(null);
  const trap = useRef(null);
  const overview = useLegalizationOverview();
  const offered = services ?? overview.data?.services ?? [];
  const list =
    !pageService || offered.some(({ slug }) => slug === pageService.slug)
      ? offered
      : [pageService, ...offered];

  const [slug, setSlug] = useState(pageService?.slug ?? (list.length === 1 ? list[0].slug : ''));
  const [details, setDetails] = useState(NO_DETAILS);
  const [chosen, setChosen] = useState(() => startingChoices(initial));
  const [entered, setEntered] = useState({}); // Answers by field.
  const [errors, setErrors] = useState({}); // Messages by field, and "form" for the whole form.
  const [failures, setFailures] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [result, setResult] = useState(null);
  const [isEditing, setIsEditing] = useState(true);

  const order = useOrder({ slug, chosen, entered, pageService, isPreview });
  const { service, choices, priced, fields, answers, isUnavailable } = order;

  // After a failed attempt, moves to the first field that needs attention.
  useEffect(() => {
    if (failures > 0) {
      form.current?.querySelector('[aria-invalid="true"], [data-form-error]')?.focus();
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
  const detail = (name) => ({
    value: details[name],
    onChange: (value) => {
      setDetails((current) => ({ ...current, [name]: value }));
      clearErrors([name]);
    },
    error: errors[name],
  });

  const submit = async (event) => {
    event.preventDefault();
    if (isSending) return;
    const missing = missingValues({ slug, details, choices, answers, lists: service, fields });
    if (Object.keys(missing).length > 0) {
      fail(missing);
      return;
    }
    setErrors({});
    setIsSending(true);
    try {
      const next = isPreview
        ? await estimateFor(true, service, {
            ...priced,
            optionIds: fields
              .filter(({ id, type }) => type === 'SELECT' && answers[id])
              .map(({ id }) => answers[id])
              .join(','),
          })
        : await createQuote({
            ...priced,
            name: details.name,
            email: details.email,
            phone: fullPhone(details.phone),
            service: slug,
            answers,
            token: result?.token,
            website: trap.current.value,
          });
      if (next.quote?.isOffered === false) {
        fail({ form: 'This service is not available for these choices.' });
      } else if (next.quote) {
        setResult(next);
        setIsEditing(false);
      }
    } catch (error) {
      const shown = new Set([
        ...DETAIL_NAMES,
        ...Object.keys(choices),
        ...fields.map(({ id }) => `answers.${id}`),
      ]);
      fail(toErrors(error, (name) => shown.has(name)));
    } finally {
      setIsSending(false);
    }
  };

  if (!isEditing) {
    return (
      <QuoteResult
        result={result}
        email={isPreview ? '' : details.email.trim()}
        onChange={() => setIsEditing(true)}
      />
    );
  }
  return (
    <form ref={form} onSubmit={submit} noValidate className="space-y-4">
      {!isPreview && <SpamTrap ref={trap} />}
      <Field
        kind="select"
        label="Service"
        options={list.map((item) => ({ id: item.slug, name: item.name }))}
        value={slug}
        onChange={(value) => {
          setSlug(value);
          setEntered({});
          setErrors({});
        }}
        error={errors.service}
      />
      <Field label="Full name" autoComplete="name" {...detail('name')} />
      <Field label="Email" type="email" autoComplete="email" {...detail('email')} />
      <PhoneField label="Phone number" {...detail('phone')} />

      {!services && !pageService && overview.error && (
        <LoadProblem onRetry={overview.refetch}>The services could not be loaded.</LoadProblem>
      )}
      <OrderChoices
        slug={slug}
        order={order}
        errors={errors}
        setChoices={(change) => {
          setChosen(change(choices));
          clearErrors([...Object.keys(choices), 'form']);
        }}
        setAnswer={(id, value) => {
          setEntered((current) => ({ ...current, [id]: value }));
          clearErrors([`answers.${id}`]);
        }}
      />

      {isUnavailable && !errors.form && (
        <p role="status" className="rounded-lg bg-mist p-4 font-medium">
          This service is not available for these choices. Try another country or state.
        </p>
      )}
      <FormProblem>{errors.form}</FormProblem>
      <Button type="submit" className="min-h-12 w-full" disabled={isSending || isUnavailable}>
        {isSending ? 'Calculating…' : 'Calculate Cost'}
      </Button>
      <p className="text-sm text-muted">
        We save your quote and use your details to contact you about it.
      </p>
    </form>
  );
}
