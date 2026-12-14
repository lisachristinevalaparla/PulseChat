import axios from 'axios';
import { isNativePlatform, getCachedNativeToken } from '../utils/capacitor.js';

/**
 * Pre-configured Axios instance.
 * - baseURL comes from the VITE_API_URL env variable (falls back to /api for Vite proxy)
 * - withCredentials: true sends the httpOnly cookie on every request (web)
 * - On Capacitor native platforms, attaches x-native-app header & Bearer token
 */
export const axiosInstance = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ''}/api`,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosInstance.interceptors.request.use((config) => {
  if (isNativePlatform()) {
    config.headers['x-native-app'] = 'true';
    const token = getCachedNativeToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});
