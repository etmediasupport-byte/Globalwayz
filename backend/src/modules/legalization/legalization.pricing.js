import { byCloseness, completeOrigin, isOffered, pickClosest } from './legalization.places.js';
import * as repository from './legalization.repository.js';

/** The most specific price wins. A destination counts more than an issuing place. */
export const pickPrice = (prices) => pickClosest(prices)[0] ?? null;

/** For each name, the time set for the most specific place wins. Cheapest first. */
export function pickProcessingTimes(times) {
  const byName = new Map();
  for (const time of byCloseness(times)) {
    if (!byName.has(time.name)) byName.set(time.name, time);
  }
  return [...byName.values()].sort(
    (a, b) => a.extraFee.comparedTo(b.extraFee) || a.daysMax - b.daysMax,
  );
}

/** total is null when the service is not offered or has no price for these choices. */
export async function calculateQuote(serviceId, input) {
  const choices = await completeOrigin(input);
  const [service, prices, times, translation] = await Promise.all([
    repository.findOffer(serviceId, choices),
    repository.findMatchingPrices(serviceId, choices),
    repository.findMatchingProcessingTimes(serviceId, choices),
    choices.translationOptionId
      ? repository.findActiveTranslationOption(choices.translationOptionId)
      : null,
  ]);

  const speeds = pickProcessingTimes(times);
  const speed = speeds.find(({ id }) => id === choices.processingTimeId) ?? speeds[0];
  const price = pickPrice(prices);
  const offered = Boolean(service) && isOffered(service, choices);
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
