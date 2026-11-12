import { Module } from '@nestjs/common';
import { ImageUploadService } from './image-upload.service';
import { UploadsController } from './uploads.controller';

// GEN-08: import this module wherever images are uploaded. Nest creates it once,
// so the serving route is registered only once no matter how many modules import it.
@Module({
  controllers: [UploadsController],
  providers: [ImageUploadService],
  exports: [ImageUploadService],
})
export class UploadsModule {}
