'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { blogApi, type BlogPost } from '@/lib/api/blog';
import { ApiError } from '@/lib/api/client';
import { ItineraryPicker } from '@/components/blog/ItineraryPicker';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ProtectedRoute } from '@/components/ui/ProtectedRoute';

export default function EditBlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { show } = useToast();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tags, setTags] = useState('');
  const [status, setStatus] = useState<'Draft' | 'Published'>('Draft');
  const [itineraryId, setItineraryId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadPost = async () => {
      const firstPage = await blogApi.getMyPosts(1, 10);
      let loadedPost = firstPage.items.find((item) => item._id === slug);
      for (let pageNumber = 2; !loadedPost && pageNumber <= firstPage.totalPages; pageNumber++) {
        const result = await blogApi.getMyPosts(pageNumber, 10);
        loadedPost = result.items.find((item) => item._id === slug);
      }
      if (!loadedPost) throw new ApiError('Post not found.', 404);
      return loadedPost;
    };
    loadPost().then((loadedPost) => {
      if (!active) return;
      setPost(loadedPost);
      setTitle(loadedPost.title);
      setBody(loadedPost.body);
      setTags(loadedPost.tags.join(', '));
      setStatus(loadedPost.status);
      setItineraryId(loadedPost.itinerary ?? '');
    }).catch((loadError) => {
      if (!active) return;
      setError(loadError instanceof ApiError ? loadError.message : 'Could not load this post.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  async function savePost(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle || !cleanBody) {
      show('error', 'Enter a title and post content.');
      return;
    }
    const cleanTags = [...new Set(tags.split(',').map((tag) => tag.trim()).filter(Boolean))];
    if (cleanTags.length > 5 || cleanTags.some((tag) => tag.length > 30)) {
      show('error', 'Use up to 5 tags, each 30 characters or fewer.');
      return;
    }
    setSaving(true);
    try {
      await blogApi.updatePost(slug, { title: cleanTitle, body: cleanBody, tags: cleanTags, status });
      // BLG-13: only when it changed, so an itinerary that is no longer public does not block saving
      if (itineraryId !== (post?.itinerary ?? '')) {
        try {
          await blogApi.setItinerary(slug, itineraryId || null);
        } catch (attachError) {
          const reason = attachError instanceof Error ? attachError.message : 'Please try again.';
          show('error', `Post saved, but the itinerary was not updated. ${reason}`);
          return;
        }
      }
      show('success', 'Blog post updated.');
      router.push('/blog/my-posts');
    } catch (saveError) {
      show('error', saveError instanceof Error ? saveError.message : 'Could not save this post.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <ProtectedRoute><div className="mx-auto max-w-3xl space-y-4" aria-label="Loading post"><div className="h-9 w-48 animate-pulse rounded bg-surface-muted" /><div className="h-80 animate-pulse rounded-lg bg-surface-muted" /></div></ProtectedRoute>;
  if (error || !post) return <ProtectedRoute><div className="mx-auto max-w-3xl rounded-lg border border-danger/30 bg-surface p-6 text-center" role="alert"><p className="mb-4 text-sm text-danger">{error || 'Post not found.'}</p><Link href="/blog/my-posts"><Button variant="secondary">Back to my posts</Button></Link></div></ProtectedRoute>;

  return (
    <ProtectedRoute><div className="mx-auto max-w-3xl space-y-5">
      <Link href="/blog/my-posts" className="inline-flex items-center gap-2 text-sm text-primary-700"><ArrowLeft className="h-4 w-4" /> Back to my posts</Link>
      <form onSubmit={savePost} className="space-y-5 rounded-xl border border-border bg-surface p-5 shadow-card sm:p-7">
        <div><h1 className="text-2xl font-semibold text-text">Edit blog post</h1><p className="mt-1 text-sm text-text-muted">Update your story, tags, or publishing status.</p></div>
        <div><label htmlFor="edit-title" className="mb-2 block text-sm font-medium text-text">Title</label><input id="edit-title" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={160} className="w-full rounded-md border border-border p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" /></div>
        <div><label htmlFor="edit-body" className="mb-2 block text-sm font-medium text-text">Content</label><textarea id="edit-body" value={body} onChange={(event) => setBody(event.target.value)} required rows={12} className="w-full resize-y rounded-md border border-border p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" /></div>
        <div><label htmlFor="edit-tags" className="mb-2 block text-sm font-medium text-text">Tags</label><input id="edit-tags" value={tags} onChange={(event) => setTags(event.target.value)} placeholder="Travel, Egypt, Adventure" className="w-full rounded-md border border-border p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" /><p className="mt-1 text-xs text-text-muted">Separate tags with commas. Up to 5 tags.</p></div>
        <div><label htmlFor="edit-status" className="mb-2 block text-sm font-medium text-text">Status</label><select id="edit-status" value={status} onChange={(event) => setStatus(event.target.value as 'Draft' | 'Published')} className="w-full rounded-md border border-border p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><option value="Draft">Draft</option><option value="Published">Published</option></select></div>
        <ItineraryPicker value={itineraryId} onChange={setItineraryId} />
        <div className="flex flex-wrap justify-end gap-3"><Link href="/blog/my-posts"><Button type="button" variant="secondary">Cancel</Button></Link><Button type="submit" loading={saving}>Save changes</Button></div>
      </form>
    </div></ProtectedRoute>
  );
}
