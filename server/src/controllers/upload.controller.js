import { uploadBufferToCloudinary } from '../lib/cloudinary.js';
import { createError } from '../utils/createError.js';

/**
 * POST /api/upload
 * Handles protected upload of images and common documents up to 10MB.
 */
export const uploadFile = async (req, res, next) => {
  try {
    if (!req.file) {
      throw createError(400, 'No file uploaded');
    }

    const { originalname, mimetype, size, buffer } = req.file;
    const isImage = mimetype.startsWith('image/');
    const type = isImage ? 'image' : 'file';

    const cleanName = originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const publicId = `${Date.now()}_${cleanName.replace(/\.[^/.]+$/, '')}`;

    const uploadResult = await uploadBufferToCloudinary(buffer, {
      folder: 'pulse_uploads',
      resourceType: isImage ? 'image' : 'raw',
      publicId,
    });

    res.status(200).json({
      success: true,
      url: uploadResult.secure_url || uploadResult.url,
      type,
      name: originalname,
      originalName: originalname,
      size,
      format: uploadResult.format || mimetype.split('/')[1] || '',
    });
  } catch (err) {
    next(err);
  }
};
