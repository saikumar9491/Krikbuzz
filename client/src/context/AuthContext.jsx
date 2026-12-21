import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getStoredToken, getStoredUser, setStoredAuth } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  useEffect(() => {
    let active = true;
    const storedToken = getStoredToken();
    if (!storedToken) {
      setLoading(false);
      return;
    }

    api
      .me()
      .then((res) => {
        if (!active) return;
        setUser(res.user);
        setStoredAuth(storedToken, res.user);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setToken(null);
        setStoredAuth(null, null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await api.login({ email, password });
    setToken(res.token);
    setUser(res.user);
    setStoredAuth(res.token, res.user);
    return res.user;
  }, []);

  const signup = useCallback(async (name, email, password) => {
    const res = await api.signup({ name, email, password });
    setToken(res.token);
    setUser(res.user);
    setStoredAuth(res.token, res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setStoredAuth(null, null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, isAdmin: user?.role === 'admin', login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
