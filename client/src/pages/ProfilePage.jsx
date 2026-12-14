import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  MapPin,
  Globe,
  MessageSquare,
  Calendar,
  Edit3,
  AlertTriangle,
  Loader2,
  Share2,
  Copy,
  Check,
  Camera,
  Image as ImageIcon,
  Save,
  X,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { axiosInstance } from '../lib/axios.js';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';
import { useMotionSettings } from '../hooks/useMotionSettings.js';
import TiltCard from '../components/common/TiltCard.jsx';
import AvatarCropModal from '../components/profile/AvatarCropModal.jsx';
import LightboxViewer from '../components/chat/LightboxViewer.jsx';
import toast from 'react-hot-toast';

function GithubIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function LinkedinIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
    </svg>
  );
}

function TwitterIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function InstagramIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

const LIMITS = {
  name: 50,
  statusMessage: 100,
  bio: 500,
  location: 100,
  website: 200,
};

function formatMemberSince(isoDate) {
  if (!isoDate) return '';
  try {
    return new Date(isoDate).toLocaleDateString([], {
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function ProfileSkeleton() {
  return (
    <div className="min-h-screen bg-app animate-pulse">
      <div className="h-52 bg-input rounded-b-3xl" />
      <div className="relative -mt-14 flex justify-center">
        <div className="w-28 h-28 rounded-full bg-input border-4 border-app" />
      </div>
      <div className="mt-4 flex flex-col items-center gap-2 px-4">
        <div className="h-5 w-40 bg-input rounded-full" />
        <div className="h-3.5 w-24 bg-input rounded-full" />
        <div className="h-3 w-56 bg-input rounded-full mt-2" />
        <div className="h-3 w-48 bg-input rounded-full" />
      </div>
    </div>
  );
}

function AvatarRing({ children, isOnline, reducedMotion }) {
  return (
    <div className="relative inline-block">
      <div
        className={`absolute -inset-1 rounded-full overflow-hidden ${reducedMotion ? '' : 'animate-spin'}`}
        style={reducedMotion ? undefined : { animationDuration: '4s' }}
      >
        <div
          className="w-full h-full"
          style={{
            background:
              'conic-gradient(from 0deg, var(--accent-500,#8b5cf6), #6366f1, #ec4899, #f59e0b, var(--accent-500,#8b5cf6))',
          }}
        />
      </div>
      <div className="relative z-10">{children}</div>
      {isOnline && (
        <span className="absolute bottom-1 right-1 z-20 w-4 h-4 rounded-full bg-emerald-500 border-2 border-app">
          {!reducedMotion && (
            <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-75" />
          )}
        </span>
      )}
    </div>
  );
}

function buildFormFromProfile(user) {
  return {
    name: user?.name || '',
    statusMessage: user?.statusMessage || '',
    bio: user?.bio || '',
    location: user?.location || '',
    website: user?.website || '',
    avatar: user?.avatar || '',
    socialLinks: {
      github: user?.socialLinks?.github || '',
      linkedin: user?.socialLinks?.linkedin || '',
      twitter: user?.socialLinks?.twitter || '',
      instagram: user?.socialLinks?.instagram || '',
    },
  };
}

export default function ProfilePage() {
  const { username: paramUsername } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { authUser, setAuthUser } = useAuthStore();
  const { onlineUsers, fetchConversations, setActiveConversation } = useChatStore();
  const { reducedMotion } = useMotionSettings();

  const isOwnProfile = location.pathname === '/profile';
  const targetUsername = isOwnProfile ? authUser?.username : paramUsername;

  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isStartingChat, setIsStartingChat] = useState(false);

  // Tabs: 'overview' | 'media'
  const [activeTab, setActiveTab] = useState('overview');
  const [sharedMedia, setSharedMedia] = useState([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  // Share modal
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Edit mode state
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState(() => buildFormFromProfile(null));
  const [bannerFile, setBannerFile] = useState(null);
  const [bannerPreview, setBannerPreview] = useState('');
  const [avatarCropSrc, setAvatarCropSrc] = useState('');

  const bannerInputRef = useRef(null);
  const avatarInputRef = useRef(null);

  const fetchProfile = useCallback(async () => {
    if (!targetUsername) {
      setIsLoading(false);
      setNotFound(true);
      return;
    }
    setIsLoading(true);
    setNotFound(false);
    try {
      const { data } = await axiosInstance.get(`/users/by-username/${targetUsername}`);
      setProfile(data.user);
      setForm(buildFormFromProfile(data.user));
    } catch (err) {
      if (err.response?.status === 404) {
        setNotFound(true);
      } else {
        toast.error('Failed to load profile');
        setNotFound(true);
      }
    } finally {
      setIsLoading(false);
    }
  }, [targetUsername]);

  const fetchSharedMedia = useCallback(async () => {
    if (!targetUsername) return;
    setIsLoadingMedia(true);
    try {
      const { data } = await axiosInstance.get(`/users/by-username/${targetUsername}/media`);
      setSharedMedia(data.media || []);
    } catch {
      setSharedMedia([]);
    } finally {
      setIsLoadingMedia(false);
    }
  }, [targetUsername]);

  useEffect(() => {
    setIsEditing(false);
    setActiveTab('overview');
    fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    if (activeTab === 'media' && !notFound && targetUsername) {
      fetchSharedMedia();
    }
  }, [activeTab, notFound, targetUsername, fetchSharedMedia]);

  useEffect(() => {
    return () => {
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
    };
  }, [bannerPreview]);

  const hasUnsavedChanges = useMemo(() => {
    if (!isEditing || !profile) return false;
    if (bannerFile) return true;
    const base = buildFormFromProfile(profile);
    return JSON.stringify(form) !== JSON.stringify(base);
  }, [isEditing, profile, form, bannerFile]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const confirmLeaveIfDirty = () => {
    if (!hasUnsavedChanges) return true;
    return window.confirm('You have unsaved profile changes. Discard them?');
  };

  const handleBack = () => {
    if (!confirmLeaveIfDirty()) return;
    navigate(-1);
  };

  const handleCancelEdit = () => {
    if (!confirmLeaveIfDirty()) return;
    setForm(buildFormFromProfile(profile));
    setBannerFile(null);
    if (bannerPreview) {
      URL.revokeObjectURL(bannerPreview);
      setBannerPreview('');
    }
    setIsEditing(false);
  };

  const handleBannerSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Banner image must be under 5MB');
      return;
    }
    if (bannerPreview) URL.revokeObjectURL(bannerPreview);
    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
  };

  const handleAvatarFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarCropSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAvatarCropConfirm = async (blob) => {
    try {
      const formData = new FormData();
      formData.append('file', blob, `avatar_${Date.now()}.jpg`);
      const { data } = await axiosInstance.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data?.url) {
        setForm((prev) => ({ ...prev, avatar: data.url }));
        toast.success('Avatar cropped — click Save to apply');
      }
      setAvatarCropSrc('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload cropped avatar');
    }
  };

  const handleSaveProfile = async (e) => {
    e?.preventDefault();
    if (!form.name.trim() || form.name.trim().length < 2) {
      toast.error('Name must be at least 2 characters');
      return;
    }

    setIsSaving(true);
    try {
      let nextBannerUrl = profile?.banner || '';
      if (bannerFile) {
        const fd = new FormData();
        fd.append('banner', bannerFile);
        const { data: bannerRes } = await axiosInstance.post('/users/banner', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        nextBannerUrl = bannerRes.url;
      }

      const payload = {
        name: form.name.trim(),
        statusMessage: form.statusMessage.trim(),
        bio: form.bio.trim(),
        location: form.location.trim(),
        website: form.website.trim(),
        avatar: form.avatar,
        socialLinks: {
          github: form.socialLinks.github.trim(),
          linkedin: form.socialLinks.linkedin.trim(),
          twitter: form.socialLinks.twitter.trim(),
          instagram: form.socialLinks.instagram.trim(),
        },
      };

      const { data } = await axiosInstance.patch('/users/profile', payload);
      const updated = { ...data.user, banner: nextBannerUrl || data.user.banner };
      setProfile(updated);
      setForm(buildFormFromProfile(updated));
      if (isOwnProfile && authUser) {
        setAuthUser({ ...authUser, ...updated });
      }
      setBannerFile(null);
      if (bannerPreview) {
        URL.revokeObjectURL(bannerPreview);
        setBannerPreview('');
      }
      setIsEditing(false);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save profile');
    } finally {
      setIsSaving(false);
    }
  };

  const isOnline = profile?._id ? onlineUsers.includes(profile._id.toString()) : false;

  const handleMessageUser = async () => {
    if (!profile?._id) return;
    setIsStartingChat(true);
    try {
      const { data } = await axiosInstance.post('/conversations', { userId: profile._id });
      await fetchConversations();
      if (data.conversation) {
        setActiveConversation(data.conversation);
      }
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to open chat');
    } finally {
      setIsStartingChat(false);
    }
  };

  const profileShareUrl = `${window.location.origin}/u/${profile?.username || targetUsername || ''}`;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(profileShareUrl);
      setCopiedLink(true);
      toast.success('Profile link copied!');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error('Failed to copy link');
    }
  };

  if (isLoading) return <ProfileSkeleton />;

  if (notFound) {
    return (
      <div className="min-h-screen bg-app flex flex-col items-center justify-center gap-6 px-4 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <div className="w-20 h-20 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center">
            <AlertTriangle className="w-10 h-10 text-rose-400" />
          </div>
          <h1 className="text-2xl font-bold text-primary">User not found</h1>
          <p className="text-muted max-w-sm">
            {paramUsername
              ? `No user with username "@${paramUsername}" exists.`
              : 'This profile could not be loaded.'}
          </p>
          <button
            onClick={() => navigate(-1)}
            className="mt-2 flex items-center gap-2 px-5 py-2.5 bg-pulse-600 hover:bg-pulse-500 text-white rounded-xl font-medium transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Go Back
          </button>
        </motion.div>
      </div>
    );
  }

  const socialLinks = profile?.socialLinks || {};
  const displayedBanner = bannerPreview || profile?.banner;
  const displayedAvatar =
    (isEditing ? form.avatar : profile?.avatar) ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      profile?.name || 'User'
    )}&background=6366f1&color=fff&size=112`;

  return (
    <div className="min-h-screen bg-app pb-12 overflow-y-auto">
      {/* Top bar */}
      <div className="sticky top-0 z-30 bg-app/80 backdrop-blur-md border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={handleBack}
            className="p-2 text-secondary hover:text-primary hover:bg-hover rounded-xl transition"
            title="Go back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-sm font-semibold text-secondary">
            {isOwnProfile ? 'My Profile' : profile?.name || `@${paramUsername}`}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowShareModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-input hover:bg-input border border-border text-secondary text-xs font-medium transition"
          title="Share profile"
        >
          <Share2 className="w-3.5 h-3.5 text-pulse-400" />
          <span>Share</span>
        </button>
      </div>

      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-4">
        <TiltCard
          className="rounded-2xl overflow-hidden border border-border shadow-2xl bg-sidebar"
          maxTilt={isEditing ? 0 : 6}
          scale={isEditing ? 1 : 1.01}
          glare={!isEditing}
        >
          {/* ── Banner ─────────────────────────────────────────────────────── */}
          <div className="relative h-48 overflow-hidden">
            {displayedBanner ? (
              <img
                src={displayedBanner}
                alt="Profile banner"
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className="w-full h-full"
                style={{
                  background:
                    'linear-gradient(135deg, #1e1b4b 0%, #312e81 30%, #4c1d95 60%, #6d28d9 100%)',
                }}
              >
                <div className="absolute top-4 left-6 w-24 h-24 rounded-full bg-pulse-500/20 blur-2xl" />
                <div className="absolute bottom-2 right-8 w-32 h-32 rounded-full bg-purple-500/15 blur-3xl" />
                <div className="absolute top-8 right-20 w-16 h-16 rounded-full bg-pink-500/20 blur-2xl" />
              </div>
            )}

            {isOwnProfile && isEditing && (
              <>
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleBannerSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  className="absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-sm text-white text-xs font-medium transition border border-border hover:bg-black/80"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {bannerFile ? 'Change Banner' : 'Upload Banner'}
                </button>
              </>
            )}
          </div>

          {/* ── Avatar overlapping banner ───────────────────────────────────── */}
          <div className="relative -mt-16 flex items-end justify-between px-6">
            <div className="relative">
              <AvatarRing isOnline={isOnline} reducedMotion={reducedMotion}>
                <img
                  src={displayedAvatar}
                  alt={profile?.name}
                  className="w-28 h-28 rounded-full object-cover border-4 border-sidebar"
                />
              </AvatarRing>

              {isOwnProfile && isEditing && (
                <>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleAvatarFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="absolute bottom-1 right-1 z-30 p-2 rounded-full bg-pulse-600 hover:bg-pulse-500 text-white border-2 border-sidebar shadow-lg transition"
                    title="Change & crop avatar"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {/* Action buttons */}
            <div className="mb-2 flex items-center gap-2">
              {isOwnProfile ? (
                isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      disabled={isSaving}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-input hover:bg-input border border-border text-secondary text-xs font-medium transition"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveProfile}
                      disabled={isSaving}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pulse-600 hover:bg-pulse-500 disabled:opacity-60 text-white text-xs font-semibold transition shadow-lg"
                    >
                      {isSaving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      Save
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-input border border-border text-secondary hover:text-primary text-sm font-medium transition hover:bg-input"
                  >
                    <Edit3 className="w-4 h-4" />
                    Edit Profile
                  </button>
                )
              ) : (
                <button
                  onClick={handleMessageUser}
                  disabled={isStartingChat}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-pulse-600 hover:bg-pulse-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition shadow-lg shadow-pulse-900/40"
                >
                  {isStartingChat ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <MessageSquare className="w-4 h-4" />
                  )}
                  Message
                </button>
              )}
            </div>
          </div>

          {/* ── Tabs: Overview / Shared Media ───────────────────────────────── */}
          <div className="px-6 pt-4 border-b border-white/[0.07] flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition ${
                activeTab === 'overview'
                  ? 'border-pulse-500 text-primary'
                  : 'border-transparent text-muted hover:text-secondary'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('media')}
              className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition ${
                activeTab === 'media'
                  ? 'border-pulse-500 text-primary'
                  : 'border-transparent text-muted hover:text-secondary'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Shared Media
            </button>
          </div>

          {/* ── Tab Content ────────────────────────────────────────────────── */}
          {activeTab === 'overview' ? (
            isEditing ? (
              <form onSubmit={handleSaveProfile} className="px-6 py-5 space-y-4">
                {hasUnsavedChanges && (
                  <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                    You have unsaved changes.
                  </div>
                )}

                {/* Name */}
                <div>
                  <div className="flex justify-between text-xs text-muted mb-1">
                    <label>Display Name</label>
                    <span>
                      {form.name.length}/{LIMITS.name}
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={LIMITS.name}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-input border border-border text-sm text-primary focus:outline-none focus:border-pulse-500"
                    required
                  />
                </div>

                {/* Status message */}
                <div>
                  <div className="flex justify-between text-xs text-muted mb-1">
                    <label>Status Message</label>
                    <span>
                      {form.statusMessage.length}/{LIMITS.statusMessage}
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={LIMITS.statusMessage}
                    value={form.statusMessage}
                    onChange={(e) => setForm({ ...form, statusMessage: e.target.value })}
                    placeholder="What's on your mind?"
                    className="w-full px-3 py-2 rounded-xl bg-input border border-border text-sm text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500"
                  />
                </div>

                {/* Bio */}
                <div>
                  <div className="flex justify-between text-xs text-muted mb-1">
                    <label>Bio</label>
                    <span>
                      {form.bio.length}/{LIMITS.bio}
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={LIMITS.bio}
                    value={form.bio}
                    onChange={(e) => setForm({ ...form, bio: e.target.value })}
                    placeholder="Tell people about yourself…"
                    className="w-full px-3 py-2 rounded-xl bg-input border border-border text-sm text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500 resize-none"
                  />
                </div>

                {/* Location & Website */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-xs text-muted mb-1">
                      <label>Location</label>
                      <span>
                        {form.location.length}/{LIMITS.location}
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={LIMITS.location}
                      value={form.location}
                      onChange={(e) => setForm({ ...form, location: e.target.value })}
                      placeholder="City, Country"
                      className="w-full px-3 py-2 rounded-xl bg-input border border-border text-sm text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-muted mb-1">
                      <label>Website</label>
                      <span>
                        {form.website.length}/{LIMITS.website}
                      </span>
                    </div>
                    <input
                      type="url"
                      maxLength={LIMITS.website}
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                      placeholder="https://example.com"
                      className="w-full px-3 py-2 rounded-xl bg-input border border-border text-sm text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500"
                    />
                  </div>
                </div>

                {/* Social Links */}
                <div className="space-y-2.5 pt-1">
                  <p className="text-xs font-semibold text-secondary">Social Links</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="url"
                      value={form.socialLinks.github}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          socialLinks: { ...form.socialLinks, github: e.target.value },
                        })
                      }
                      placeholder="https://github.com/username"
                      className="w-full px-3 py-2 rounded-xl bg-input border border-border text-xs text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500"
                    />
                    <input
                      type="url"
                      value={form.socialLinks.linkedin}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          socialLinks: { ...form.socialLinks, linkedin: e.target.value },
                        })
                      }
                      placeholder="https://linkedin.com/in/username"
                      className="w-full px-3 py-2 rounded-xl bg-input border border-border text-xs text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500"
                    />
                    <input
                      type="url"
                      value={form.socialLinks.twitter}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          socialLinks: { ...form.socialLinks, twitter: e.target.value },
                        })
                      }
                      placeholder="https://x.com/username"
                      className="w-full px-3 py-2 rounded-xl bg-input border border-border text-xs text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500"
                    />
                    <input
                      type="url"
                      value={form.socialLinks.instagram}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          socialLinks: { ...form.socialLinks, instagram: e.target.value },
                        })
                      }
                      placeholder="https://instagram.com/username"
                      className="w-full px-3 py-2 rounded-xl bg-input border border-border text-xs text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500"
                    />
                  </div>
                </div>
              </form>
            ) : (
              <div className="px-6 pt-4 pb-6 space-y-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl font-bold text-primary">{profile?.name}</h2>
                    {isOnline && (
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Online
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted">@{profile?.username}</p>

                  {profile?.statusMessage && (
                    <p className="mt-1.5 text-sm text-pulse-300 italic">
                      "{profile.statusMessage}"
                    </p>
                  )}
                </div>

                {profile?.bio && (
                  <p className="text-sm text-secondary leading-relaxed whitespace-pre-line">
                    {profile.bio}
                  </p>
                )}

                <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                  {profile?.location && (
                    <div className="flex items-center gap-1.5 text-sm text-muted">
                      <MapPin className="w-3.5 h-3.5 text-pulse-400 flex-shrink-0" />
                      <span>{profile.location}</span>
                    </div>
                  )}
                  {profile?.website && (
                    <a
                      href={profile.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-sm text-pulse-400 hover:text-pulse-300 transition"
                    >
                      <Globe className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="truncate max-w-[200px]">
                        {profile.website.replace(/^https?:\/\//, '')}
                      </span>
                    </a>
                  )}
                </div>

                {(socialLinks.github ||
                  socialLinks.linkedin ||
                  socialLinks.twitter ||
                  socialLinks.instagram) && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {socialLinks.github && (
                      <a
                        href={socialLinks.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-xl bg-input border border-border text-secondary hover:text-primary hover:bg-input transition"
                        title="GitHub"
                      >
                        <GithubIcon className="w-4 h-4" />
                      </a>
                    )}
                    {socialLinks.linkedin && (
                      <a
                        href={socialLinks.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-xl bg-input border border-border text-secondary hover:text-[#0A66C2] hover:bg-input transition"
                        title="LinkedIn"
                      >
                        <LinkedinIcon className="w-4 h-4" />
                      </a>
                    )}
                    {socialLinks.twitter && (
                      <a
                        href={socialLinks.twitter}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-xl bg-input border border-border text-secondary hover:text-sky-400 hover:bg-input transition"
                        title="Twitter / X"
                      >
                        <TwitterIcon className="w-4 h-4" />
                      </a>
                    )}
                    {socialLinks.instagram && (
                      <a
                        href={socialLinks.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-xl bg-input border border-border text-secondary hover:text-pink-400 hover:bg-input transition"
                        title="Instagram"
                      >
                        <InstagramIcon className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                )}

                <div className="border-t border-white/[0.07]" />

                {profile?.createdAt && (
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Member since {formatMemberSince(profile.createdAt)}</span>
                  </div>
                )}
              </div>
            )
          ) : (
            /* ── Shared Media Gallery Tab ─────────────────────────────────── */
            <div className="p-6">
              {isLoadingMedia ? (
                <div className="grid grid-cols-3 gap-2 animate-pulse">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="aspect-square rounded-xl bg-input" />
                  ))}
                </div>
              ) : sharedMedia.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <ImageIcon className="w-8 h-8 text-muted mx-auto" />
                  <p className="text-sm text-muted">No shared images yet</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {sharedMedia.map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => setLightboxImage(item.mediaUrl)}
                      className="group relative aspect-square rounded-xl overflow-hidden border border-border bg-black/30"
                    >
                      <img
                        src={item.mediaUrl}
                        alt={item.fileName || 'Shared media'}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </TiltCard>
      </div>

      {/* ── Share Modal (Copy Link + QR Code) ──────────────────────────────── */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="glass rounded-2xl max-w-sm w-full p-5 border border-border shadow-2xl space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-primary">Share Profile</h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1 rounded-lg text-muted hover:text-primary hover:bg-hover transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="inline-flex p-4 rounded-2xl bg-white mx-auto">
              <QRCodeSVG value={profileShareUrl} size={168} level="M" />
            </div>

            <p className="text-xs text-muted">
              Scan to open @{profile?.username}
            </p>

            <div className="flex items-center gap-2 bg-input border border-border rounded-xl p-1.5">
              <input
                type="text"
                readOnly
                value={profileShareUrl}
                className="flex-1 bg-transparent text-xs text-secondary px-2 focus:outline-none truncate"
              />
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-pulse-600 hover:bg-pulse-500 text-white text-xs font-semibold transition"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Avatar Crop Modal ──────────────────────────────────────────────── */}
      <AvatarCropModal
        imageSrc={avatarCropSrc}
        onClose={() => setAvatarCropSrc('')}
        onConfirm={handleAvatarCropConfirm}
      />

      {/* ── Media Lightbox ─────────────────────────────────────────────────── */}
      <LightboxViewer
        isOpen={Boolean(lightboxImage)}
        onClose={() => setLightboxImage(null)}
        imageUrl={lightboxImage}
        title="Shared Media"
      />
    </div>
  );
}
