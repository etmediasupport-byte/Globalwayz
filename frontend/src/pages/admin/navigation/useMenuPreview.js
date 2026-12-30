import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { previewMenu } from '../../../services/navigationService.js';
import { LEGALIZATION_KEY } from '../legalization/useLegalization.js';

/** Resolves the unsaved menu shortly after the last change. */
export function useMenuPreview(items) {
  const [settled, setSettled] = useState(items);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(items), 500);
    return () => clearTimeout(timer);
  }, [items]);
  return useQuery({
    queryKey: [...LEGALIZATION_KEY, 'menu-preview', settled],
    queryFn: ({ signal }) => previewMenu(settled, { signal }),
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: false,
  });
}
