import { useId, useState } from 'react';
import { CONTROL } from '../../../components/forms/controlStyles.js';
import { PriceCalculator } from '../../../components/legalization/PriceCalculator.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { getAdminQuote } from '../../../services/legalizationService.js';
import { useReferences } from './useLegalization.js';

/** The customer's price calculator, also for services that are not published yet. */
export function Calculator() {
  const serviceInputId = useId();
  const { data: lists, error, refetch } = useReferences();
  const [serviceId, setServiceId] = useState('');

  if (error) {
    return <LoadError title="The calculator could not be loaded" error={error} onRetry={refetch} />;
  }
  return (
    <section className="max-w-xl rounded-xl border border-line bg-white p-5 sm:p-6">
      <h2 className="text-xl font-bold">Cost calculator</h2>
      <p className="mt-2 mb-5 text-muted">
        Check what a customer would pay, using the active prices, speeds and translation options.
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
      {serviceId && (
        <PriceCalculator
          key={serviceId}
          queryKey={`admin-${serviceId}`}
          fetchQuote={(choices, options) => getAdminQuote(serviceId, choices, options)}
          lists={lists}
        />
      )}
    </section>
  );
}
