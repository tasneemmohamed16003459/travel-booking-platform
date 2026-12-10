'use client';
import { useAuth } from '@/hooks/useAuth';
import { blogApi } from '@/lib/api/blog';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';

interface PostImage {
  _id?: string;
  url: string;
}

interface PostImagesProps {
  postId: string;
  authorId: string;
  title: string;
  images: PostImage[];
  apiBase: string;
}



export default function PostImages({
  postId,
  authorId,
  title,
  images: initialImages,
  apiBase,
}: PostImagesProps) {
  const auth = useAuth();
  const { show } = useToast();

  const [images, setImages] = useState(initialImages);
const [deletingId, setDeletingId] = useState<string | null>(null);
// GEN-03: the image waiting for the remove confirmation, shown in the shared modal
const [confirming, setConfirming] = useState<PostImage | null>(null);
const [uploading, setUploading] = useState(false);
const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const syncImages = async () => {
      await Promise.resolve();
      if (active) setImages(initialImages);
    };
    void syncImages();
    return () => { active = false; };
}, [initialImages]);
  
  const isAuthor =
    auth.status === 'authenticated' &&
    auth.user.id === authorId;

  function getImageUrl(url: string) {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }

    return `${apiBase}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  function askRemove(image: PostImage) {
    if (!image._id) {
      show('error', 'Image ID is missing.');
      return;
    }
    setConfirming(image);
  }

  async function handleRemove(image: PostImage) {
    if (!image._id) return;
    setConfirming(null);
    setDeletingId(image._id);

    try {
      await blogApi.removeImage(postId, image._id);

      setImages((previous) =>
        previous.filter((item) => item._id !== image._id),
      );

      show('success', 'Image removed successfully.');
    } catch (error) {
      show(
        'error',
        error instanceof Error ? error.message : 'Could not remove image.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleUpload(
  event: React.ChangeEvent<HTMLInputElement>,
) {
  const files = Array.from(event.target.files ?? []);

  if (files.length === 0) return;

  if (images.length + files.length > 5) {
    show('error', 'You can upload a maximum of 5 images per post.');
    event.target.value = '';
    return;
  }

  for (const file of files) {
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      show('error', 'Only JPG and PNG images are allowed.');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      show('error', `${file.name} exceeds the 5 MB limit.`);
      event.target.value = '';
      return;
    }
  }

  setUploading(true);

  try {
    for (const file of files) {
      const result = await blogApi.uploadImage(postId, file);

      setImages((previous) => [...previous, result.image]);
    }

    show('success', 'Images uploaded successfully.');
  } catch (error) {
    show(
      'error',
      error instanceof Error ? error.message : 'Image upload failed.',
    );
  } finally {
    setUploading(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }
}

  function renderRemoveButton(image: PostImage) {
    if (!isAuthor) return null;

    return (
      <div className="absolute right-3 top-3">
        <Button
          type="button"
          variant="danger"
          size="sm"
          loading={deletingId === image._id}
          disabled={deletingId !== null}
          onClick={() => askRemove(image)}
        >
          <Trash2 size={15} />
          Remove
        </Button>
      </div>
    );
  }

  return (
  <div className="space-y-4">

    {isAuthor && (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-text">
          Post Images ({images.length}/5)
        </h2>

        {images.length < 5 && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png"
              multiple
              className="hidden"
              onChange={handleUpload}
            />

            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={uploading}
              disabled={uploading || deletingId !== null}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={16} />
              Upload Images
            </Button>
          </>
        )}
      </div>
    )}

            {/* Featured Image */}
      {images.length > 0 && (
        <div className="relative overflow-hidden rounded-xl bg-primary-50">
          <img
            src={getImageUrl(images[0].url)}
            alt={title}
            className="max-h-[500px] w-full object-cover"
          />

          {renderRemoveButton(images[0])}
        </div>
      )}

      {/* Additional Images */}
      {images.length > 1 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {images.slice(1).map((image, index) => (
            <div key={image._id || index} className="relative">
              <img
                src={getImageUrl(image.url)}
                alt={`${title} - Image ${index + 2}`}
                className="h-64 w-full rounded-xl object-cover"
              />

              {renderRemoveButton(image)}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={confirming !== null}
        danger
        title="Remove this image?"
        description="The image is removed from the post. This cannot be undone."
        confirmLabel="Remove image"
        cancelLabel="Keep image"
        onConfirm={() => confirming && handleRemove(confirming)}
        onCancel={() => setConfirming(null)}
      />
    </div>
  );
}
