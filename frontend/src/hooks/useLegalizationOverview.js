import { useQuery } from '@tanstack/react-query';
import { getLegalizationOverview } from '../services/legalizationService.js';

export const useLegalizationOverview = () =>
  useQuery({
    queryKey: ['legalization', 'overview'],
    queryFn: getLegalizationOverview,
    staleTime: 5 * 60_000,
  });
