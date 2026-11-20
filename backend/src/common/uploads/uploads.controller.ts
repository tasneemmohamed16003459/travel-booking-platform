import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { existsSync } from 'fs';
import { ImageUploadService } from './image-upload.service';

// GEN-08: "stored on the server and served by URL". Public, like any image on a website.
@ApiTags('Uploads')
@Controller('api/uploads')
export class UploadsController {
  constructor(private readonly uploads: ImageUploadService) {}

  @Get(':folder/:filename')
  @ApiOperation({ summary: 'Serve an uploaded image by URL (GEN-08)' })
  serve(@Param('folder') folder: string, @Param('filename') filename: string, @Res() res: Response) {
    const path = this.uploads.pathFor(folder, filename);
    if (!path || !existsSync(path)) throw new NotFoundException('Image not found');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(path);
  }
}
