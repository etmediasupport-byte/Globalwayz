import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getReferences } from '../../../services/legalizationService.js';

/** Every legalization query starts with this, including those of the public pages. */
export const LEGALIZATION_KEY = ['legalization'];

/** States of different countries, and cities of different states, can share a name. */
function withFullNames(references) {
  const countries = new Map(references.countries.map(({ id, name }) => [id, name]));
  const states = new Map(references.states.map(({ id, name }) => [id, name]));
  return {
    ...references,
    states: references.states.map((state) => ({
      ...state,
      fullName: `${state.name}, ${countries.get(state.countryId)}`,
    })),
    cities: references.cities.map((city) => ({
      ...city,
      fullName: `${city.name}, ${states.get(city.stateId)}`,
    })),
  };
}

/** The lists offered by dropdowns, as { services, categories, countries, ... }. */
export const useReferences = () =>
  useQuery({
    queryKey: [...LEGALIZATION_KEY, 'references'],
    queryFn: getReferences,
    select: withFullNames,
  });

export function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: LEGALIZATION_KEY });
}

/**
 * Runs change(variables), reports the result and refreshes everything on screen. message: a text, or
 * a function that makes it from the result.
 */
export function useChange(change, { onSettled } = {}) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: change,
    onSuccess: async (result, { message }) => {
      if (message) toast.success(typeof message === 'function' ? message(result) : message);
      await refresh();
    },
    onError: (error) => toast.error(error.message),
    onSettled,
  });
}
