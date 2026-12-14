import express from 'express';

const router = express.Router();

/**
 * GET /api/health
 * Public endpoint – used by uptime monitors and deploy checks.
 */
router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Pulse API is running 🟢',
    timestamp: new Date().toISOString(),
  });
});

export default router;
