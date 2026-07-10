import axios from 'axios';

const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
const authUrl = import.meta.env.VITE_AUTH_URL || backendUrl.replace(':5000', ':5050');
const fileUrl = import.meta.env.VITE_FILE_URL || backendUrl.replace(':5000', ':5070');

export const api = axios.create({
  baseURL: `${backendUrl}/api`,
  headers: { 'Content-Type': 'application/json' },
});

export const authApi = axios.create({
  baseURL: `${authUrl}/api`,
  headers: { 'Content-Type': 'application/json' },
});

export const fileApi = axios.create({
  baseURL: `${fileUrl}/api`,
  headers: { 'Content-Type': 'application/json' },
});

// Helper to inject authorization token
const injectToken = (config: any) => {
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
};

// Request interceptor to inject the JWT token automatically
api.interceptors.request.use(injectToken, (error) => Promise.reject(error));
authApi.interceptors.request.use(injectToken, (error) => Promise.reject(error));
fileApi.interceptors.request.use(injectToken, (error) => Promise.reject(error));

export default api;
