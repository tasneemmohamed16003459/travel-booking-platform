import { randomUUID } from 'crypto';
import { diskStorage, type Options } from 'multer';
import { extname, join } from 'path';
import { mkdirSync } from 'fs';

const uploadDirectory = join(process.cwd(), 'uploads', 'posts');

const imageFileFilter: NonNullable<Options['fileFilter']> = (
  _req,
  file,
  callback,
) => {
  const allowedTypes = ['image/jpeg', 'image/png'];
  const allowedExtensions = ['.jpg', '.jpeg', '.png'];
  const extension = extname(file.originalname).toLowerCase();

  if (
    !allowedTypes.includes(file.mimetype) ||
    !allowedExtensions.includes(extension)
  ) {
    return callback(
  new Error('Only JPG and PNG images are allowed.'),
);
  }

  callback(null, true);
};

export const blogUploadConfig = {
  storage: diskStorage({
    destination: (_req, _file, callback) => {
      mkdirSync(uploadDirectory, { recursive: true });
      callback(null, uploadDirectory);
    },

    filename: (_req, file, callback) => {
      const extension = extname(file.originalname).toLowerCase();
      callback(null, `${randomUUID()}${extension}`);
  },
}),

  limits: {
    fileSize: 5 * 1024 * 1024,
  },

  fileFilter: imageFileFilter,
};