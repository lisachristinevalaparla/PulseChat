/**
 * Parses comma-separated CLIENT_URL env var into an array of allowed origins.
 * Falls back to local dev & Capacitor WebView origins if unset.
 */
export function getAllowedOrigins() {
  const raw =
    process.env.CLIENT_URL ||
    'http://localhost:5173,capacitor://localhost,http://localhost,https://localhost';

  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function corsOriginChecker(origin, callback) {
  const allowed = getAllowedOrigins();
  // Allow requests with no Origin header (curl, mobile native, server-to-server)
  if (!origin || allowed.includes(origin)) {
    return callback(null, true);
  }
  return callback(new Error(`Origin ${origin} not allowed by CORS`));
}
