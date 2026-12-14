/**
 * Factory for consistent HTTP errors.
 * Usage: throw createError(404, 'User not found')
 */
export const createError = (statusCode, message, issues) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (issues) err.issues = issues;
  return err;
};
