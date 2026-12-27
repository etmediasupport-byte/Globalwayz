import { QueryClient } from '@tanstack/react-query';

const MAX_RETRIES = 2;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Client errors (4xx) will not succeed on retry.
      retry: (failureCount, error) =>
        !(error.status >= 400 && error.status < 500) && failureCount < MAX_RETRIES,
    },
  },
});
