// cloudinaryHelper.ts
import type { UploadApiResponse, UploadApiErrorResponse } from 'cloudinary';
import { cloudinary } from '../cloudinaryConfig';

export const uploadBufferToCloudinary = (buffer: Buffer): Promise<UploadApiResponse> => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder: 'my_express_uploads' }, // Optional: organize your Cloudinary dashboard
      (error: UploadApiErrorResponse | undefined, result: UploadApiResponse | undefined) => {
        if (error) return reject(error);
        if (result) return resolve(result);
      }
    );
    
    // Write the buffer to the stream and end it
    uploadStream.end(buffer);
  });
};