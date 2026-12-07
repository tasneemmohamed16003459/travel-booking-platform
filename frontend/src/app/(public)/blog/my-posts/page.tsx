'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { blogApi, type BlogPost } from '@/lib/api/blog';
import { ApiError } from '@/lib/api/client';
import type { MyPostsResponse } from '@/lib/api/blog';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { ProtectedRoute } from '@/components/ui/ProtectedRoute';

export default function MyBlogPostsPage() {
  const [result, setResult] = useState<MyPostsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<BlogPost | null>(null);
  const [saving, setSaving] = useState(false);
  const { show } = useToast();

  const loadPosts = useCallback(async (pageNumber: number) => {
    setLoading(true);
    setError('');
    try {
      setResult(await blogApi.getMyPosts(pageNumber));
      setPage(pageNumber);
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : 'Could not load your posts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const startLoading = async () => {
      await Promise.resolve();
      if (active) void loadPosts(1);
    };
    void startLoading();
    return () => { active = false; };
  }, [loadPosts]);

  async function deletePost() {
    if (!deleting) return;
    setSaving(true);
    try {
      await blogApi.deletePost(deleting._id);
      show('success', 'Post deleted.');
      setDeleting(null);
      await loadPosts(page);
    } catch (deleteError) {
      show('error', deleteError instanceof Error ? deleteError.message : 'Could not delete this post.');
    } finally {
      setSaving(false);
    }
  }

  return <ProtectedRoute><>
    <section className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text">My blog posts</h1>
          <p className="mt-1 text-sm text-text-muted">Manage drafts and published stories.</p>
        </div>
        <Link href="/blog/new"><Button><Plus className="h-4 w-4" /> New post</Button></Link>
      </header>

      {loading ? (
        <div className="space-y-3" aria-label="Loading your posts">
          {[1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-lg bg-surface-muted" />)}
        </div>
      ) : error ? (
        <div role="alert" className="rounded-lg border border-danger/30 bg-surface p-6 text-center">
          <p className="mb-4 text-sm text-danger">{error}</p>
          <Button variant="secondary" onClick={() => void loadPosts(page)}>Try again</Button>
        </div>
      ) : result?.items.length ? (
        <>
          <ul className="space-y-3">
            {result.items.map((post) => (
              <li key={post._id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border-subtle bg-surface p-4">
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-semibold text-text">{post.title}</h2>
                    <Badge tone={post.status === 'Published' ? 'success' : 'warning'}>{post.status}</Badge>
                  </div>
                  <p className="line-clamp-2 text-sm text-text-muted">{post.body}</p>
                  <div className="mt-2 flex flex-wrap gap-2">{post.tags?.map((tag) => <Badge key={tag}>{tag}</Badge>)}</div>
                </div>
                <div className="flex items-center gap-2">
                  {post.status === 'Published' && <Link href={`/blog/${post._id}`} className="rounded px-3 py-2 text-sm text-primary-700 hover:bg-primary-50">View</Link>}
                  <Link href={`/blog/${post._id}/edit`} aria-label={`Edit ${post.title}`} className="inline-flex h-9 items-center gap-2 rounded border border-border px-3 text-sm text-text hover:bg-primary-50"><Pencil className="h-4 w-4" /> Edit</Link>
                  <Button variant="danger" size="sm" aria-label={`Delete ${post.title}`} onClick={() => setDeleting(post)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </li>
            ))}
          </ul>
          {result.totalPages > 1 && <div className="flex items-center justify-between"><Button variant="secondary" disabled={page <= 1} onClick={() => void loadPosts(page - 1)}>Previous</Button><span className="text-sm text-text-muted">Page {page} of {result.totalPages}</span><Button variant="secondary" disabled={page >= result.totalPages} onClick={() => void loadPosts(page + 1)}>Next</Button></div>}
        </>
      ) : (
        <EmptyState icon={FileText} title="No posts yet" description="Start a travel story and save it as a draft or publish it when ready." action={<Link href="/blog/new"><Button>Write your first post</Button></Link>} />
      )}

      <Modal open={Boolean(deleting)} title="Delete blog post" description={`Delete “${deleting?.title ?? ''}”? This action cannot be undone.`} confirmLabel="Delete post" danger loading={saving} onCancel={() => setDeleting(null)} onConfirm={deletePost} />
    </section>
  </></ProtectedRoute>;
}
