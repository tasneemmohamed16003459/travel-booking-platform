# Image uploads (GEN-08)

Shared by every feature that accepts images. Rules: JPG or PNG only (checked by file
content, not just the extension), max 5 MB each, max 5 per post/activity/hotel,
1 logo per airline. Files are stored in `backend/uploads/<folder>/` (git-ignored) and
served publicly at `/api/uploads/<folder>/<filename>`.

## Use it in your module

```ts
// your.module.ts
imports: [UploadsModule]

// your.controller.ts
@Post(':id/images')
@ImageUpload('images', MAX_IMAGES_PER_ITEM)        // or ('logo', MAX_AIRLINE_LOGOS)
addImages(@Param('id') id: string, @UploadedFiles() files: UploadedImageFile[]) { ... }

// your.service.ts
constructor(private readonly uploads: ImageUploadService) {}

this.uploads.validate(files, post.images.length, MAX_IMAGES_PER_ITEM); // 400 if invalid
const saved = await this.uploads.saveAll(UploadFolder.POSTS, files);   // [{ url, originalName }]
post.images.push(...saved.map((s) => s.url));

// when an image or the whole item is deleted
await this.uploads.remove([url]);
```

Need a new folder? Add it to `UploadFolder` in `image-upload.constants.ts`.
