import express from 'express';
import multer from 'multer';
import { uploadFile } from '../controllers/upload.controller.js';
import { protect } from '../middleware/auth.js';
import { createError } from '../utils/createError.js';

const router = express.Router();

const storage = multer.memoryStorage();

const ALLOWED_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'txt',
  'zip',
]);

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
]);

const fileFilter = (req, file, cb) => {
  const ext = file.originalname ? file.originalname.split('.').pop().toLowerCase() : '';
  const isExtAllowed = ALLOWED_EXTENSIONS.has(ext);
  const isMimeAllowed = ALLOWED_MIME_TYPES.has(file.mimetype);

  if (isExtAllowed && isMimeAllowed) {
    cb(null, true);
  } else {
    cb(
      createError(
        400,
        `Unsupported file type. Only images (jpg, png, webp, gif) and common documents (pdf, docx, xlsx, txt, zip) are allowed.`
      ),
      false
    );
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter,
});

// Protected upload route
router.post('/', protect, (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(createError(400, 'File size exceeds the 10MB limit'));
      }
      return next(createError(400, `Upload error: ${err.message}`));
    } else if (err) {
      return next(err);
    }
    uploadFile(req, res, next);
  });
});

export default router;
