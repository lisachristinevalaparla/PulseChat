import express from 'express';
import multer from 'multer';
import {
  getUsers,
  getUserById,
  getUserByUsername,
  getSharedMedia,
  searchUsers,
  updateProfile,
  uploadBanner,
} from '../controllers/user.controller.js';
import { deleteAccount } from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.js';
import { createError } from '../utils/createError.js';

const router = express.Router();

router.use(protect); // all user routes require authentication

// ── Banner upload (multer image-only, 5MB) ───────────────────────────────────
const bannerStorage = multer.memoryStorage();
const BANNER_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const bannerFileFilter = (req, file, cb) => {
  if (BANNER_MIME_TYPES.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(createError(400, 'Only image files (jpg, png, webp, gif) are allowed for banners'), false);
  }
};

const bannerUpload = multer({
  storage: bannerStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB for banners
  fileFilter: bannerFileFilter,
});

// ── Account deletion ─────────────────────────────────────────────────────────
router.delete('/me', deleteAccount);

// ── Profile update ───────────────────────────────────────────────────────────
router.patch('/profile', updateProfile);

// ── Banner upload ────────────────────────────────────────────────────────────
router.post('/banner', (req, res, next) => {
  bannerUpload.single('banner')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(createError(400, 'Banner image must be under 5MB'));
      }
      return next(createError(400, `Upload error: ${err.message}`));
    } else if (err) {
      return next(err);
    }
    uploadBanner(req, res, next);
  });
});

// ── Public profile by username ───────────────────────────────────────────────
// MUST be before /:id to avoid "by-username" being matched as an id
router.get('/by-username/:username/media', getSharedMedia);
router.get('/by-username/:username', getUserByUsername);

// ── List and search ──────────────────────────────────────────────────────────
// /search must be defined before /:id to prevent routing conflict
router.get('/search', searchUsers);
router.get('/', getUsers);
router.get('/:id', getUserById);

export default router;
