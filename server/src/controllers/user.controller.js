import { z } from 'zod';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { uploadBufferToCloudinary } from '../lib/cloudinary.js';
import { createError } from '../utils/createError.js';

// Helper to escape regex special characters
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Zod schema for PATCH /api/users/profile */
const profileUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(50, 'Name cannot exceed 50 characters')
    .optional(),
  about: z
    .string()
    .trim()
    .max(150, 'About cannot exceed 150 characters')
    .optional(),
  bio: z
    .string()
    .trim()
    .max(500, 'Bio cannot exceed 500 characters')
    .optional(),
  location: z
    .string()
    .trim()
    .max(100, 'Location cannot exceed 100 characters')
    .optional(),
  website: z
    .string()
    .trim()
    .max(200, 'Website URL cannot exceed 200 characters')
    .refine(
      (val) => val === undefined || val === '' || /^https?:\/\/.+\..+/.test(val),
      { message: 'Website must be a valid URL starting with http:// or https://' }
    )
    .optional(),
  statusMessage: z
    .string()
    .trim()
    .max(100, 'Status message cannot exceed 100 characters')
    .optional(),
  avatar: z
    .string()
    .trim()
    .max(2_000_000, 'Avatar data too large')
    .refine(
      (val) =>
        val === undefined ||
        val === '' ||
        /^https?:\/\/.+/.test(val) ||
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(val),
      { message: 'Avatar must be a valid image URL' }
    )
    .optional(),
  socialLinks: z
    .object({
      github: z
        .string()
        .trim()
        .max(200)
        .refine(
          (val) => val === '' || /^https?:\/\/(www\.)?github\.com\/.+/.test(val),
          { message: 'GitHub must be a valid github.com profile URL' }
        )
        .optional()
        .default(''),
      linkedin: z
        .string()
        .trim()
        .max(200)
        .refine(
          (val) => val === '' || /^https?:\/\/(www\.)?linkedin\.com\/.+/.test(val),
          { message: 'LinkedIn must be a valid linkedin.com profile URL' }
        )
        .optional()
        .default(''),
      twitter: z
        .string()
        .trim()
        .max(200)
        .refine(
          (val) => val === '' || /^https?:\/\/(www\.)?(twitter|x)\.com\/.+/.test(val),
          { message: 'Twitter must be a valid twitter.com or x.com profile URL' }
        )
        .optional()
        .default(''),
      instagram: z
        .string()
        .trim()
        .max(200)
        .refine(
          (val) => val === '' || /^https?:\/\/(www\.)?instagram\.com\/.+/.test(val),
          { message: 'Instagram must be a valid instagram.com profile URL' }
        )
        .optional()
        .default(''),
    })
    .optional(),
});

/** Helper to mask lastSeen and online presence if privacy settings dictate */
const sanitizeUserPrivacy = (userDoc, requestingUserId) => {
  const u = userDoc?.toObject ? userDoc.toObject() : { ...userDoc };
  if (u._id?.toString() !== requestingUserId?.toString()) {
    if (u.settings?.lastSeenVisibility === 'nobody') {
      u.lastSeen = null;
    }
    if (u.settings?.onlineStatusVisible === false) {
      u.isOnline = false;
    }
    // Never return email to other users
    delete u.email;
    // Never return settings details to other users
    delete u.settings;
    // Never return tokenVersion
    delete u.tokenVersion;
  }
  return u;
};

const searchSchema = z.object({
  q: z.string({ required_error: 'Query parameter q is required' }).trim().min(1, 'Search query cannot be empty'),
});

/**
 * GET /api/users/search?q=
 * Search users by name or username (case-insensitive, limit 10, exclude self, never return password data)
 */
export const searchUsers = async (req, res, next) => {
  try {
    const parseResult = searchSchema.safeParse(req.query);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0]?.message || 'Validation failed';
      throw createError(400, firstIssue, parseResult.error.issues);
    }

    const { q } = parseResult.data;
    const safeRegex = new RegExp(escapeRegex(q), 'i');

    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [{ name: safeRegex }, { username: safeRegex }],
    })
      .select('-passwordHash -email -settings -tokenVersion')
      .limit(10)
      .sort({ name: 1 });

    const sanitizedUsers = users.map((u) => sanitizeUserPrivacy(u, req.user._id));

    res.status(200).json({
      success: true,
      users: sanitizedUsers,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/users
 * Returns users excluding the requesting user
 */
export const getUsers = async (req, res, next) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } })
      .select('-passwordHash -tokenVersion')
      .sort({ isOnline: -1, username: 1 });

    const sanitizedUsers = users.map((u) => sanitizeUserPrivacy(u, req.user._id));

    res.status(200).json({ success: true, users: sanitizedUsers });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/users/:id
 * Get user by MongoDB ID
 */
export const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-passwordHash -tokenVersion');
    if (!user) throw createError(404, 'User not found');
    const sanitizedUser = sanitizeUserPrivacy(user, req.user._id);
    res.status(200).json({ success: true, user: sanitizedUser });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/users/by-username/:username
 * Public profile lookup by username.
 * - Respects privacy settings (lastSeen, onlineStatus).
 * - Returns email ONLY for the requesting user's own profile.
 * - Never returns passwordHash, tokenVersion.
 */
export const getUserByUsername = async (req, res, next) => {
  try {
    const { username } = req.params;
    const user = await User.findOne({ username: username.toLowerCase() }).select(
      '-passwordHash -tokenVersion'
    );
    if (!user) throw createError(404, 'User not found');

    const sanitizedUser = sanitizeUserPrivacy(user, req.user._id);
    res.status(200).json({ success: true, user: sanitizedUser });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/users/profile
 * Update the authenticated user's editable profile fields.
 * Accepts: name, about, bio, location, website, statusMessage, socialLinks.
 * Zod-validated with length limits and URL format checks.
 */
export const updateProfile = async (req, res, next) => {
  try {
    const parseResult = profileUpdateSchema.safeParse(req.body);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0]?.message || 'Validation failed';
      throw createError(400, firstIssue, parseResult.error.issues);
    }

    const updates = parseResult.data;

    // Build a flat $set object to only update provided fields
    const $set = {};
    if (updates.name !== undefined) $set.name = updates.name;
    if (updates.about !== undefined) $set.about = updates.about;
    if (updates.bio !== undefined) $set.bio = updates.bio;
    if (updates.location !== undefined) $set.location = updates.location;
    if (updates.website !== undefined) $set.website = updates.website;
    if (updates.statusMessage !== undefined) $set.statusMessage = updates.statusMessage;
    if (updates.avatar !== undefined) $set.avatar = updates.avatar;

    // Merge socialLinks individually so other platform links aren't cleared
    if (updates.socialLinks) {
      const { github, linkedin, twitter, instagram } = updates.socialLinks;
      if (github !== undefined) $set['socialLinks.github'] = github;
      if (linkedin !== undefined) $set['socialLinks.linkedin'] = linkedin;
      if (twitter !== undefined) $set['socialLinks.twitter'] = twitter;
      if (instagram !== undefined) $set['socialLinks.instagram'] = instagram;
    }

    if (Object.keys($set).length === 0) {
      throw createError(400, 'No valid fields provided to update');
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set },
      { new: true, runValidators: true, select: '-passwordHash -tokenVersion' }
    );

    if (!updatedUser) throw createError(404, 'User not found');

    res.status(200).json({ success: true, user: updatedUser });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/users/banner
 * Uploads a banner image to Cloudinary and saves the URL on the user's profile.
 * Uses multer memory storage (handled in routes file) and re-uses the existing
 * uploadBufferToCloudinary helper.
 */
export const uploadBanner = async (req, res, next) => {
  try {
    if (!req.file) {
      throw createError(400, 'No image file provided');
    }

    const { mimetype, buffer, originalname } = req.file;

    if (!mimetype.startsWith('image/')) {
      throw createError(400, 'Only image files are allowed for banners');
    }

    const cleanName = (originalname || 'banner').replace(/[^a-zA-Z0-9._-]/g, '_');
    const publicId = `banner_${req.user._id}_${Date.now()}_${cleanName.replace(/\.[^/.]+$/, '')}`;

    const result = await uploadBufferToCloudinary(buffer, {
      folder: 'pulse_banners',
      resourceType: 'image',
      publicId,
    });

    const bannerUrl = result.secure_url || result.url;

    await User.findByIdAndUpdate(req.user._id, { $set: { banner: bannerUrl } });

    res.status(200).json({ success: true, url: bannerUrl });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/users/by-username/:username/media
 * Returns image messages exchanged between the logged-in user and the target user
 * (or all image messages in the user's own conversations if viewing own profile).
 */
export const getSharedMedia = async (req, res, next) => {
  try {
    const { username } = req.params;
    const targetUser = await User.findOne({ username: username.toLowerCase() }).select('_id');
    if (!targetUser) throw createError(404, 'User not found');

    const isSelf = targetUser._id.toString() === req.user._id.toString();
    const convQuery = isSelf
      ? { participants: req.user._id }
      : { participants: { $all: [req.user._id, targetUser._id] } };

    const conversations = await Conversation.find(convQuery).select('_id').lean();
    const convIds = conversations.map((c) => c._id);

    if (convIds.length === 0) {
      return res.status(200).json({ success: true, media: [] });
    }

    const media = await Message.find({
      conversationId: { $in: convIds },
      type: 'image',
      mediaUrl: { $ne: '' },
      deletedForEveryone: { $ne: true },
      deletedFor: { $ne: req.user._id },
    })
      .select('_id mediaUrl fileName createdAt sender conversationId')
      .populate('sender', 'name username avatar')
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();

    res.status(200).json({ success: true, media });
  } catch (err) {
    next(err);
  }
};
