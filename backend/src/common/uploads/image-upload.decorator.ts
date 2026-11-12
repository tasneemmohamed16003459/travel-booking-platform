import { applyDecorators, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { MAX_IMAGE_BYTES } from './image-upload.constants';

// GEN-08: put this on any upload route. It reads up to `maxCount` files from the
// multipart field `field`, makes multer reject files over 5 MB (413) or too many
// files (400) before your code runs, and documents the file picker in Swagger.
// Then take the files with @UploadedFiles() files: UploadedImageFile[].
export function ImageUpload(field = 'images', maxCount = 5) {
  return applyDecorators(
    UseInterceptors(FilesInterceptor(field, maxCount, { limits: { fileSize: MAX_IMAGE_BYTES } })),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        properties: { [field]: { type: 'array', items: { type: 'string', format: 'binary' } } },
        required: [field],
      },
    }),
  );
}
