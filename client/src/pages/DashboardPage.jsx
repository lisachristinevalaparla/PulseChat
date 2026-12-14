import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Send,
  Inbox,
  MessageSquare,
  Users,
  Image as ImageIcon,
  Clock,
  Flame,
  UserPlus,
  Sparkles,
  Calendar,
  Award,
  Radio,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  CartesianGrid,
} from 'recharts';
import { axiosInstance } from '../lib/axios.js';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';
import { useMotionSettings } from '../hooks/useMotionSettings.js';
import TiltCard from '../components/common/TiltCard.jsx';
import NewChatModal from '../components/chat/NewChatModal.jsx';
import NewGroupModal from '../components/chat/NewGroupModal.jsx';
import toast from 'react-hot-toast';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function useCountUp(target, duration = 700, disabled = false) {
  const [value, setValue] = useState(disabled ? target : 0);

  useEffect(() => {
    if (disabled) {
      setValue(target);
      return;
    }
    let startTime = null;
    let rafId = null;
    const isFloat = !Number.isInteger(target);

    const step = (ts) => {
      if (!startTime) startTime = ts;
      const progress = Math.min((ts - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = target * eased;
      setValue(isFloat ? Number(current.toFixed(1)) : Math.round(current));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [target, duration, disabled]);

  return value;
}

function StatCard({ icon: Icon, label, value, suffix = '', accentClass = 'text-pulse-400', delay = 0 }) {
  const { reducedMotion } = useMotionSettings();
  const displayValue = useCountUp(Number(value) || 0, 650, reducedMotion);

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: reducedMotion ? 0 : delay, duration: 0.3 }}
      className="h-full"
    >
      <TiltCard
        maxTilt={6}
        scale={1.02}
        className="h-full rounded-2xl glass border border-border p-4 flex flex-col justify-between gap-3 hover:border-pulse-500/30 hover:-translate-y-0.5 transition-all duration-200"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted">{label}</span>
          <div className={`p-2 rounded-xl bg-input ${accentClass}`}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-bold text-primary tracking-tight">
          {displayValue}
          {suffix && <span className="text-sm font-medium text-muted ml-1">{suffix}</span>}
        </div>
      </TiltCard>
    </motion.div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {Array.from({ length: 7 }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 rounded-2xl bg-input border border-border p-4 flex flex-col justify-between"
          >
            <div className="h-3 w-20 bg-input rounded-full" />
            <div className="h-7 w-14 bg-input rounded-lg" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-64 rounded-2xl bg-input border border-border" />
        <div className="h-64 rounded-2xl bg-input border border-border" />
      </div>
    </div>
  );
}

const RANGES = [7, 14, 30];

export default function DashboardPage() {
  const navigate = useNavigate();
  const { authUser } = useAuthStore();
  const { onlineUsers, conversations, fetchConversations } = useChatStore();
  const { reducedMotion } = useMotionSettings();

  const [days, setDays] = useState(7);
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);

  const fetchStats = useCallback(async (selectedDays) => {
    setIsLoading(true);
    try {
      const { data } = await axiosInstance.get(`/dashboard/stats?days=${selectedDays}`);
      setStats(data.stats);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load dashboard stats');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats(days);
  }, [days, fetchStats]);

  useEffect(() => {
    if (conversations.length === 0) {
      fetchConversations();
    }
  }, [conversations.length, fetchConversations]);

  // Live online friends derived from socket store onlineUsers + conversations
  const onlineFriends = useMemo(() => {
    const onlineSet = new Set(onlineUsers.map((id) => id.toString()));
    const map = new Map();
    for (const conv of conversations) {
      for (const p of conv.participants || []) {
        const id = (p._id || p)?.toString();
        if (!id || id === authUser?._id?.toString()) continue;
        if (onlineSet.has(id) && p.username && !map.has(id)) {
          map.set(id, p);
        }
      }
    }
    return Array.from(map.values());
  }, [onlineUsers, conversations, authUser?._id]);

  // Peak hour calculation for bar chart highlighting
  const peakHour = useMemo(() => {
    const list = stats?.messagesByHour || [];
    let bestHour = -1;
    let bestCount = 0;
    for (const item of list) {
      if (item.count > bestCount) {
        bestCount = item.count;
        bestHour = item.hour;
      }
    }
    return bestHour;
  }, [stats?.messagesByHour]);

  // Donut chart data (Sent vs Received)
  const donutData = useMemo(() => {
    if (!stats) return [];
    return [
      { name: 'Sent', value: stats.totalSent || 0 },
      { name: 'Received', value: stats.totalReceived || 0 },
    ];
  }, [stats]);

  // Top contacts max count for progress bars
  const maxContactCount = useMemo(() => {
    if (!stats?.topContacts?.length) return 1;
    return Math.max(...stats.topContacts.map((c) => c.count || 0), 1);
  }, [stats?.topContacts]);

  // 12-week heatmap grouped into 12 columns of 7 days
  const heatmapWeeks = useMemo(() => {
    const daysList = stats?.heatmapDays || [];
    const maxCount = Math.max(...daysList.map((d) => d.count), 1);
    const weeks = [];
    for (let w = 0; w < 12; w++) {
      const slice = daysList.slice(w * 7, w * 7 + 7).map((d) => {
        const ratio = d.count === 0 ? 0 : d.count / maxCount;
        const alpha =
          ratio === 0 ? 0.05 : ratio < 0.25 ? 0.25 : ratio < 0.5 ? 0.5 : ratio < 0.75 ? 0.75 : 1;
        return { ...d, alpha };
      });
      if (slice.length > 0) weeks.push(slice);
    }
    return weeks;
  }, [stats?.heatmapDays]);

  const formattedToday = new Date().toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const isEmpty =
    stats &&
    stats.totalSent === 0 &&
    stats.totalReceived === 0 &&
    stats.activeChats === 0;

  return (
    <div className="min-h-screen bg-app pb-12 overflow-y-auto">
      {/* Top Bar */}
      <div className="sticky top-0 z-30 bg-app/80 backdrop-blur-md border-b border-border px-4 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/chat')}
            className="p-2 text-secondary hover:text-primary hover:bg-hover rounded-xl transition"
            title="Back to chats"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="text-sm font-semibold text-secondary">Dashboard</span>
        </div>

        {/* Range Selector */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-input border border-border">
          {RANGES.map((r) => (
            <button
              key={r}
              onClick={() => setDays(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                days === r
                  ? 'bg-pulse-600 text-white shadow'
                  : 'text-muted hover:text-primary'
              }`}
            >
              {r}d
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Greeting Header & Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-primary">
              {getGreeting()}, {authUser?.name?.split(' ')[0] || 'there'}
            </h1>
            <p className="text-xs sm:text-sm text-muted flex items-center gap-1.5 mt-1">
              <Calendar className="w-3.5 h-3.5 text-pulse-400" />
              <span>{formattedToday}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowNewChat(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-pulse-600 hover:bg-pulse-500 text-white text-xs sm:text-sm font-semibold transition shadow-lg shadow-pulse-900/30"
            >
              <UserPlus className="w-4 h-4" />
              New chat
            </button>
            <button
              onClick={() => setShowNewGroup(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-input hover:bg-input border border-border text-secondary hover:text-primary text-xs sm:text-sm font-medium transition"
            >
              <Users className="w-4 h-4 text-pulse-400" />
              New group
            </button>
          </div>
        </div>

        {/* Live Online Friends Strip */}
        <div className="rounded-2xl glass border border-border px-4 py-3 flex items-center gap-4 overflow-x-auto">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 flex-shrink-0">
            <Radio className={`w-4 h-4 ${reducedMotion ? '' : 'animate-pulse'}`} />
            <span>Online Now ({onlineFriends.length})</span>
          </div>
          {onlineFriends.length === 0 ? (
            <span className="text-xs text-muted">No contacts currently online</span>
          ) : (
            <div className="flex items-center gap-3">
              {onlineFriends.map((friend) => (
                <button
                  key={friend._id}
                  onClick={() => navigate(`/u/${friend.username}`)}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-input hover:bg-input border border-border transition flex-shrink-0"
                >
                  <div className="relative">
                    <img
                      src={
                        friend.avatar ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          friend.name || 'User'
                        )}&background=6366f1&color=fff`
                      }
                      alt={friend.name}
                      className="w-7 h-7 rounded-full object-cover"
                    />
                    <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 border border-app" />
                  </div>
                  <span className="text-xs font-medium text-secondary">{friend.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Body */}
        {isLoading ? (
          <DashboardSkeleton />
        ) : isEmpty ? (
          <div className="rounded-2xl glass border border-border p-10 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-pulse-500/10 border border-pulse-500/20 flex items-center justify-center">
              <Sparkles className="w-7 h-7 text-pulse-400" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-primary">No activity yet</h2>
              <p className="text-sm text-muted max-w-md mx-auto">
                Start your first conversation or create a group to see your messaging analytics, streaks, and top contacts here.
              </p>
            </div>
            <button
              onClick={() => setShowNewChat(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-pulse-600 hover:bg-pulse-500 text-white text-sm font-semibold transition"
            >
              <UserPlus className="w-4 h-4" />
              Start a conversation
            </button>
          </div>
        ) : (
          <>
            {/* Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              <StatCard
                icon={Send}
                label="Messages Sent"
                value={stats?.totalSent ?? 0}
                accentClass="text-pulse-400"
                delay={0}
              />
              <StatCard
                icon={Inbox}
                label="Messages Received"
                value={stats?.totalReceived ?? 0}
                accentClass="text-sky-400"
                delay={0.04}
              />
              <StatCard
                icon={MessageSquare}
                label="Active Chats (7d)"
                value={stats?.activeChats ?? 0}
                accentClass="text-emerald-400"
                delay={0.08}
              />
              <StatCard
                icon={Users}
                label="Groups"
                value={stats?.groupsCount ?? 0}
                accentClass="text-amber-400"
                delay={0.12}
              />
              <StatCard
                icon={ImageIcon}
                label="Media Shared"
                value={stats?.mediaSharedCount ?? 0}
                accentClass="text-pink-400"
                delay={0.16}
              />
              <StatCard
                icon={Clock}
                label="Avg Response"
                value={stats?.avgResponseMinutes ?? 0}
                suffix="min"
                accentClass="text-indigo-400"
                delay={0.2}
              />

              {/* Dedicated Streak Widget with Flame Animation */}
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reducedMotion ? 0 : 0.24, duration: 0.3 }}
                className="col-span-2 sm:col-span-1 lg:col-span-2 h-full"
              >
                <TiltCard
                  maxTilt={5}
                  scale={1.01}
                  className="h-full rounded-2xl glass border border-orange-500/20 bg-gradient-to-br from-orange-500/10 to-transparent p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="text-xs font-medium text-secondary">Messaging Streak</span>
                    <div className="text-2xl font-bold text-primary mt-1">
                      {stats?.streakDays ?? 0}{' '}
                      <span className="text-sm font-medium text-muted">
                        {stats?.streakDays === 1 ? 'day' : 'days'}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      Consecutive days with messages sent
                    </p>
                  </div>
                  <motion.div
                    animate={
                      reducedMotion
                        ? undefined
                        : { scale: [1, 1.14, 1], rotate: [-3, 3, -3] }
                    }
                    transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
                    className="w-12 h-12 rounded-2xl bg-orange-500/20 border border-orange-400/30 flex items-center justify-center flex-shrink-0"
                  >
                    <Flame className="w-6 h-6 text-orange-400" />
                  </motion.div>
                </TiltCard>
              </motion.div>
            </div>

            {/* Area Chart + Donut Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 rounded-2xl glass border border-border p-5 space-y-3">
                <h2 className="text-sm font-semibold text-primary">
                  Messages Per Day ({days}d)
                </h2>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={stats?.messagesPerDay || []}>
                      <defs>
                        <linearGradient id="pulseAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--accent-500)" stopOpacity={0.5} />
                          <stop offset="95%" stopColor="var(--accent-500)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis
                        dataKey="date"
                        tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                        tickFormatter={(v) => v.slice(5)}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'rgb(var(--bg-card))',
                          borderColor: 'rgb(var(--border))',
                          borderRadius: '12px',
                          color: 'rgb(var(--text-primary))',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="count"
                        stroke="var(--accent-500)"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#pulseAreaGrad)"
                        isAnimationActive={!reducedMotion}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Donut Chart: Sent vs Received */}
              <div className="rounded-2xl glass border border-border p-5 flex flex-col justify-between">
                <h2 className="text-sm font-semibold text-primary">Sent vs Received</h2>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={74}
                        paddingAngle={4}
                        isAnimationActive={!reducedMotion}
                      >
                        <Cell fill="var(--accent-500)" />
                        <Cell fill="rgba(255,255,255,0.22)" />
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'rgb(var(--bg-card))',
                          borderColor: 'rgb(var(--border))',
                          borderRadius: '12px',
                          color: 'rgb(var(--text-primary))',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center justify-center gap-5 text-xs text-secondary">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent-500)' }}
                    />
                    Sent ({stats?.totalSent ?? 0})
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-white/30" />
                    Received ({stats?.totalReceived ?? 0})
                  </span>
                </div>
              </div>
            </div>

            {/* Bar Chart (Active Hours with Peak Highlight) + Top Contacts Leaderboard */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl glass border border-border p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-primary">Active Hours (UTC)</h2>
                  {peakHour >= 0 && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-pulse-500/15 text-pulse-300 border border-pulse-500/30">
                      Peak: {String(peakHour).padStart(2, '0')}:00
                    </span>
                  )}
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats?.messagesByHour || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis
                        dataKey="hour"
                        tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'rgb(var(--bg-card))',
                          borderColor: 'rgb(var(--border))',
                          borderRadius: '12px',
                          color: 'rgb(var(--text-primary))',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={!reducedMotion}>
                        {(stats?.messagesByHour || []).map((entry) => (
                          <Cell
                            key={entry.hour}
                            fill={
                              entry.hour === peakHour
                                ? 'var(--accent-500)'
                                : 'rgba(255,255,255,0.18)'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Top Contacts Leaderboard */}
              <div className="rounded-2xl glass border border-border p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                    <Award className="w-4 h-4 text-pulse-400" />
                    Top Contacts
                  </h2>
                  <span className="text-xs text-muted">Last {days}d</span>
                </div>

                {!stats?.topContacts?.length ? (
                  <p className="text-xs text-muted py-8 text-center">
                    No direct chat activity in this period.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {stats.topContacts.map((contact, idx) => {
                      const pct = Math.round((contact.count / maxContactCount) * 100);
                      return (
                        <button
                          key={contact._id}
                          onClick={() => navigate(`/u/${contact.username}`)}
                          className="w-full text-left group space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-xs font-bold text-muted w-4">
                                #{idx + 1}
                              </span>
                              <img
                                src={
                                  contact.avatar ||
                                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                    contact.name || 'User'
                                  )}&background=6366f1&color=fff`
                                }
                                alt={contact.name}
                                className="w-8 h-8 rounded-full object-cover border border-border flex-shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-primary group-hover:text-pulse-300 transition truncate">
                                  {contact.name}
                                </p>
                                <p className="text-[11px] text-muted truncate">
                                  @{contact.username}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs font-semibold text-secondary flex-shrink-0">
                              {contact.count} msgs
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-input overflow-hidden">
                            <motion.div
                              initial={reducedMotion ? { width: `${pct}%` } : { width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: reducedMotion ? 0 : 0.6, delay: idx * 0.06 }}
                              className="h-full rounded-full"
                              style={{ backgroundColor: 'var(--accent-500)' }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* GitHub-Style Activity Heatmap (Last 12 Weeks) */}
            <div className="rounded-2xl glass border border-border p-5 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-sm font-semibold text-primary">
                  Activity Heatmap (Last 12 Weeks)
                </h2>
                <div className="flex items-center gap-1.5 text-[11px] text-muted">
                  <span>Less</span>
                  {[0.05, 0.25, 0.5, 0.75, 1].map((a) => (
                    <span
                      key={a}
                      className="w-3 h-3 rounded-sm"
                      style={{ backgroundColor: `rgb(var(--color-primary) / ${a})` }}
                    />
                  ))}
                  <span>More</span>
                </div>
              </div>

              <div className="overflow-x-auto pb-1">
                <div className="inline-grid grid-flow-col gap-1.5">
                  {heatmapWeeks.map((week, wIdx) => (
                    <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                      {week.map((day) => (
                        <div
                          key={day.date}
                          title={`${day.date}: ${day.count} messages`}
                          className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[3px] border border-white/[0.04] transition-transform hover:scale-125"
                          style={{
                            backgroundColor: `rgb(var(--color-primary) / ${day.alpha})`,
                          }}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Quick Action Modals */}
      <NewChatModal
        isOpen={showNewChat}
        onClose={() => {
          setShowNewChat(false);
          if (useChatStore.getState().activeConversation) navigate('/chat');
        }}
      />
      <NewGroupModal
        isOpen={showNewGroup}
        onClose={() => {
          setShowNewGroup(false);
          if (useChatStore.getState().activeConversation) navigate('/chat');
        }}
      />
    </div>
  );
}
