import jwt from 'jsonwebtoken';
import { createError } from '../utils/createError.js';
import User from '../models/User.js';

/**
 * Verifies the JWT stored in the `token` httpOnly cookie.
 * Attaches the authenticated user document to req.user on success.
 */
export const protect = async (req, _res, next) => {
  try {
    const authHeader = req.headers?.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const token = req.cookies?.token || bearerToken;
    if (!token) throw createError(401, 'Not authenticated – no token provided');

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.userId).select('-passwordHash');
    if (!user) throw createError(401, 'User no longer exists');

    // Token version check for logout from all devices
    const tokenVersion = decoded.tokenVersion ?? 0;
    const currentVersion = user.tokenVersion ?? 0;
    if (tokenVersion !== currentVersion) {
      throw createError(401, 'Session revoked. Please log in again.');
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError') {
      next(createError(401, 'Invalid authentication token'));
    } else if (err.name === 'TokenExpiredError') {
      next(createError(401, 'Authentication token expired'));
    } else {
      next(err);
    }
  }
};
