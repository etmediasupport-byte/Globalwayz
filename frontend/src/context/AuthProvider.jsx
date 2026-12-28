import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import * as authService from '../services/authService.js';
import { AuthContext } from './authContext.js';

const SESSION_KEY = ['session'];

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  // If the session cannot be loaded, the visitor is treated as signed out.
  const { data: user = null, isPending } = useQuery({
    queryKey: SESSION_KEY,
    queryFn: authService.getSession,
    retry: false,
  });

  const value = useMemo(
    () => ({
      user,
      isLoading: isPending,
      async login(credentials) {
        const signedInUser = await authService.login(credentials);
        await queryClient.cancelQueries({ queryKey: SESSION_KEY });
        queryClient.setQueryData(SESSION_KEY, signedInUser);
      },
      async logout() {
        await authService.logout();
        // Remove every cached response that belonged to the user.
        queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== SESSION_KEY[0] });
        queryClient.setQueryData(SESSION_KEY, null);
      },
    }),
    [user, isPending, queryClient],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
