import { v2 as cloudinary } from 'cloudinary';

// Configure Cloudinary from environment variables
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || '',
  api_key: process.env.CLOUDINARY_API_KEY || '',
  api_secret: process.env.CLOUDINARY_API_SECRET || '',
  secure: true,
});

/**
 * Uploads a buffer to Cloudinary using upload_stream.
 * If Cloudinary credentials are not present, returns a data URI so local testing works seamlessly.
 */
export const uploadBufferToCloudinary = (fileBuffer, { folder = 'pulse_uploads', resourceType = 'auto', publicId } = {}) => {
  const isCloudinaryConfigured = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );

  if (!isCloudinaryConfigured) {
    // Return data URL as mock/local fallback
    return new Promise((resolve) => {
      const mime = resourceType === 'image' ? 'image/png' : 'application/octet-stream';
      const base64 = fileBuffer.toString('base64');
      const dataUri = `data:${mime};base64,${base64}`;
      resolve({
        secure_url: dataUri,
        url: dataUri,
        public_id: publicId || `local_${Date.now()}`,
        format: 'buffer',
      });
    });
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        public_id: publicId,
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }
        resolve(result);
      }
    );

    uploadStream.end(fileBuffer);
  });
};

export default cloudinary;
