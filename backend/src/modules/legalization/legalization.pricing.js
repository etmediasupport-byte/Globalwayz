import * as repository from './legalization.repository.js';

/** The price that names the most choices wins. On a tie, country counts more than state. */
export function pickPrice(prices) {
  const score = ({ countryId, stateId }) => (countryId ? 2 : 0) + (stateId ? 1 : 0);
  return prices.reduce(
    (best, price) => (best === null || score(price) > score(best) ? price : best),
    null,
  );
}

/** Choices that were not made yet never rule a service out. */
export function isOffered({ countryIds, stateIds, cityIds }, mappings, choices) {
  const allows = (ids, choice) => ids.length === 0 || !choice || ids.includes(choice);
  if (
    !allows(countryIds, choices.countryId) ||
    !allows(stateIds, choices.stateId) ||
    !allows(cityIds, choices.cityId)
  ) {
    return false;
  }
  // Mappings limit only the country they name.
  const limits = mappings.filter(({ countryId }) => countryId === choices.countryId);
  const fits = (mapping) =>
    ['stateId', 'visaCategoryId'].every(
      (key) => !mapping[key] || !choices[key] || mapping[key] === choices[key],
    );
  return limits.length === 0 || limits.some(fits);
}

/** A time set for the chosen country replaces the general one of the same name. Cheapest first. */
export function pickProcessingTimes(times) {
  const byName = new Map();
  for (const time of times) {
    if (!byName.has(time.name) || time.countryId) byName.set(time.name, time);
  }
  return [...byName.values()].sort(
    (a, b) => a.extraFee.comparedTo(b.extraFee) || a.daysMax - b.daysMax,
  );
}

/** total is null when the service is not offered or has no price for these choices. */
export async function calculateQuote(serviceId, choices) {
  const [availability, mappings, prices, times, translation] = await Promise.all([
    repository.findAvailability(serviceId),
    repository.findActiveMappings(serviceId),
    repository.findMatchingPrices(serviceId, choices),
    repository.findMatchingProcessingTimes(serviceId, choices.countryId),
    choices.translationOptionId
      ? repository.findActiveTranslationOption(choices.translationOptionId)
      : null,
  ]);

  const speeds = pickProcessingTimes(times);
  const speed = speeds.find(({ id }) => id === choices.processingTimeId) ?? speeds[0];
  const price = pickPrice(prices);
  const offered = isOffered(availability, mappings, choices);
  const base = {
    isOffered: offered,
    processingTimeId: speed?.id ?? null,
    processingTimes: speeds.map(({ id, name, daysMin, daysMax, extraFee }) => ({
      id,
      name,
      daysMin,
      daysMax,
      extraFee: extraFee.toFixed(2),
    })),
  };
  if (!offered || !price) return { ...base, total: null };

  const translationFee = translation?.pricePerPage.times(choices.translationPages) ?? 0;
  const speedFee = speed?.extraFee ?? 0;
  return {
    ...base,
    currency: 'INR',
    serviceFee: price.serviceFee.toFixed(2),
    governmentFee: price.governmentFee.toFixed(2),
    speedFee: speedFee.toFixed(2),
    translationFee: translationFee.toFixed(2),
    total: price.serviceFee
      .plus(price.governmentFee)
      .plus(speedFee)
      .plus(translationFee)
      .toFixed(2),
  };
}
