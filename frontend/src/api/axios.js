import axios from 'axios';

// If VITE_API_URL is set in env (e.g. buyer's own backend URL), use it directly.
// Otherwise on live Vercel, fall back to same-origin '/api' (proxied by vercel.json),
// and in local dev fall back to http://localhost:5000/api.
export const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '') ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // httpOnly cookie bhejne ke liye
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
});

export default api;
