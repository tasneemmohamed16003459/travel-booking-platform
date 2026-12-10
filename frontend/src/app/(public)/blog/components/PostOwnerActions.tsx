'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, X, Save } from 'lucide-react';

import { api } from '@/lib/api/client';
import { authApi } from '@/lib/api/auth';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';

interface PostOwnerActionsProps {
  postId: string;
  authorId: string;
  title: string;
  body: string;
}

export default function PostOwnerActions({
  postId,
  authorId,
  title,
  body,
}: PostOwnerActionsProps) {
  const router = useRouter();
  const { show } = useToast();

  const [userId, setUserId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [editedTitle, setEditedTitle] = useState(title);
  const [editedBody, setEditedBody] = useState(body);

  useEffect(() => {
    async function loadUser() {
      try {
        const user = await authApi.me();
        setUserId(user?.id ?? null);
      } catch {
        setUserId(null);
      }
    }

    loadUser();
  }, []);

  const isOwner = userId === authorId;

  if (!isOwner) return null;

  async function handleSave() {
    const cleanTitle = editedTitle.trim();
    const cleanBody = editedBody.trim();

    if (!cleanTitle || !cleanBody) {
      show('error', 'Title and content cannot be empty.');
      return;
    }

    setLoading(true);

    try {
      await api.patch(`/api/posts/${postId}`, {
        title: cleanTitle,
        body: cleanBody,
      });

      show('success', 'Post updated successfully.');
      setEditing(false);
      router.refresh();
    } catch (error) {
      show(
        'error',
        error instanceof Error
          ? error.message
          : 'Unable to update post.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    setLoading(true);

    try {
      await api.delete(`/api/posts/${postId}`, {
        confirmed: true,
      });

      show('success', 'Post deleted successfully.');
      router.push('/blog');
      router.refresh();
    } catch (error) {
      show(
        'error',
        error instanceof Error
          ? error.message
          : 'Unable to delete post.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="flex justify-end gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setEditing(true)}
        >
          <Pencil className="mr-2 h-4 w-4" />
          Edit Post
        </Button>

        <Button
          variant="danger"
          size="sm"
          onClick={() => setDeleteOpen(true)}
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Delete Post
        </Button>
      </div>

      {editing && (
        <Card className="space-y-4 p-5">
          <h2 className="text-lg font-semibold text-text">
            Edit Your Post
          </h2>

          <div className="space-y-2">
            <label className="text-sm font-medium text-text">
              Title
            </label>

            <input
              value={editedTitle}
              onChange={(event) =>
                setEditedTitle(event.target.value)
              }
              className="w-full rounded-md border border-border-strong p-3 text-sm outline-none focus:border-primary-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-text">
              Content
            </label>

            <textarea
              value={editedBody}
              onChange={(event) =>
                setEditedBody(event.target.value)
              }
              rows={8}
              className="w-full resize-y rounded-md border border-border-strong p-3 text-sm outline-none focus:border-primary-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setEditedTitle(title);
                setEditedBody(body);
                setEditing(false);
              }}
              disabled={loading}
            >
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>

            <Button
              onClick={handleSave}
              loading={loading}
            >
              <Save className="mr-2 h-4 w-4" />
              Save Changes
            </Button>
          </div>
        </Card>
      )}

      <Modal
        open={deleteOpen}
        title="Delete Post"
        description="Are you sure you want to delete this post? This action cannot be undone."
        confirmLabel="Delete"
        danger
        loading={loading}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </>
  );
}