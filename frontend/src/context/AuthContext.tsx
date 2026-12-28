import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  AuthAPI,
  getStoredAuthUser,
  type LoginPayload,
  type RegisterPayload,
  type StoredAuthUser,
} from '../services/api';

type AuthContextValue = {
  user: StoredAuthUser | null;
  signIn: (payload: LoginPayload) => Promise<void>;
  // Returns false only when registration succeeded but automatic login did not.
  signUp: (payload: RegisterPayload) => Promise<boolean>;
  logout: () => void;
  refreshUser: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StoredAuthUser | null>(() => getStoredAuthUser());

  const refreshUser = useCallback(() => setUser(getStoredAuthUser()), []);

  const signIn = useCallback(async (payload: LoginPayload) => {
    await AuthAPI.login(payload);
    setUser(getStoredAuthUser());
  }, []);

  const signUp = useCallback(async (payload: RegisterPayload) => {
    // The backend intentionally returns a profile, not a JWT, from registration.
    // Register first, then try to establish a session for a smoother first visit.
    await AuthAPI.register(payload);

    try {
      await AuthAPI.login({ email: payload.email, password: payload.password });
      setUser(getStoredAuthUser());
      return true;
    } catch (error) {
      // Do not tell the user that registration failed: their account now exists.
      console.warn('Account created, but automatic sign-in could not be completed.', error);
      return false;
    }
  }, []);

  const logout = useCallback(() => {
    AuthAPI.logout();
    setUser(null);
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'accessToken' || event.key === 'authUser' || event.key === null) {
        refreshUser();
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [refreshUser]);

  const value = useMemo(
    () => ({ user, signIn, signUp, logout, refreshUser }),
    [user, signIn, signUp, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
