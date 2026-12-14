import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Sun,
  Moon,
  Monitor,
  Palette,
  Eye,
  Bell,
  MessageSquare,
  Cpu,
  User,
  Sparkles,
  Lock,
  LogOut,
  Trash2,
  KeyRound,
  ShieldAlert,
  AlertTriangle,
  Loader2,
  EyeOff,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useSettingsStore } from '../store/settingsStore.js';
import { useAuthStore } from '../store/authStore.js';
import { axiosInstance } from '../lib/axios.js';
import Toggle from '../components/ui/Toggle.jsx';
import SegmentedControl from '../components/ui/SegmentedControl.jsx';
import ColorSwatchPicker from '../components/ui/ColorSwatchPicker.jsx';
import { WALLPAPERS, getWallpaperContainerClass } from '../utils/wallpaper.js';
import WhatsAppTick from '../components/chat/WhatsAppTick.jsx';

/**
 * Live preview card reflecting current chat wallpaper, accent color, and font size
 */
function LivePreviewCard({ settings }) {
  const wallpaperClass = getWallpaperContainerClass(settings.chatWallpaper);

  // Dynamic font scale class for preview bubbles
  const fontClass =
    settings.fontSize === 'sm'
      ? 'text-xs'
      : settings.fontSize === 'lg'
      ? 'text-base'
      : 'text-sm';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted tracking-wider uppercase">
          Live Preview
        </span>
        <span className="text-[11px] text-pulse-400 font-medium">Real-time theme preview</span>
      </div>

      <div
        className={`relative overflow-hidden rounded-2xl p-4 sm:p-5 border border-border shadow-xl transition-all duration-300 min-h-[170px] flex flex-col justify-between ${wallpaperClass}`}
      >
        {/* Received sample bubble */}
        <div className="flex flex-col items-start max-w-[85%] sm:max-w-[75%]">
          <div className="px-3.5 py-2 rounded-2xl rounded-tl-xs bg-input backdrop-blur-md border border-border text-primary shadow-md">
            <span className="text-[10px] font-bold text-pulse-300 block mb-0.5">Alex Rivera</span>
            <p className={`${fontClass} leading-relaxed`}>
              Hey! Checking out the new Pulse theme? 🚀
            </p>
            <div className="flex items-center justify-end gap-1 text-[10px] text-muted mt-1 select-none">
              <span>10:42 AM</span>
            </div>
          </div>
        </div>

        {/* Sent sample bubble */}
        <div className="flex flex-col items-end max-w-[85%] sm:max-w-[75%] ml-auto mt-2">
          <div className="px-3.5 py-2 rounded-2xl rounded-tr-xs bg-gradient-to-r from-pulse-600 to-pulse-500 text-white shadow-md shadow-pulse-600/20">
            <p className={`${fontClass} leading-relaxed font-normal`}>
              Looks incredible! Accent colors and wallpaper update instantly. ✨
            </p>
            <div className="flex items-center justify-end gap-1.5 text-[10px] text-secondary mt-1 select-none">
              <span>10:43 AM</span>
              <WhatsAppTick status="read" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const { authUser, setAuthUser } = useAuthStore();
  const { settings, updateSetting, toggleTheme } = useSettingsStore();

  const [savedKey, setSavedKey] = useState(null);
  const [showSavedIndicator, setShowSavedIndicator] = useState(false);

  // ── Account Section States ────────────────────────────────────────────────
  // Change password
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPass, setShowPass] = useState({ current: false, new: false, confirm: false });
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Logout from all devices
  const [showLogoutAllConfirm, setShowLogoutAllConfirm] = useState(false);
  const [isLoggingOutAll, setIsLoggingOutAll] = useState(false);

  // Delete account modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Trigger brief optimistic "Saved" badge on setting change
  const handleSettingChange = async (key, value) => {
    try {
      await updateSetting(key, value);
      setSavedKey(key);
      setShowSavedIndicator(true);
      const timer = setTimeout(() => {
        setShowSavedIndicator(false);
      }, 1800);
      return () => clearTimeout(timer);
    } catch {
      // rollback handled in store
    }
  };

  // Change Password Handler
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');

    if (!passwordForm.currentPassword) {
      setPasswordError('Please enter your current password');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { data } = await axiosInstance.patch('/auth/password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
        confirmPassword: passwordForm.confirmPassword,
      });
      toast.success(data.message || 'Password updated successfully');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowPasswordForm(false);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update password';
      setPasswordError(msg);
      toast.error(msg);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Logout from All Devices Handler
  const handleLogoutAll = async () => {
    setIsLoggingOutAll(true);
    try {
      await axiosInstance.post('/auth/logout-all');
      toast.success('Logged out from all devices');
      setAuthUser(null);
      useSettingsStore.getState().resetSettings();
      navigate('/login');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to log out from all devices';
      toast.error(msg);
    } finally {
      setIsLoggingOutAll(false);
      setShowLogoutAllConfirm(false);
    }
  };

  // Delete Account Handler
  const handleDeleteAccount = async () => {
    setDeleteError('');
    if (deleteConfirmationText !== authUser?.username) {
      setDeleteError(`Please type your username "${authUser?.username}" to confirm`);
      return;
    }

    setIsDeletingAccount(true);
    try {
      await axiosInstance.delete('/users/me', {
        data: { confirmation: deleteConfirmationText },
      });
      toast.success('Account permanently deleted');
      setAuthUser(null);
      useSettingsStore.getState().resetSettings();
      navigate('/login');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete account';
      setDeleteError(msg);
      toast.error(msg);
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const themeOptions = [
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  const fontSizeOptions = [
    { value: 'sm', label: 'Small (14px)' },
    { value: 'md', label: 'Medium (16px)' },
    { value: 'lg', label: 'Large (18px)' },
  ];

  const lastSeenOptions = [
    { value: 'everyone', label: 'Everyone' },
    { value: 'contacts', label: 'Contacts' },
    { value: 'nobody', label: 'Nobody' },
  ];

  return (
    <div className="fixed inset-0 z-50 md:relative md:inset-auto min-h-screen w-full bg-app text-primary flex justify-center overflow-y-auto">
      {/* ── Main Container (full screen drawer on mobile, max-w-2xl centered on desktop) ── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="w-full max-w-2xl min-h-screen flex flex-col bg-app border-x border-border shadow-2xl relative"
      >
        {/* ── Top Header Bar ────────────────────────────────────────────── */}
        <header className="sticky top-0 z-30 p-4 border-b border-border bg-app/90 backdrop-blur-xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="p-2 -ml-2 text-secondary hover:text-primary hover:bg-hover rounded-xl transition"
              title="Back to chat"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold text-primary tracking-tight">Settings</h1>
          </div>

          {/* Optimistic "Saved" Indicator */}
          <div className="h-6 flex items-center">
            <AnimatePresence>
              {showSavedIndicator && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.85, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.85, y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-1 shadow-sm"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        {/* ── Scrollable Content Area ─────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-8 pb-16">
          {/* 1. Live Preview Card */}
          <LivePreviewCard settings={settings} />

          {/* ── SECTION: Appearance ────────────────────────────────────── */}
          <section className="space-y-4 pt-2">
            <div className="flex items-center gap-2 text-pulse-400 font-semibold text-sm">
              <Palette className="w-4 h-4" />
              <h2>Appearance</h2>
            </div>

            <div className="p-4 rounded-2xl glass border border-border space-y-5">
              {/* Theme Control */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-primary">Theme</span>
                  <span className="text-xs text-muted capitalize">{settings.theme}</span>
                </div>
                <SegmentedControl
                  options={themeOptions}
                  value={settings.theme}
                  onChange={(val) => handleSettingChange('theme', val)}
                />
              </div>

              {/* Accent Color Picker */}
              <div className="space-y-2 pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-primary">Accent Color</span>
                  <span className="text-xs text-muted capitalize">{settings.accentColor}</span>
                </div>
                <ColorSwatchPicker
                  value={settings.accentColor}
                  onChange={(val) => handleSettingChange('accentColor', val)}
                />
              </div>

              {/* Font Size Control */}
              <div className="space-y-2 pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-primary">Font Size</span>
                  <span className="text-xs text-muted uppercase">{settings.fontSize}</span>
                </div>
                <SegmentedControl
                  options={fontSizeOptions}
                  value={settings.fontSize}
                  onChange={(val) => handleSettingChange('fontSize', val)}
                />
              </div>

              {/* Compact Mode Toggle */}
              <div className="pt-2 border-t border-border">
                <Toggle
                  label="Compact Mode"
                  description="Reduces spacing and padding for higher message density"
                  checked={Boolean(settings.compactMode)}
                  onChange={(val) => handleSettingChange('compactMode', val)}
                />
              </div>

              {/* Chat Wallpaper Picker */}
              <div className="space-y-3 pt-3 border-t border-border">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium text-primary block">Chat Wallpaper</span>
                    <span className="text-xs text-muted">
                      Choose a pattern or gradient applied behind chat messages
                    </span>
                  </div>
                  <span className="text-xs text-pulse-300 font-medium">8 options</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  {WALLPAPERS.map((wp) => {
                    const isSelected = (settings.chatWallpaper || 'default') === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => handleSettingChange('chatWallpaper', wp.id)}
                        className={`group relative flex flex-col items-center p-2 rounded-xl border text-left transition-all ${
                          isSelected
                            ? 'border-pulse-400 bg-pulse-500/10 shadow-md ring-1 ring-pulse-400'
                            : 'border-border hover:border-white/25 hover:bg-input'
                        }`}
                      >
                        {/* Thumbnail Viewport */}
                        <div
                          className={`w-full h-14 rounded-lg border border-border mb-1.5 shadow-inner relative flex items-center justify-center ${wp.previewClass}`}
                        >
                          {isSelected && (
                            <div className="w-5 h-5 rounded-full bg-pulse-600 flex items-center justify-center shadow-md">
                              <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                            </div>
                          )}
                        </div>

                        <span className="text-[11px] font-semibold text-secondary truncate w-full text-center">
                          {wp.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* ── SECTION: Privacy ───────────────────────────────────────── */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-pulse-400 font-semibold text-sm">
              <Eye className="w-4 h-4" />
              <h2>Privacy</h2>
            </div>

            <div className="p-4 rounded-2xl glass border border-border space-y-5">
              {/* Last Seen Visibility */}
              <div className="space-y-2">
                <div>
                  <span className="text-sm font-medium text-primary block">Last Seen Visibility</span>
                  <span className="text-xs text-muted">
                    Control who can view when you were last active
                  </span>
                </div>
                <SegmentedControl
                  options={lastSeenOptions}
                  value={settings.lastSeenVisibility}
                  onChange={(val) => handleSettingChange('lastSeenVisibility', val)}
                />
              </div>

              {/* Online Status Visible */}
              <div className="pt-2 border-t border-border">
                <Toggle
                  label="Online Status"
                  description="When disabled, your real-time presence is masked from other users"
                  checked={Boolean(settings.onlineStatusVisible)}
                  onChange={(val) => handleSettingChange('onlineStatusVisible', val)}
                />
              </div>

              {/* Read Receipts */}
              <div className="pt-2 border-t border-border">
                <Toggle
                  label="Read Receipts"
                  description="Show WhatsApp-style double blue ticks when messages have been viewed"
                  checked={Boolean(settings.readReceipts)}
                  onChange={(val) => handleSettingChange('readReceipts', val)}
                />
              </div>
            </div>
          </section>

          {/* ── SECTION: Notifications ─────────────────────────────────── */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-pulse-400 font-semibold text-sm">
              <Bell className="w-4 h-4" />
              <h2>Notifications</h2>
            </div>

            <div className="p-4 rounded-2xl glass border border-border space-y-4">
              <Toggle
                label="Desktop Notifications"
                description="Receive system notifications when messages arrive while in another tab"
                checked={Boolean(settings.notificationsEnabled)}
                onChange={(val) => handleSettingChange('notificationsEnabled', val)}
              />

              <div className="pt-2 border-t border-border">
                <Toggle
                  label="Notification Sound"
                  description="Play a subtle two-tone chime when a message arrives"
                  checked={Boolean(settings.notificationSound)}
                  onChange={(val) => handleSettingChange('notificationSound', val)}
                />
              </div>
            </div>
          </section>

          {/* ── SECTION: Chat ──────────────────────────────────────────── */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-pulse-400 font-semibold text-sm">
              <MessageSquare className="w-4 h-4" />
              <h2>Chat</h2>
            </div>

            <div className="p-4 rounded-2xl glass border border-border space-y-4">
              <Toggle
                label="Enter to Send"
                description="When enabled, Enter sends instantly and Shift+Enter makes a new line. When disabled, Enter makes a new line and only the Send button sends."
                checked={Boolean(settings.enterToSend)}
                onChange={(val) => handleSettingChange('enterToSend', val)}
              />
            </div>
          </section>

          {/* ── SECTION: Performance and Accessibility ─────────────────── */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-pulse-400 font-semibold text-sm">
              <Cpu className="w-4 h-4" />
              <h2>Performance & Accessibility</h2>
            </div>

            <div className="p-4 rounded-2xl glass border border-border space-y-4">
              <Toggle
                label="3D Canvases & Visual Accents"
                description="Render spatial 3D canvas backgrounds and interactive perspective tilt cards"
                checked={Boolean(settings.enable3DEffects)}
                onChange={(val) => handleSettingChange('enable3DEffects', val)}
              />

              <div className="pt-2 border-t border-border">
                <Toggle
                  label="Reduce Motion"
                  description="Disable micro-animations, physics springs, and CSS transitions across the entire app"
                  checked={Boolean(settings.reducedMotion)}
                  onChange={(val) => handleSettingChange('reducedMotion', val)}
                />
              </div>
            </div>
          </section>

          {/* ── SECTION: Account ────────────────────────────────────────── */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-pulse-400 font-semibold text-sm">
              <User className="w-4 h-4" />
              <h2>Account</h2>
            </div>

            {/* Account Info Profile Header */}
            {authUser && (
              <div className="p-4 rounded-2xl glass border border-border flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-pulse-600 to-pulse-400 flex items-center justify-center text-white font-bold text-lg shadow-md shadow-pulse-600/30">
                  {authUser.name ? authUser.name[0].toUpperCase() : 'U'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-primary truncate text-sm sm:text-base">
                      {authUser.name}
                    </span>
                    <span className="text-xs text-pulse-400 font-mono">
                      @{authUser.username}
                    </span>
                  </div>
                  <p className="text-xs text-muted truncate mt-0.5">{authUser.email}</p>
                </div>
              </div>
            )}

            <div className="p-4 rounded-2xl glass border border-border space-y-4">
              {/* 1. Change Password Expandable Card */}
              <div className="rounded-xl bg-input border border-border overflow-hidden transition-colors">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordForm((prev) => !prev);
                    setPasswordError('');
                  }}
                  className="w-full p-3.5 flex items-center justify-between text-left hover:bg-input transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-pulse-500/10 text-pulse-400">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-primary block">Change Password</span>
                      <span className="text-[11px] text-muted">Update your security credentials</span>
                    </div>
                  </div>
                  {showPasswordForm ? (
                    <ChevronUp className="w-4 h-4 text-muted" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-muted" />
                  )}
                </button>

                <AnimatePresence>
                  {showPasswordForm && (
                    <motion.form
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      onSubmit={handlePasswordSubmit}
                      className="px-4 pb-4 pt-2 border-t border-border space-y-3"
                    >
                      {passwordError && (
                        <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>{passwordError}</span>
                        </div>
                      )}

                      {/* Current Password */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-secondary">Current Password</label>
                        <div className="relative">
                          <input
                            type={showPass.current ? 'text' : 'password'}
                            value={passwordForm.currentPassword}
                            onChange={(e) =>
                              setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                            }
                            placeholder="Current password"
                            required
                            className="input text-xs py-2 pr-9"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPass((p) => ({ ...p, current: !p.current }))}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-secondary"
                          >
                            {showPass.current ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {/* New Password */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-secondary">New Password (min 6 characters)</label>
                        <div className="relative">
                          <input
                            type={showPass.new ? 'text' : 'password'}
                            value={passwordForm.newPassword}
                            onChange={(e) =>
                              setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))
                            }
                            placeholder="New password"
                            required
                            className="input text-xs py-2 pr-9"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPass((p) => ({ ...p, new: !p.new }))}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-secondary"
                          >
                            {showPass.new ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {/* Confirm New Password */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-secondary">Confirm New Password</label>
                        <div className="relative">
                          <input
                            type={showPass.confirm ? 'text' : 'password'}
                            value={passwordForm.confirmPassword}
                            onChange={(e) =>
                              setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))
                            }
                            placeholder="Confirm new password"
                            required
                            className="input text-xs py-2 pr-9"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPass((p) => ({ ...p, confirm: !p.confirm }))}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-secondary"
                          >
                            {showPass.confirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowPasswordForm(false);
                            setPasswordError('');
                          }}
                          className="btn-ghost text-xs py-1.5 px-3"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isUpdatingPassword}
                          className="btn-primary text-xs py-1.5 px-4 flex items-center gap-1.5"
                        >
                          {isUpdatingPassword ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Saving…</span>
                            </>
                          ) : (
                            <span>Update Password</span>
                          )}
                        </button>
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>

              {/* 2. Logout from All Devices Card */}
              <div className="p-3.5 rounded-xl bg-input border border-border flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                      <LogOut className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-primary block">Session Management</span>
                      <span className="text-[11px] text-muted">Log out of all browsers and active devices</span>
                    </div>
                  </div>
                  {!showLogoutAllConfirm && (
                    <button
                      type="button"
                      onClick={() => setShowLogoutAllConfirm(true)}
                      className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 text-xs font-medium transition"
                    >
                      Logout Everywhere
                    </button>
                  )}
                </div>

                {showLogoutAllConfirm && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs space-y-2.5"
                  >
                    <p className="text-amber-200/90 text-[11px] leading-relaxed">
                      This will revoke authentication on all other active devices and sign you out of this session immediately.
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowLogoutAllConfirm(false)}
                        className="px-2.5 py-1 rounded-lg text-secondary hover:text-primary text-xs transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleLogoutAll}
                        disabled={isLoggingOutAll}
                        className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs flex items-center gap-1.5 transition"
                      >
                        {isLoggingOutAll ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Logging out…</span>
                          </>
                        ) : (
                          <span>Yes, Log Out All Devices</span>
                        )}
                      </button>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* 3. Delete Account Danger Card */}
              <div className="p-3.5 rounded-xl bg-rose-500/[0.04] border border-rose-500/20 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-rose-500/10 text-rose-400">
                    <Trash2 className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-rose-300 block">Delete Account</span>
                    <span className="text-[11px] text-rose-300/50">Permanently delete account, messages and data</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmationText('');
                    setDeleteError('');
                    setShowDeleteModal(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-xs font-medium transition"
                >
                  Delete Account
                </button>
              </div>
            </div>
          </section>
        </div>
      </motion.div>

      {/* ── Typed Confirmation Modal: Delete Account ──────────────────── */}
      <AnimatePresence>
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-md rounded-2xl glass bg-app/95 border border-rose-500/30 p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 text-rose-400 font-bold text-base">
                  <ShieldAlert className="w-5 h-5 text-rose-500" />
                  <h3>Delete Account Permanently</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="text-muted hover:text-primary p-1 rounded-lg transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-200/90 leading-relaxed">
                <p className="font-semibold text-rose-300 mb-1">Warning: This action cannot be undone.</p>
                All your 1-on-1 conversations, message history, media uploads, and settings will be permanently erased from Pulse servers.
              </div>

              <div className="space-y-2">
                <label className="text-xs text-secondary block leading-relaxed">
                  To confirm permanent deletion, please type your username{' '}
                  <span className="font-bold text-primary bg-input px-1.5 py-0.5 rounded font-mono select-all">
                    {authUser?.username}
                  </span>{' '}
                  below:
                </label>
                <input
                  type="text"
                  value={deleteConfirmationText}
                  onChange={(e) => {
                    setDeleteConfirmationText(e.target.value);
                    setDeleteError('');
                  }}
                  placeholder={authUser?.username || 'Type username'}
                  className="input text-sm border-rose-500/30 focus:border-rose-500"
                  autoFocus
                />
                {deleteError && (
                  <p className="text-rose-400 text-xs font-medium">{deleteError}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="btn-ghost text-xs py-2 px-3.5"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={
                    deleteConfirmationText !== authUser?.username || isDeletingAccount
                  }
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition shadow-lg shadow-rose-600/30 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {isDeletingAccount ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting…</span>
                    </>
                  ) : (
                    <span>Permanently Delete Account</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
