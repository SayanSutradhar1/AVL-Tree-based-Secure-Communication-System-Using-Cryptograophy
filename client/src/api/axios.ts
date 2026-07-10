import axios from 'axios';

const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
const authUrl = import.meta.env.VITE_AUTH_URL || backendUrl.replace(':5000', ':5050');

export const api = axios.create({
  baseURL: `${backendUrl}/api`,
  headers: { 'Content-Type': 'application/json' },
});

export const authApi = axios.create({
  baseURL: `${authUrl}/api`,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor to inject the JWT token automatically
api.interceptors.request.use((config) => {
  try {
    const userStr = localStorage.getItem('avl_user');
    if (userStr) {
      const user = JSON.parse(userStr);
      if (user && user.token) {
        config.headers.Authorization = `Bearer ${user.token}`;
      }
    }
  } catch (e) {
    // Ignore parsing errors
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export default api;
