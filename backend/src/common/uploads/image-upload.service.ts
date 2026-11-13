import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import { join } from 'path';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  UPLOAD_ROOT,
  UPLOAD_URL_PREFIX,
  UploadFolder,
} from './image-upload.constants';

// The parts of a multer file we use (avoids needing @types/multer)
export interface UploadedImageFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface StoredImage {
  url: string;
  originalName: string;
}

// Only names WE generate are ever served or deleted: 32 hex chars + .jpg/.png.
// This blocks path tricks like "../../.env" in the URL.
export const STORED_IMAGE_NAME = /^[a-f0-9]{32}\.(jpg|png)$/;

// GEN-08: shared image upload for the whole platform.
//
// Usage in any module (see README.md next to this file):
//   1. imports: [UploadsModule]
//   2. on the route: @ImageUpload('images', MAX_IMAGES_PER_ITEM)
//   3. in the service: this.uploads.validate(files, alreadyStored, MAX_IMAGES_PER_ITEM)
//                      const saved = await this.uploads.saveAll(UploadFolder.POSTS, files)
//   4. store saved[i].url on your document; call remove([url]) when deleting
@Injectable()
export class ImageUploadService {
  private readonly logger = new Logger(ImageUploadService.name);

  // Throws a 400 if any file breaks the rules, BEFORE anything is written to disk.
  // alreadyStored = how many images the item has now; maxPerItem = its limit.
  validate(files: UploadedImageFile[], alreadyStored: number, maxPerItem: number): void {
    if (!files?.length) throw new BadRequestException('Send at least one image');
    if (alreadyStored + files.length > maxPerItem) {
      throw new BadRequestException(
        `At most ${maxPerItem} image(s) allowed (currently ${alreadyStored}, tried to add ${files.length})`,
      );
    }
    for (const file of files) {
      if (file.size > MAX_IMAGE_BYTES) {
        throw new BadRequestException(`${file.originalname} is larger than 5 MB`);
      }
      // Check the REAL file content, not just the type the client claims
      if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype) || !this.detectExtension(file.buffer)) {
        throw new BadRequestException(`${file.originalname} is not a JPG or PNG image`);
      }
    }
  }

  async saveAll(folder: UploadFolder, files: UploadedImageFile[]): Promise<StoredImage[]> {
    const saved: StoredImage[] = [];
    try {
      for (const file of files) saved.push(await this.save(folder, file));
      return saved;
    } catch (error) {
      await this.remove(saved.map((image) => image.url)); // all or nothing
      throw error;
    }
  }

  async save(folder: UploadFolder, file: UploadedImageFile): Promise<StoredImage> {
    const extension = this.detectExtension(file.buffer);
    if (!extension) throw new BadRequestException(`${file.originalname} is not a JPG or PNG image`);
    await fs.mkdir(this.directory(folder), { recursive: true });
    const filename = `${randomBytes(16).toString('hex')}.${extension}`;
    await fs.writeFile(join(this.directory(folder), filename), file.buffer);
    return { url: `${UPLOAD_URL_PREFIX}/${folder}/${filename}`, originalName: file.originalname };
  }

  // Physically copies a stored image (e.g. when cloning an itinerary, ITN-21) so the
  // copy stays valid even if the original is deleted. Returns null if it can't.
  async copy(url: string): Promise<string | null> {
    const parsed = this.parseUrl(url);
    if (!parsed) return null;
    const extension = parsed.filename.split('.').pop();
    const filename = `${randomBytes(16).toString('hex')}.${extension}`;
    try {
      await fs.copyFile(
        join(this.directory(parsed.folder), parsed.filename),
        join(this.directory(parsed.folder), filename),
      );
      return `${UPLOAD_URL_PREFIX}/${parsed.folder}/${filename}`;
    } catch {
      this.logger.warn(`Could not copy image ${url}`);
      return null;
    }
  }

  // Best effort: a missing file must never make a delete request fail
  async remove(urls: string[]): Promise<void> {
    await Promise.all(
      urls.map(async (url) => {
        const parsed = this.parseUrl(url);
        if (!parsed) return;
        await fs.unlink(join(this.directory(parsed.folder), parsed.filename)).catch(() => undefined);
      }),
    );
  }

  // Absolute path of a stored image, or null if the folder/name is not one we created
  pathFor(folder: string, filename: string): string | null {
    if (!this.isFolder(folder) || !STORED_IMAGE_NAME.test(filename)) return null;
    return join(this.directory(folder), filename);
  }

  private directory(folder: UploadFolder): string {
    return join(process.cwd(), UPLOAD_ROOT, folder);
  }

  private parseUrl(url: string): { folder: UploadFolder; filename: string } | null {
    const [folder, filename] = (url ?? '').replace(`${UPLOAD_URL_PREFIX}/`, '').split('/');
    if (!this.isFolder(folder) || !STORED_IMAGE_NAME.test(filename ?? '')) return null;
    return { folder, filename };
  }

  private isFolder(folder: string): folder is UploadFolder {
    return (Object.values(UploadFolder) as string[]).includes(folder);
  }

  // JPG files start with FF D8 FF, PNG files with 89 50 4E 47 ("magic numbers")
  private detectExtension(buffer: Buffer): 'jpg' | 'png' | null {
    if (!buffer || buffer.length < 4) return null;
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png';
    return null;
  }
}
