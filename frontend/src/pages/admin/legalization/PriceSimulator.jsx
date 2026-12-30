import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { CONTROL } from '../../../components/forms/controlStyles.js';
import { PriceBreakdown } from '../../../components/legalization/PriceBreakdown.jsx';
import { PriceChoices } from '../../../components/legalization/PriceChoices.jsx';
import { startingChoices } from '../../../components/legalization/priceDefaults.js';
import { Badge } from '../../../components/ui/Badge.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { simulatePrice } from '../../../services/legalizationService.js';
import { formatDays } from '../../../utils/dates.js';
import { formatMoney } from '../../../utils/money.js';
import { isOptionOffered } from '../../../utils/options.js';
import { priceSummary, scopeText } from '../../../utils/pricing.js';
import { LEGALIZATION_KEY, useReferences } from './useLegalization.js';

function Result({ title, note, result: { quote, problem } }) {
  return (
    <section className="rounded-xl border border-line bg-white p-5">
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mt-1 mb-4 text-sm text-muted">{note}</p>
      {quote.total ? (
        <PriceBreakdown quote={quote} />
      ) : (
        <>
          <p className="font-display text-2xl font-extrabold">
            {quote.isOffered ? 'Request Custom Quote' : 'Not available'}
          </p>
          <p className="mt-2 text-muted">{problem}.</p>
        </>
      )}
    </section>
  );
}

const priceOf = ({ total, currency }) => (total ? formatMoney(total, currency) : 'Custom quote');

/** The price of every speed, side by side. */
function Speeds({ live, withDrafts }) {
  if (withDrafts.length === 0) return null;
  return (
    <section className="rounded-xl border border-line bg-white p-5">
      <h3 className="text-lg font-bold">Every processing option</h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-line text-sm text-muted">
              {['Option', 'Time', 'Now', 'With drafts'].map((label) => (
                <th key={label} scope="col" className="py-2 pr-4 font-medium whitespace-nowrap">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {withDrafts.map((speed, index) => (
              <tr key={speed.id} className="border-b border-line last:border-0">
                <th scope="row" className="py-2.5 pr-4 font-semibold">
                  {speed.name}
                </th>
                <td className="py-2.5 pr-4 whitespace-nowrap">
                  {formatDays(speed.daysMin, speed.daysMax)}
                </td>
                <td className="py-2.5 pr-4 whitespace-nowrap">{priceOf(live[index])}</td>
                <td className="py-2.5 pr-4 whitespace-nowrap">{priceOf(speed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Rules({ rules }) {
  return (
    <section className="rounded-xl border border-line bg-white p-5">
      <h3 className="text-lg font-bold">Rules for these choices</h3>
      <p className="mt-1 text-sm text-muted">
        Highest priority first. The first one that fits is used.
      </p>
      {rules.length === 0 && <p className="mt-4">No rule covers this service and place yet.</p>}
      <ol className="mt-2">
        {rules.map((rule) => (
          <li key={rule.id} className="border-b border-line py-3 last:border-0">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {rule.name ?? scopeText(rule.appliesTo)}
              {rule.isDraft && <Badge tone="waiting">Draft</Badge>}
              {rule.isUsed && <Badge tone="good">Used</Badge>}
            </p>
            <p className="mt-0.5 text-muted">
              {rule.name && `${scopeText(rule.appliesTo)}. `}
              {priceSummary(rule)}
            </p>
            {!rule.isUsed && <p className="mt-0.5 text-sm text-muted">Not used: {rule.reason}.</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Tries out pricing rules, also those that are not published yet. It never changes anything. */
export function PriceSimulator() {
  const serviceInputId = useId();
  const dayInputId = useId();
  const { data: lists, error: listsError, refetch } = useReferences();
  const [serviceId, setServiceId] = useState('');
  const [day, setDay] = useState('');
  const [choices, setChoices] = useState(startingChoices);
  const { data, error, isFetching } = useQuery({
    queryKey: [...LEGALIZATION_KEY, 'simulation', serviceId, day, choices],
    queryFn: ({ signal }) => simulatePrice({ serviceId, day, ...choices }, { signal }),
    placeholderData: keepPreviousData,
    enabled: Boolean(serviceId),
  });

  if (listsError) {
    return (
      <LoadError title="The simulator could not be loaded" error={listsError} onRetry={refetch} />
    );
  }
  const isShown = serviceId && data && !error;
  const offered = (options) =>
    options.filter(
      (option) => option.isActive && isOptionOffered(option, { ...choices, serviceId }),
    );
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <section className="rounded-xl border border-line bg-white p-5 sm:p-6">
        <h2 className="text-xl font-bold">Pricing simulator</h2>
        <p className="mt-2 mb-5 text-muted">
          Try a combination to see what customers pay now, and what they would pay if your draft
          rules were published.
        </p>
        <label htmlFor={serviceInputId} className="mb-1.5 block font-semibold">
          Service
        </label>
        <select
          id={serviceInputId}
          value={serviceId}
          onChange={(event) => setServiceId(event.target.value)}
          className={`${CONTROL} mb-4`}
        >
          <option value="">Choose…</option>
          {lists?.services.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <label htmlFor={dayInputId} className="mb-1.5 block font-semibold">
          Day
        </label>
        <input
          id={dayInputId}
          type="date"
          value={day}
          onChange={(event) => setDay(event.target.value)}
          aria-describedby={`${dayInputId}-hint`}
          className={CONTROL}
        />
        <p id={`${dayInputId}-hint`} className="mt-1.5 mb-4 text-sm text-muted">
          Leave empty for today.
        </p>
        {lists && (
          <PriceChoices
            lists={{
              ...lists,
              visaCategories: offered(lists.visaCategories),
              translationOptions: offered(lists.translationOptions),
            }}
            choices={choices}
            setChoices={setChoices}
            quote={serviceId ? data?.withDrafts.quote : undefined}
          />
        )}
      </section>

      <div aria-live="polite" aria-busy={isFetching} className="min-w-0 space-y-5">
        {!serviceId && (
          <p className="rounded-xl border border-line bg-white p-6 text-muted">
            Choose a service to see its prices.
          </p>
        )}
        {serviceId && !data && !error && <p className="text-muted">Checking…</p>}
        {serviceId && error && (
          <p className="rounded-xl bg-red-50 p-5 font-medium text-red-800">
            {error.details?.[0]?.message ?? error.message}
          </p>
        )}
        {isShown && (
          <>
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <Result
                title="Customers see now"
                note="Uses only published and active rules."
                result={data.live}
              />
              <Result
                title="With draft rules"
                note="As if the active drafts were published. A draft replaces a published rule for the same choices."
                result={data.withDrafts}
              />
            </div>
            <Speeds
              live={data.live.quote.processingOptions}
              withDrafts={data.withDrafts.quote.processingOptions}
            />
            <Rules rules={data.withDrafts.rules} />
          </>
        )}
      </div>
    </div>
  );
}
