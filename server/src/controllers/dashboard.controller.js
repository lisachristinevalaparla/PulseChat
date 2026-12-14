import mongoose from 'mongoose';
import { z } from 'zod';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { createError } from '../utils/createError.js';

const querySchema = z.object({
  days: z
    .enum(['7', '14', '30'])
    .optional()
    .default('7')
    .transform((v) => Number(v)),
});

/**
 * Simple 60-second in-memory cache keyed by `${userId}:${days}`.
 */
const statsCache = new Map();
const CACHE_TTL_MS = 60 * 1000;

export function clearDashboardCacheForUser(userId) {
  const prefix = `${userId}:`;
  for (const key of statsCache.keys()) {
    if (key.startsWith(prefix)) statsCache.delete(key);
  }
}

/**
 * Format a UTC Date to YYYY-MM-DD
 */
function toUtcDateKey(date) {
  return date.toISOString().slice(0, 10);
}

/**
 * GET /api/dashboard/stats?days=7|14|30
 * Protected endpoint returning aggregated messaging analytics for the logged-in user.
 */
export const getDashboardStats = async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      throw createError(400, 'days must be 7, 14, or 30');
    }

    const days = parsed.data.days;
    const userId = new mongoose.Types.ObjectId(req.user._id);
    const cacheKey = `${userId.toString()}:${days}`;

    const cached = statsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.status(200).json({ success: true, cached: true, stats: cached.data });
    }

    const now = new Date();
    const startDate = new Date(now);
    startDate.setUTCHours(0, 0, 0, 0);
    startDate.setUTCDate(startDate.getUTCDate() - (days - 1));

    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const heatmapStartDate = new Date(now);
    heatmapStartDate.setUTCHours(0, 0, 0, 0);
    heatmapStartDate.setUTCDate(heatmapStartDate.getUTCDate() - 83); // 84 days = 12 weeks

    // 1. Fetch user's conversations
    const userConversations = await Conversation.find({ participants: userId })
      .select('_id isGroup participants')
      .lean();

    const conversationIds = userConversations.map((c) => c._id);
    const groupsCount = userConversations.filter((c) => c.isGroup).length;

    if (conversationIds.length === 0) {
      const emptyStats = buildEmptyStats(days, startDate, groupsCount);
      statsCache.set(cacheKey, { data: emptyStats, expiresAt: Date.now() + CACHE_TTL_MS });
      return res.status(200).json({ success: true, cached: false, stats: emptyStats });
    }

    // Common match for non-deleted messages in user's conversations within window
    const windowMatch = {
      conversationId: { $in: conversationIds },
      createdAt: { $gte: startDate },
      deletedForEveryone: { $ne: true },
      deletedFor: { $ne: userId },
    };

    // 2. Run aggregation pipelines in parallel
    const [
      totalsAgg,
      activeChatsAgg,
      perDayAgg,
      byHourAgg,
      topContactsAgg,
      responseAgg,
      streakDaysAgg,
      heatmapAgg,
    ] = await Promise.all([
      // A) totalSent, totalReceived, mediaSharedCount in window
      Message.aggregate([
        { $match: windowMatch },
        {
          $group: {
            _id: null,
            totalSent: {
              $sum: { $cond: [{ $eq: ['$sender', userId] }, 1, 0] },
            },
            totalReceived: {
              $sum: { $cond: [{ $ne: ['$sender', userId] }, 1, 0] },
            },
            mediaSharedCount: {
              $sum: { $cond: [{ $in: ['$type', ['image', 'file']] }, 1, 0] },
            },
          },
        },
      ]),

      // B) activeChats (distinct conversations with activity in last 7 days)
      Message.aggregate([
        {
          $match: {
            conversationId: { $in: conversationIds },
            createdAt: { $gte: sevenDaysAgo },
            deletedForEveryone: { $ne: true },
            deletedFor: { $ne: userId },
          },
        },
        { $group: { _id: '$conversationId' } },
        { $count: 'count' },
      ]),

      // C) messagesPerDay
      Message.aggregate([
        { $match: windowMatch },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // D) messagesByHour (0..23)
      Message.aggregate([
        { $match: windowMatch },
        {
          $group: {
            _id: { $hour: { date: '$createdAt', timezone: 'UTC' } },
            count: { $sum: 1 },
          },
        },
      ]),

      // E) topContacts (top 5 in 1-to-1 chats within window)
      Message.aggregate([
        { $match: windowMatch },
        {
          $lookup: {
            from: 'conversations',
            localField: 'conversationId',
            foreignField: '_id',
            as: 'conv',
          },
        },
        { $unwind: '$conv' },
        { $match: { 'conv.isGroup': false } },
        {
          $project: {
            sender: 1,
            otherParticipant: {
              $first: {
                $filter: {
                  input: '$conv.participants',
                  as: 'p',
                  cond: { $ne: ['$$p', userId] },
                },
              },
            },
          },
        },
        { $match: { otherParticipant: { $ne: null } } },
        {
          $group: {
            _id: '$otherParticipant',
            count: { $sum: 1 },
            sentCount: { $sum: { $cond: [{ $eq: ['$sender', userId] }, 1, 0] } },
            receivedCount: { $sum: { $cond: [{ $ne: ['$sender', userId] }, 1, 0] } },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'user',
          },
        },
        { $unwind: '$user' },
        {
          $project: {
            _id: '$user._id',
            name: '$user.name',
            username: '$user.username',
            avatar: '$user.avatar',
            isOnline: '$user.isOnline',
            count: 1,
            sentCount: 1,
            receivedCount: 1,
          },
        },
      ]),

      // F) Average response time in minutes per conversation in window
      Message.aggregate([
        { $match: windowMatch },
        { $sort: { conversationId: 1, createdAt: 1 } },
        {
          $group: {
            _id: '$conversationId',
            msgs: {
              $push: {
                sender: '$sender',
                createdAt: '$createdAt',
              },
            },
          },
        },
      ]),

      // G) Distinct UTC dates where the user sent at least one message (last 90 days)
      Message.aggregate([
        {
          $match: {
            sender: userId,
            deletedForEveryone: { $ne: true },
            createdAt: { $gte: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000) },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
          },
        },
        { $sort: { _id: -1 } },
      ]),

      // H) 12-week (84-day) activity heatmap counts
      Message.aggregate([
        {
          $match: {
            conversationId: { $in: conversationIds },
            createdAt: { $gte: heatmapStartDate },
            deletedForEveryone: { $ne: true },
            deletedFor: { $ne: userId },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const totals = totalsAgg[0] || { totalSent: 0, totalReceived: 0, mediaSharedCount: 0 };
    const activeChats = activeChatsAgg[0]?.count || 0;

    // Zero-fill messagesPerDay for every day in range
    const perDayMap = new Map(perDayAgg.map((d) => [d._id, d.count]));
    const messagesPerDay = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(startDate);
      d.setUTCDate(startDate.getUTCDate() + i);
      const key = toUtcDateKey(d);
      messagesPerDay.push({
        date: key,
        count: perDayMap.get(key) || 0,
      });
    }

    // Zero-fill 24 hour buckets
    const hourMap = new Map(byHourAgg.map((h) => [h._id, h.count]));
    const messagesByHour = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      count: hourMap.get(hour) || 0,
    }));

    // Compute avgResponseMinutes from conversation timelines
    let totalResponseMs = 0;
    let responseSamples = 0;
    const myIdStr = userId.toString();

    for (const conv of responseAgg) {
      let pendingIncomingAt = null;
      for (const m of conv.msgs) {
        const senderStr = m.sender.toString();
        if (senderStr !== myIdStr) {
          if (!pendingIncomingAt) pendingIncomingAt = new Date(m.createdAt).getTime();
        } else if (pendingIncomingAt) {
          const delta = new Date(m.createdAt).getTime() - pendingIncomingAt;
          // Ignore multi-day gaps (> 24h) as separate threads so average stays meaningful
          if (delta >= 0 && delta <= 24 * 60 * 60 * 1000) {
            totalResponseMs += delta;
            responseSamples += 1;
          }
          pendingIncomingAt = null;
        }
      }
    }

    const avgResponseMinutes =
      responseSamples > 0 ? Number((totalResponseMs / responseSamples / 60000).toFixed(1)) : 0;

    // Compute streakDays (consecutive days with >= 1 message sent, starting from today or yesterday)
    const sentDateSet = new Set(streakDaysAgg.map((d) => d._id));
    let streakDays = 0;
    const cursor = new Date(now);
    cursor.setUTCHours(0, 0, 0, 0);

    // If nothing sent today yet, allow streak to start from yesterday
    if (!sentDateSet.has(toUtcDateKey(cursor))) {
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }

    while (sentDateSet.has(toUtcDateKey(cursor))) {
      streakDays += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }

    // Zero-fill 84 days for 12-week activity heatmap
    const heatmapMap = new Map(heatmapAgg.map((d) => [d._id, d.count]));
    const heatmapDays = [];
    for (let i = 0; i < 84; i++) {
      const d = new Date(heatmapStartDate);
      d.setUTCDate(heatmapStartDate.getUTCDate() + i);
      const key = toUtcDateKey(d);
      heatmapDays.push({ date: key, count: heatmapMap.get(key) || 0 });
    }

    const stats = {
      days,
      totalSent: totals.totalSent,
      totalReceived: totals.totalReceived,
      activeChats,
      groupsCount,
      mediaSharedCount: totals.mediaSharedCount,
      avgResponseMinutes,
      messagesPerDay,
      messagesByHour,
      topContacts: topContactsAgg,
      streakDays,
      heatmapDays,
    };

    statsCache.set(cacheKey, { data: stats, expiresAt: Date.now() + CACHE_TTL_MS });

    res.status(200).json({ success: true, cached: false, stats });
  } catch (err) {
    next(err);
  }
};

function buildEmptyStats(days, startDate, groupsCount) {
  const messagesPerDay = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(startDate);
    d.setUTCDate(startDate.getUTCDate() + i);
    messagesPerDay.push({ date: toUtcDateKey(d), count: 0 });
  }
  const messagesByHour = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    count: 0,
  }));
  return {
    days,
    totalSent: 0,
    totalReceived: 0,
    activeChats: 0,
    groupsCount,
    mediaSharedCount: 0,
    avgResponseMinutes: 0,
    messagesPerDay,
    messagesByHour,
    topContacts: [],
    streakDays: 0,
    heatmapDays: Array.from({ length: 84 }, (_, i) => {
      const d = new Date(startDate);
      d.setUTCDate(d.getUTCDate() - (83 - i));
      return { date: toUtcDateKey(d), count: 0 };
    }),
  };
}
