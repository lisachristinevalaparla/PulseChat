/**
 * Centralised Express error handler.
 * Any middleware can call next(err) to land here.
 */
export const errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode ?? 500;
  const message    = err.message    ?? 'Internal Server Error';

  // Log full stack in development only
  if (process.env.NODE_ENV !== 'production') {
    console.error(`[Error] ${statusCode} – ${message}`);
    if (err.stack) console.error(err.stack);
  }

  res.status(statusCode).json({
    success: false,
    message,
    // Attach Zod validation issues when present
    ...(err.issues && { issues: err.issues }),
  });
};
