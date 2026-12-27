import { AuthContext } from './authContext.js';

// Authentication phase: load the current user from the API session.
// Until then everyone is signed out and dashboards redirect to login.
const SIGNED_OUT = Object.freeze({ user: null, isLoading: false });

export function AuthProvider({ children }) {
  return <AuthContext value={SIGNED_OUT}>{children}</AuthContext>;
}
