import { create } from 'zustand';
import { axiosInstance } from '../lib/axios.js';
import toast from 'react-hot-toast';
import { useChatStore } from './chatStore.js';
import { useSettingsStore } from './settingsStore.js';
import {
  isNativePlatform,
  loadNativeToken,
  setNativeToken,
  clearNativeToken,
} from '../utils/capacitor.js';

/**
 * Auth store – manages logged-in user state.
 *
 * On every page load / refresh, checkAuth() calls GET /api/auth/me.
 * The httpOnly cookie is sent automatically (withCredentials: true).
 */
export const useAuthStore = create((set) => ({
  authUser: null,
  isCheckingAuth: true,
  isLoggingIn: false,
  isRegistering: false,
  isLoggingOut: false,

  // ── Rehydrate session from cookie (or Capacitor Preferences on native) ───
  checkAuth: async () => {
    try {
      await loadNativeToken();
      const { data } = await axiosInstance.get('/auth/me');
      set({ authUser: data.user });
      useSettingsStore.getState().fetchSettings();
    } catch {
      set({ authUser: null });
      useSettingsStore.getState().resetSettings();
    } finally {
      set({ isCheckingAuth: false });
    }
  },

  // ── Register ─────────────────────────────────────────────────────────────
  register: async (formData) => {
    set({ isRegistering: true });
    try {
      const { data } = await axiosInstance.post('/auth/register', formData);
      if (isNativePlatform() && data.token) {
        await setNativeToken(data.token);
      }
      set({ authUser: data.user });
      useSettingsStore.getState().fetchSettings();
      toast.success(`Welcome to Pulse, ${data.user.name}!`);
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed';
      toast.error(msg);
      throw err;
    } finally {
      set({ isRegistering: false });
    }
  },

  // ── Login ────────────────────────────────────────────────────────────────
  login: async (formData) => {
    set({ isLoggingIn: true });
    try {
      const { data } = await axiosInstance.post('/auth/login', formData);
      if (isNativePlatform() && data.token) {
        await setNativeToken(data.token);
      }
      set({ authUser: data.user });
      useSettingsStore.getState().fetchSettings();
      toast.success(`Welcome back, ${data.user.name}!`);
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed';
      toast.error(msg);
      throw err;
    } finally {
      set({ isLoggingIn: false });
    }
  },

  // ── Logout ───────────────────────────────────────────────────────────────
  logout: async () => {
    set({ isLoggingOut: true });
    try {
      await axiosInstance.post('/auth/logout');
      await clearNativeToken();
      set({ authUser: null });
      useChatStore.getState().clearChat();
      useSettingsStore.getState().resetSettings();
      toast.success('Signed out');
    } catch (err) {
      toast.error('Logout failed');
    } finally {
      set({ isLoggingOut: false });
    }
  },

  // ── Utility ──────────────────────────────────────────────────────────────
  setAuthUser: (user) => set({ authUser: user }),
}));
