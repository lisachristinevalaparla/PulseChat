import { z } from 'zod';
import User from '../models/User.js';
import { createError } from '../utils/createError.js';

const settingsSchema = z.object({
  theme: z.enum(['dark', 'light', 'system']).optional(),
  accentColor: z.enum(['violet', 'emerald', 'rose', 'amber', 'sky']).optional(),
  enterToSend: z.boolean().optional(),
  readReceipts: z.boolean().optional(),
  lastSeenVisibility: z.enum(['everyone', 'contacts', 'nobody']).optional(),
  onlineStatusVisible: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
  notificationSound: z.boolean().optional(),
  chatWallpaper: z.string().max(50).optional(),
  fontSize: z.enum(['sm', 'md', 'lg']).optional(),
  reducedMotion: z.boolean().optional(),
  enable3DEffects: z.boolean().optional(),
  compactMode: z.boolean().optional(),
});

/**
 * GET /api/settings
 * Retrieves settings for the currently authenticated user.
 */
export const getSettings = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('settings');
    if (!user) throw createError(404, 'User not found');

    const defaultSettings = {
      theme: 'dark',
      accentColor: 'violet',
      enterToSend: true,
      readReceipts: true,
      lastSeenVisibility: 'everyone',
      onlineStatusVisible: true,
      notificationsEnabled: true,
      notificationSound: true,
      chatWallpaper: 'default',
      fontSize: 'md',
      reducedMotion: false,
      enable3DEffects: true,
      compactMode: false,
    };

    const userSettings = {
      ...defaultSettings,
      ...(user.settings?.toObject?.() || user.settings || {}),
    };

    res.status(200).json({
      success: true,
      settings: userSettings,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/settings
 * Partially updates settings for the currently authenticated user.
 */
export const updateSettings = async (req, res, next) => {
  try {
    const parseResult = settingsSchema.safeParse(req.body);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0]?.message || 'Validation failed';
      throw createError(400, firstIssue, parseResult.error.issues);
    }

    const updates = parseResult.data;

    const user = await User.findById(req.user._id);
    if (!user) throw createError(404, 'User not found');

    if (!user.settings) {
      user.settings = {};
    }

    Object.assign(user.settings, updates);
    user.markModified('settings');
    await user.save();

    const defaultSettings = {
      theme: 'dark',
      accentColor: 'violet',
      enterToSend: true,
      readReceipts: true,
      lastSeenVisibility: 'everyone',
      onlineStatusVisible: true,
      notificationsEnabled: true,
      notificationSound: true,
      chatWallpaper: 'default',
      fontSize: 'md',
      reducedMotion: false,
      enable3DEffects: true,
      compactMode: false,
    };

    const mergedSettings = {
      ...defaultSettings,
      ...(user.settings?.toObject?.() || user.settings || {}),
    };

    res.status(200).json({
      success: true,
      message: 'Settings updated successfully',
      settings: mergedSettings,
    });
  } catch (err) {
    next(err);
  }
};
