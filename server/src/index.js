import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import 'dotenv/config';

import { connectDB } from './lib/db.js';
import { initSocket } from './sockets/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { corsOriginChecker } from './utils/corsOrigins.js';

// --- Route imports ---
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import userRouter from './routes/user.js';
import conversationRouter from './routes/conversation.js';
import messageRouter from './routes/message.js';
import settingsRouter from './routes/settings.js';
import uploadRouter from './routes/upload.js';
import dashboardRouter from './routes/dashboard.js';

const app = express();
const httpServer = http.createServer(app);
const isTest = process.env.NODE_ENV === 'test';

// ── Trust Proxy for cross-origin HTTPS (Render / Vercel) ────────────────────
app.set('trust proxy', 1);

// ── Security & utility middleware ────────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: corsOriginChecker,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ── Rate limiters ────────────────────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  message: { success: false, message: 'Too many authentication attempts, please try again later.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);

// ── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', userRouter);
app.use('/api/conversations', conversationRouter);
app.use('/api/messages', messageRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/dashboard', dashboardRouter);

// ── Global error handler ─────────────────────────────────────────────────────
app.use(errorHandler);

// ── Start (skipped in unit/integration test mode) ────────────────────────────
const PORT = process.env.PORT || 5000;

if (!isTest) {
  connectDB().then(() => {
    httpServer.listen(PORT, () => {
      console.log(`🚀 Pulse server running on port ${PORT} [${process.env.NODE_ENV}]`);
    });

    initSocket(httpServer);
  });
}

export default app;
