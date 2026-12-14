import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Eye, EyeOff, Mail, Lock, User, AtSign, Loader2, MessageCircle } from 'lucide-react';
import { useAuthStore } from '../store/authStore.js';
import { useMotionSettings } from '../hooks/useMotionSettings.js';
import confetti from 'canvas-confetti';
import TiltCard from '../components/common/TiltCard.jsx';
import HeroScene from '../components/common/HeroScene.jsx';

export default function RegisterPage() {
  const { register, isRegistering } = useAuthStore();
  const { reducedMotion } = useMotionSettings();

  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await register(form);
      if (!reducedMotion) {
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.6 },
        });
      }
    } catch {
      // toast handled in store
    }
  };

  return (
    <div className="auth-page">
      {/* ── Left column: form ────────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <TiltCard maxTilt={6} scale={1.01} glare className="w-full max-w-md">
          <div className="glass rounded-2xl p-8 w-full space-y-7 animate-fade-in">
          {/* Logo */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-pulse-600/20 rounded-2xl mb-2">
              <MessageCircle className="w-7 h-7 text-pulse-400" />
            </div>
            <h1 className="text-2xl font-bold text-primary">Create account</h1>
            <p className="text-muted text-sm">Start chatting on Pulse in seconds</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name */}
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
              <input
                className="input pl-11"
                type="text"
                name="name"
                placeholder="Full name"
                value={form.name}
                onChange={handleChange}
                autoComplete="name"
                required
              />
            </div>

            {/* Username */}
            <div className="relative">
              <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
              <input
                className="input pl-11"
                type="text"
                name="username"
                placeholder="Username"
                value={form.username}
                onChange={handleChange}
                autoComplete="username"
                minLength={3}
                maxLength={30}
                required
              />
            </div>

            {/* Email */}
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
              <input
                className="input pl-11"
                type="email"
                name="email"
                placeholder="Email address"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
            </div>

            {/* Password */}
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
              <input
                className="input pl-11 pr-11"
                type={showPassword ? 'text' : 'password'}
                name="password"
                placeholder="Password (min 6 characters)"
                value={form.password}
                onChange={handleChange}
                autoComplete="new-password"
                minLength={6}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-secondary transition-colors"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {/* Submit */}
            <button className="btn-primary w-full flex items-center justify-center gap-2" disabled={isRegistering}>
              {isRegistering ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creating account…
                </>
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <p className="text-center text-muted text-sm">
            Already on Pulse?{' '}
            <Link to="/login" className="text-pulse-400 hover:text-pulse-300 font-medium transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </TiltCard>
    </div>

    {/* ── Right column: hero slot (3D scene) ──── */}
    <div className="hidden lg:flex flex-1 items-center justify-center relative overflow-hidden">
      <div className="auth-hero-slot relative w-full h-full">
        <HeroScene />
      </div>
    </div>
    </div>
  );
}
