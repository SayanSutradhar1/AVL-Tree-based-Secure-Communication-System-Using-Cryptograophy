import axios from 'axios';

const groupUrl = import.meta.env.VITE_GROUP_URL || 'http://localhost:5000';
const authUrl = import.meta.env.VITE_AUTH_URL || 'http://localhost:5050';
const fileUrl = import.meta.env.VITE_FILE_TRANSFER_URL || 'http://localhost:5070';

const groupApi = axios.create({
  baseURL: `${groupUrl}/api`,
  headers: { 'Content-Type': 'application/json' },
});

const authApi = axios.create({
  baseURL: `${authUrl}/api`,
  headers: { 'Content-Type': 'application/json' },
});

const fileApi = axios.create({
  baseURL: `${fileUrl}/api`,
  headers: { 'Content-Type': 'application/json' },
});

// Helper to inject authorization token
const injectToken = (config: any) => {
  try {
    const userStr = sessionStorage.getItem('avl_user');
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
groupApi.interceptors.request.use(injectToken, (error) => Promise.reject(error));
authApi.interceptors.request.use(injectToken, (error) => Promise.reject(error));
fileApi.interceptors.request.use(injectToken, (error) => Promise.reject(error));

export default {
  groupApi,
  authApi,
  fileApi
};
