import { useQuery } from '@tanstack/react-query';
import {
  getAdminEstimate,
  getLegalizationEstimate,
  getLegalizationService,
} from '../../services/legalizationService.js';
import { answersTo, askedFields, offeredOptions, offeredPlaces, placesOf } from './quoteForm.js';

/** What a service offers. service: the one of the page, which is loaded already. */
function useService(slug, service) {
  const isOwn = service?.slug === slug;
  const query = useQuery({
    queryKey: ['legalization', 'service', slug, {}],
    queryFn: ({ signal }) => getLegalizationService(slug, {}, { signal }),
    enabled: Boolean(slug) && !isOwn,
  });
  return isOwn ? { data: service } : query;
}

/** Customers cannot ask the price of a service that is not published yet, but its preview can. */
export const estimateFor = (isPreview, service, choices, options) =>
  isPreview
    ? getAdminEstimate(service.id, choices, options)
    : getLegalizationEstimate(service.slug, choices, options);

/**
 * What can be ordered of a service, and what is chosen of it.
 *
 * slug: the service. chosen: as in startingChoices. entered: answers by question.
 * pageService: a service that is loaded already.
 */
export function useOrder({ slug, chosen, entered, pageService, isPreview = false }) {
  const { data: service, error: serviceError, refetch: reloadService } = useService(slug, pageService);
  const placed = service ? offeredPlaces(chosen, service) : chosen;
  const places = placesOf(placed);
  const estimate = useQuery({
    queryKey: ['legalization', 'estimate', slug, isPreview, places],
    queryFn: ({ signal }) => estimateFor(isPreview, service, places, { signal }),
    enabled: Boolean(service),
    // Keeps the fields in place while another state is looked up, but not for another service.
    placeholderData: (previous, query) => (query?.queryKey[2] === slug ? previous : undefined),
  });
  const offer = (service && estimate.data) || null;
  const quote = offer?.quote;
  const choices = offer ? offeredOptions(placed, offer) : placed;
  const fields = askedFields(offer?.fields ?? [], entered);
  const speeds = quote?.processingOptions ?? [];
  return {
    service,
    serviceError,
    reloadService,
    estimate,
    quote,
    lists: service && {
      ...service,
      visaCategories: offer?.visaCategories,
      translationOptions: offer?.translationOptions,
    },
    choices,
    // The speed on the screen, also when the customer did not choose one.
    priced: {
      ...choices,
      processingOptionId: speeds.some(({ id }) => id === choices.processingOptionId)
        ? choices.processingOptionId
        : (quote?.processingOptionId ?? ''),
    },
    fields,
    answers: answersTo(fields, entered),
    isUnavailable: quote?.isOffered === false,
  };
}
