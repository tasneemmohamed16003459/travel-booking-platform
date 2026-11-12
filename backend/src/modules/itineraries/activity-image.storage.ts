import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import { join } from 'path';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  IMAGE_UPLOAD_DIR,
  IMAGE_URL_PREFIX,
  MAX_IMAGE_BYTES,
} from './itinerary.constants';

// The parts of a multer file we use (avoids needing @types/multer)
export interface UploadedImageFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

// Only names WE generated are ever served or deleted: 32 hex chars + .jpg/.png.
// This blocks path tricks like "../../.env" in GET /api/itineraries/images/:filename.
export const STORED_IMAGE_NAME = /^[a-f0-9]{32}\.(jpg|png)$/;

// GEN-08 / ITN-12: stores activity images on the server's disk and serves them by URL.
@Injectable()
export class ActivityImageStorage {
  private readonly logger = new Logger(ActivityImageStorage.name);

  get directory(): string {
    return join(process.cwd(), IMAGE_UPLOAD_DIR);
  }

  // Throws if any file breaks the rules, BEFORE anything is written
  validate(files: UploadedImageFile[]): void {
    if (!files?.length) throw new BadRequestException('Send at least one image in the "images" field');
    for (const file of files) {
      if (file.size > MAX_IMAGE_BYTES) {
        throw new BadRequestException(`${file.originalname} is larger than 5 MB`);
      }
      // Check the real file content, not just the type the client claims
      if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype) || !this.detectExtension(file.buffer)) {
        throw new BadRequestException(`${file.originalname} is not a JPG or PNG image`);
      }
    }
  }

  // Returns the URL the image is served from
  async save(file: UploadedImageFile): Promise<{ url: string; originalName: string }> {
    await fs.mkdir(this.directory, { recursive: true });
    const filename = `${randomBytes(16).toString('hex')}.${this.detectExtension(file.buffer)}`;
    await fs.writeFile(join(this.directory, filename), file.buffer);
    return { url: `${IMAGE_URL_PREFIX}/${filename}`, originalName: file.originalname };
  }

  // Used by clone (ITN-21) so the copy owns its own files and stays independent
  async copy(url: string): Promise<string | null> {
    const source = this.filenameFromUrl(url);
    if (!source) return null;
    const filename = `${randomBytes(16).toString('hex')}.${source.split('.').pop()}`;
    try {
      await fs.copyFile(join(this.directory, source), join(this.directory, filename));
      return `${IMAGE_URL_PREFIX}/${filename}`;
    } catch {
      this.logger.warn(`Could not copy image ${source}; it is skipped in the clone`);
      return null;
    }
  }

  // Best effort: a missing file must never make a delete request fail
  async remove(urls: string[]): Promise<void> {
    await Promise.all(
      urls.map(async (url) => {
        const filename = this.filenameFromUrl(url);
        if (!filename) return;
        await fs.unlink(join(this.directory, filename)).catch(() => undefined);
      }),
    );
  }

  pathFor(filename: string): string | null {
    return STORED_IMAGE_NAME.test(filename) ? join(this.directory, filename) : null;
  }

  private filenameFromUrl(url: string): string | null {
    const filename = url?.split('/').pop() ?? '';
    return STORED_IMAGE_NAME.test(filename) ? filename : null;
  }

  // JPG files start with FF D8 FF, PNG files with 89 50 4E 47 ("magic numbers")
  private detectExtension(buffer: Buffer): 'jpg' | 'png' | null {
    if (!buffer || buffer.length < 4) return null;
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png';
    return null;
  }
}
