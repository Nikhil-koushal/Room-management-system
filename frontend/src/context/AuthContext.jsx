import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearAuthHeader,
  getAuthHeader,
  registerUnauthorizedHandler,
  setAuthHeader
} from '../services/api';
import {
  fetchCurrentOwner,
  loginWithCredentials,
  registerOwner
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const logout = useCallback(() => {
    clearAuthHeader();
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearAuthHeader();
      setUser(null);
    });
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const existing = getAuthHeader();
      if (!existing) {
        if (active) setInitializing(false);
        return;
      }
      try {
        const profile = await fetchCurrentOwner();
        if (active) setUser(profile);
      } catch {
        clearAuthHeader();
        if (active) setUser(null);
      } finally {
        if (active) setInitializing(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = async (email, password) => {
    const { header, profile } = await loginWithCredentials(email, password);
    setAuthHeader(header);
    setUser(profile);
    return profile;
  };

  const register = async (payload) => {
    return registerOwner(payload);
  };

  const refreshProfile = async () => {
    const profile = await fetchCurrentOwner();
    setUser(profile);
    return profile;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        initializing,
        login,
        register,
        logout,
        refreshProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
