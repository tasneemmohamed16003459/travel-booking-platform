'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, X, Upload } from 'lucide-react';
import { blogApi } from '@/lib/api/blog';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ItineraryPicker } from './ItineraryPicker';

const MAX_IMAGES = 5;
const MAX_SIZE = 5 * 1024 * 1024;

export function BlogPostEditor() {
  const { show } = useToast();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tags, setTags] = useState('');
  const [status, setStatus] = useState<'Draft' | 'Published'>('Draft');
  const [itineraryId, setItineraryId] = useState('');

  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  function handleFileSelection(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const selectedFiles = Array.from(event.target.files ?? []);

    const remainingSlots = MAX_IMAGES - files.length;

    if (selectedFiles.length > remainingSlots) {
      show('error', `You can upload a maximum of ${MAX_IMAGES} images.`);
    }

    const validFiles = selectedFiles
      .slice(0, remainingSlots)
      .filter((file) => {
        const validType = ['image/jpeg', 'image/png'].includes(file.type);

        if (!validType) {
          show('error', `${file.name}: Only JPG and PNG are allowed.`);
          return false;
        }

        if (file.size > MAX_SIZE) {
          show('error', `${file.name}: Maximum image size is 5 MB.`);
          return false;
        }

        return true;
      });

    setFiles((previous) => [...previous, ...validFiles]);

    setPreviews((previous) => [
      ...previous,
      ...validFiles.map((file) => URL.createObjectURL(file)),
    ]);

    event.target.value = '';
  }

  function removeSelectedImage(index: number) {
    URL.revokeObjectURL(previews[index]);

    setFiles((previous) => previous.filter((_, i) => i !== index));
    setPreviews((previous) => previous.filter((_, i) => i !== index));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!title.trim() || !body.trim()) {
      show('error', 'Please enter a title and post content.');
      return;
    }

    const postTags = [...new Set(
      tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    )];
    if (postTags.length > 5 || postTags.some((tag) => tag.length > 30)) {
      show('error', 'Use up to 5 tags, each 30 characters or fewer.');
      return;
    }

    setSaving(true);

    try {
      // First create the post.
      const post = await blogApi.createPost({
        title: title.trim(),
        body: body.trim(),
        tags: postTags,
        status,
      });

      // Then upload its selected images.
      let failedUploads = 0;

      for (const file of files) {
        try {
          await blogApi.uploadImage(post._id, file);
        } catch {
          failedUploads++;
        }
      }

      // BLG-13: the post must exist before an itinerary can be attached to it.
      let itineraryFailed = false;
      if (itineraryId) {
        try {
          await blogApi.setItinerary(post._id, itineraryId);
        } catch {
          itineraryFailed = true;
        }
      }

      if (itineraryFailed) {
        show(
          'error',
          'Post created, but the itinerary could not be attached. Edit the post to try again.',
        );
      }
      if (failedUploads > 0) {
        show(
          'error',
          `Post created, but ${failedUploads} image(s) failed to upload.`,
        );
      } else if (!itineraryFailed) {
        show('success', 'Blog post created successfully!');
      }

      setTitle('');
      setBody('');
      setTags('');
      setStatus('Draft');
      setItineraryId('');

      previews.forEach((preview) => URL.revokeObjectURL(preview));

      setFiles([]);
      setPreviews([]);
      router.push('/blog/my-posts');
    } catch (error: unknown) {
      show('error', error instanceof Error ? error.message : 'Could not create the post.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-3xl space-y-6 rounded-xl border border-border bg-surface p-6 shadow-card"
    >
      <div>
        <h2 className="text-2xl font-semibold text-text">
          Create a blog post
        </h2>

        <p className="mt-1 text-sm text-text-muted">
          Share your travel experiences with other travelers.
        </p>
      </div>

      <div>
          <label htmlFor="post-title" className="mb-2 block text-sm font-medium">
          Post title
        </label>

        <input
          value={title}
          id="post-title"
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Enter your post title"
          className="w-full rounded-md border border-border-strong p-3"
          required
        />
      </div>

      <div>
          <label htmlFor="post-content" className="mb-2 block text-sm font-medium">
          Post content
        </label>

        <textarea
          value={body}
          id="post-content"
          onChange={(event) => setBody(event.target.value)}
          placeholder="Write about your travel experience..."
          rows={7}
          className="w-full resize-y rounded-md border border-border-strong p-3"
          required
        />
      </div>

      <div>
          <label htmlFor="post-tags" className="mb-2 block text-sm font-medium">
          Tags
        </label>

        <input
          value={tags}
          id="post-tags"
          onChange={(event) => setTags(event.target.value)}
          placeholder="Travel, Egypt, Adventure"
          className="w-full rounded-md border border-border-strong p-3"
        />

        <p className="mt-1 text-xs text-text-muted">
          Separate tags with commas. Maximum 5 tags.
        </p>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          Post status
        </label>

        <select
          aria-label="Post status"
          value={status}
          onChange={(event) =>
            setStatus(event.target.value as 'Draft' | 'Published')
          }
          className="w-full rounded-md border border-border-strong p-3"
        >
          <option value="Draft">Save as draft</option>
          <option value="Published">Publish post</option>
        </select>
      </div>

      <ItineraryPicker value={itineraryId} onChange={setItineraryId} />

      <div>
        <div className="mb-3 flex items-center justify-between">
          <label htmlFor="post-images" className="text-sm font-medium">
            Post images ({files.length}/{MAX_IMAGES})
          </label>
        </div>

        <input
          ref={fileInputRef}
          id="post-images"
          type="file"
          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
          multiple
          hidden
          onChange={handleFileSelection}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={files.length >= MAX_IMAGES}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border-strong p-8 text-primary-600 transition hover:bg-primary-50 disabled:opacity-50"
        >
          <ImagePlus size={32} />

          <span className="font-medium">
            Choose images
          </span>

          <span className="text-xs text-text-muted">
            JPG or PNG · Maximum 5 MB each
          </span>
        </button>

        {previews.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {previews.map((preview, index) => (
              <div key={preview} className="relative">
                <img
                  src={preview}
                  alt={`Selected image ${index + 1}`}
                  className="h-36 w-full rounded-lg border border-border object-cover"
                />

                <button
                  type="button"
                  onClick={() => removeSelectedImage(index)}
                  className="absolute right-2 top-2 rounded-full bg-white p-1 text-danger shadow"
                  aria-label="Remove selected image"
                >
                  <X size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          <Upload size={16} />
          Create post
        </Button>
      </div>
    </form>
  );
}
