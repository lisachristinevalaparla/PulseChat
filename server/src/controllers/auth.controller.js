import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { generateTokenAndSetCookie, clearTokenCookie } from '../utils/generateToken.js';
import { createError } from '../utils/createError.js';
import { disconnectUserSockets } from '../sockets/index.js';

// ── Zod Schemas ─────────────────────────────────────────────────────────────
const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(50, 'Name cannot exceed 50 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .email('Invalid email address')
    .toLowerCase()
    .trim(),
  username: z
    .string({ required_error: 'Username is required' })
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username cannot exceed 30 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores')
    .toLowerCase()
    .trim(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters')
    .max(128, 'Password too long'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .email('Invalid email address')
    .toLowerCase()
    .trim(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
});

// Helper to project safe user attributes (never includes password or passwordHash)
const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  username: user.username,
  avatar: user.avatar,
  about: user.about,
  isOnline: user.isOnline,
  lastSeen: user.lastSeen,
  createdAt: user.createdAt,
});

// ── Controllers ─────────────────────────────────────────────────────────────

/**
 * POST /api/auth/register
 */
export const register = async (req, res, next) => {
  try {
    const parseResult = registerSchema.safeParse(req.body);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0]?.message || 'Validation failed';
      throw createError(400, firstIssue, parseResult.error.issues);
    }

    const { name, email, username, password } = parseResult.data;

    // Check email uniqueness
    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      throw createError(409, 'An account with this email already exists');
    }

    // Check username uniqueness
    const existingUsername = await User.findOne({ username });
    if (existingUsername) {
      throw createError(409, 'Username is already taken');
    }

    // Hash password with bcrypt (salt factor 12)
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create user record
    const user = await User.create({
      name,
      email,
      username,
      passwordHash,
      isOnline: true,
      lastSeen: new Date(),
    });

    // Set JWT in httpOnly cookie
    const token = generateTokenAndSetCookie(res, user._id, user.tokenVersion || 0);
    const isNative = req.headers['x-native-app'] === 'true';

    res.status(201).json({
      success: true,
      user: sanitizeUser(user),
      ...(isNative ? { token } : {}),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/login
 */
export const login = async (req, res, next) => {
  try {
    const parseResult = loginSchema.safeParse(req.body);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0]?.message || 'Validation failed';
      throw createError(400, firstIssue, parseResult.error.issues);
    }

    const { email, password } = parseResult.data;

    // Retrieve user including passwordHash
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      throw createError(401, 'Invalid email or password');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw createError(401, 'Invalid email or password');
    }

    // Mark online
    user.isOnline = true;
    user.lastSeen = new Date();
    await user.save();

    // Set JWT in httpOnly cookie
    const token = generateTokenAndSetCookie(res, user._id, user.tokenVersion || 0);
    const isNative = req.headers['x-native-app'] === 'true';

    res.status(200).json({
      success: true,
      user: sanitizeUser(user),
      ...(isNative ? { token } : {}),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/logout
 */
export const logout = async (req, res, next) => {
  try {
    const token = req.cookies?.token;
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        await User.findByIdAndUpdate(decoded.userId, {
          isOnline: false,
          lastSeen: new Date(),
        });
      } catch {
        // Token was invalid or expired; proceed to clear cookie
      }
    }

    clearTokenCookie(res);

    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/me
 */
export const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
};

// ── Change Password Schema ──────────────────────────────────────────────────
const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required' })
      .min(1, 'Current password is required'),
    newPassword: z
      .string({ required_error: 'New password is required' })
      .min(6, 'New password must be at least 6 characters')
      .max(128, 'Password too long'),
    confirmPassword: z.string().optional(),
    confirm: z.string().optional(),
  })
  .refine(
    (data) => {
      const confirmation = data.confirmPassword !== undefined ? data.confirmPassword : data.confirm;
      if (confirmation !== undefined) {
        return confirmation === data.newPassword;
      }
      return true;
    },
    {
      message: 'New password and confirmation do not match',
      path: ['confirmPassword'],
    }
  );

/**
 * PATCH /api/auth/password (also supports POST /api/auth/change-password)
 * Updates user password with Zod validation and bcrypt hashing.
 */
export const changePassword = async (req, res, next) => {
  try {
    const parseResult = changePasswordSchema.safeParse(req.body);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0]?.message || 'Validation failed';
      throw createError(400, firstIssue, parseResult.error.issues);
    }

    const { currentPassword, newPassword } = parseResult.data;

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) throw createError(404, 'User not found');

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw createError(401, 'Current password is incorrect');
    }

    const salt = await bcrypt.genSalt(12);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    // Reissue active token with updated tokenVersion
    generateTokenAndSetCookie(res, user._id, user.tokenVersion);

    res.status(200).json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/logout-all
 * Invalidates all active tokens across devices by incrementing tokenVersion.
 */
export const logoutAll = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (user) {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      user.isOnline = false;
      user.lastSeen = new Date();
      await user.save();
    }

    clearTokenCookie(res);

    // Disconnect active sockets across all tabs and devices
    disconnectUserSockets(req.user._id.toString());

    res.status(200).json({
      success: true,
      message: 'Logged out from all devices',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/users/me (also supports DELETE /api/auth/account)
 * Permanently deletes the authenticated user and cleans up their data sensibly:
 * - Direct conversations (1-on-1) and their messages are removed.
 * - Group conversations remove the user from participants and admins.
 * - Empty group conversations are cleaned up.
 * - Sockets are disconnected and auth cookies cleared.
 */
export const deleteAccount = async (req, res, next) => {
  try {
    const { confirmation, username } = req.body || {};
    const typed = confirmation || username;

    // Check typed confirmation matches user's username (or legacy 'delete my account')
    if (typed && typed !== req.user.username && typed !== 'delete my account') {
      throw createError(400, `Confirmation does not match username "${req.user.username}"`);
    }

    const userId = req.user._id;

    // 1. Direct conversations (1-on-1) cleanup
    const directConversations = await Conversation.find({
      isGroup: false,
      participants: userId,
    }).select('_id');
    const directConvIds = directConversations.map((c) => c._id);

    if (directConvIds.length > 0) {
      await Message.deleteMany({ conversationId: { $in: directConvIds } });
      await Conversation.deleteMany({ _id: { $in: directConvIds } });
    }

    // 2. Group conversations cleanup: pull user from participants & admins
    await Conversation.updateMany(
      { isGroup: true, participants: userId },
      { $pull: { participants: userId, admin: userId } }
    );

    // Delete empty group conversations
    await Conversation.deleteMany({
      isGroup: true,
      participants: { $size: 0 },
    });

    // 3. Delete user record
    await User.findByIdAndDelete(userId);

    // 4. Clear auth cookie
    clearTokenCookie(res);

    // 5. Force disconnect all active sockets
    disconnectUserSockets(userId.toString());

    res.status(200).json({
      success: true,
      message: 'Account deleted permanently',
    });
  } catch (err) {
    next(err);
  }
};
