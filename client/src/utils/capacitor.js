import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Preferences } from '@capacitor/preferences';

const TOKEN_KEY = 'pulse_native_token';
let cachedToken = null;

export const isNativePlatform = () => Capacitor.isNativePlatform();

export const getCachedNativeToken = () => cachedToken;

export async function loadNativeToken() {
  if (!isNativePlatform()) return null;
  try {
    const { value } = await Preferences.get({ key: TOKEN_KEY });
    cachedToken = value || null;
    return cachedToken;
  } catch {
    return null;
  }
}

export async function setNativeToken(token) {
  cachedToken = token || null;
  if (!isNativePlatform()) return;
  try {
    if (token) {
      await Preferences.set({ key: TOKEN_KEY, value: token });
    } else {
      await Preferences.remove({ key: TOKEN_KEY });
    }
  } catch {
    // ignore storage error
  }
}

export async function clearNativeToken() {
  cachedToken = null;
  if (!isNativePlatform()) return;
  try {
    await Preferences.remove({ key: TOKEN_KEY });
  } catch {
    // ignore storage error
  }
}

export async function syncNativeStatusBar(isDark = true) {
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: isDark ? '#0f0f1a' : '#f8fafc' });
  } catch {
    // ignore on unsupported platforms
  }
}

export function initCapacitorNative() {
  if (!isNativePlatform()) return () => {};

  let backListener = null;
  CapApp.addListener('backButton', ({ canGoBack }) => {
    const path = window.location.pathname;
    const isRoot = path === '/' || path === '/chat' || path === '/login';
    if (canGoBack && !isRoot) {
      window.history.back();
    } else {
      CapApp.exitApp();
    }
  }).then((handle) => {
    backListener = handle;
  });

  return () => {
    backListener?.remove?.();
  };
}
