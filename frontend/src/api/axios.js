import axios from 'axios';

const TOKEN_KEY = 'sa_auth_token';

// If VITE_API_URL is set in env (e.g. buyer's own backend URL), use it directly.
// Otherwise on live Vercel, fall back to same-origin '/api' (proxied by vercel.json),
// and in local dev fall back to http://localhost:5000/api.
export const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '') ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

export const getAuthToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
};

export const setAuthToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // ignore storage errors in restricted browsing modes
  }
};

export const clearAuthToken = () => {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
};

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // httpOnly cookie bhejne ke liye
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
});

// Send Bearer token alongside httpOnly cookie so strict browsers / cross-domain proxies never fail with 401
api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
