import jwt from 'jsonwebtoken';

/**
 * Returns cookie options tailored for local dev and cross-site production.
 * Cross-site deployment (e.g. Vercel frontend + Render backend) requires:
 * sameSite: 'none' and secure: true.
 * For local development (HTTP), sameSite: 'lax' and secure: false is used.
 */
export const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    path: '/',
  };
};

/**
 * Signs a JWT and sets it as an httpOnly cookie on the response.
 */
export const generateTokenAndSetCookie = (res, userId, tokenVersion = 0) => {
  const token = jwt.sign({ userId, tokenVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

  res.cookie('token', token, getCookieOptions());
  return token;
};

/**
 * Clears the auth cookie using the exact matching options.
 */
export const clearTokenCookie = (res) => {
  res.clearCookie('token', getCookieOptions());
};
