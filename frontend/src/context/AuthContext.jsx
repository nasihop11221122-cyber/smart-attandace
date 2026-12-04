import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api, { clearAuthToken, setAuthToken } from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => {
        clearAuthToken();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  // If any request fails with 401 on an active session, clear stale auth state cleanly
  useEffect(() => {
    const id = api.interceptors.response.use(
      (res) => res,
      (err) => {
        const status = err.response?.status;
        const url = String(err.config?.url || '');
        if (status === 401 && !url.includes('/auth/login') && !url.includes('/auth/me')) {
          clearAuthToken();
          setUser(null);
        }
        return Promise.reject(err);
      }
    );
    return () => api.interceptors.response.eject(id);
  }, []);

  const register = useCallback(async (data) => {
    const res = await api.post('/auth/register', data);
    if (res.data?.token) setAuthToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const login = useCallback(async (data) => {
    const res = await api.post('/auth/login', data);
    if (res.data?.token) setAuthToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearAuthToken();
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (data) => {
    const res = await api.patch('/auth/profile', data);
    setUser(res.data.user);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, register, login, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
