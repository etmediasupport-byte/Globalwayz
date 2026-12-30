import { formatDate } from '../../utils/dates.js';
import { isFile, isFilled } from '../../utils/formRules.js';
import { DetailList } from '../ui/DetailList.jsx';
import { PriceBreakdown } from './PriceBreakdown.jsx';
import { QuoteTime } from './QuoteResult.jsx';

const nameIn = (list, id) => list.find((item) => item.id === id)?.name;

/** An answer as text. form: with its countries and states. files: { name } by id. */
function answerText({ type, options }, value, { form, files }) {
  if (!isFilled(value)) return null;
  if (options) {
    const ids = [value].flat();
    return options
      .filter(({ id }) => ids.includes(id))
      .map(({ label }) => label)
      .join('\n');
  }
  if (isFile({ type })) return value.map((id) => files[id]?.name ?? 'File').join('\n');
  if (type === 'DATE') return formatDate(value);
  if (type === 'CONSENT') return 'Yes';
  if (type === 'ADDRESS') {
    return [
      value.line1,
      value.line2,
      [value.city, value.postalCode].filter(Boolean).join(' '),
      nameIn(form.states, value.stateId) ?? value.region,
      nameIn(form.countries, value.countryId),
    ]
      .filter(Boolean)
      .join('\n');
  }
  return value;
}

const Part = ({ title, onEdit, children }) => (
  <section className="border-t border-line pt-5">
    <div className="flex items-start justify-between gap-4">
      <h3 className="text-lg font-bold">{title}</h3>
      <button
        type="button"
        aria-label={`Edit ${title}`}
        className="min-h-11 px-2 font-semibold underline"
        onClick={onEdit}
      >
        Edit
      </button>
    </div>
    {children}
  </section>
);

/**
 * Everything that was entered, before it is sent.
 *
 * steps: as they are shown, with the answers by field id. onEdit(step) goes back to one.
 * orderRows: [label, text] pairs of the ORDER field. quote: null in a preview.
 */
export function ReviewStep({ field, form, steps, answers, files, orderRows, quote, onEdit }) {
  const rowsOf = (item) =>
    item.type === 'ORDER' ? orderRows : [[item.label, answerText(item, answers[item.id], { form, files })]];
  return (
    <div className="space-y-5">
      {field.helpText && <p className="text-muted">{field.helpText}</p>}
      {steps
        .filter(({ fields }) => !fields.includes(field))
        .map((step) => (
          <Part key={step.id} title={step.title} onEdit={() => onEdit(step)}>
            <DetailList
              rows={step.fields.flatMap(rowsOf).map(([label, text]) => [label, text ?? 'Not given'])}
            />
          </Part>
        ))}
      <section className="space-y-5 border-t border-line pt-5">
        <h3 className="text-lg font-bold">Your quote</h3>
        {!quote && <p className="text-muted">The price and the time are shown here.</p>}
        {quote?.total && (
          <div>
            <PriceBreakdown quote={quote} />
          </div>
        )}
        {quote && !quote.total && (
          <p className="font-semibold">We will send you the price for these choices.</p>
        )}
        {quote && <QuoteTime quote={quote} />}
      </section>
    </div>
  );
}
