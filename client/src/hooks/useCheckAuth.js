import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore.js';

/**
 * Custom hook that checks auth status once on app mount.
 * Keeps App.jsx clean.
 */
export const useCheckAuth = () => {
  const { checkAuth, isCheckingAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return isCheckingAuth;
};
