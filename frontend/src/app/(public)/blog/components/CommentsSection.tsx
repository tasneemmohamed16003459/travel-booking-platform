'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle, Pencil, Trash2, UserRound } from 'lucide-react';

import { api, ApiError } from '@/lib/api/client';
import { authApi } from '@/lib/api/auth';
import ReportButton from './ReportButton';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';

interface Comment {
  _id: string;
  body: string;
  author: {
    _id: string;
    name: string;
  };
  createdAt: string;
}

interface CommentsSectionProps {
  postId: string;
  initialComments: Comment[];
}

export default function CommentsSection({
  postId,
  initialComments,
}: CommentsSectionProps) {
  const router = useRouter();
  const { show } = useToast();

  const [comments, setComments] = useState(initialComments);
  const [userId, setUserId] = useState<string | null>(null);

  const [newComment, setNewComment] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState('');

  const [loading, setLoading] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    async function loadUser() {
      try {
        const user = await authApi.me();

        if (user) {
          setUserId(user.id);
        }
      } catch {
        setUserId(null);
      }
    }

    loadUser();
  }, []);

  useEffect(() => {
    let active = true;
    const syncComments = async () => {
      await Promise.resolve();
      if (active) setComments(initialComments);
    };
    void syncComments();
    return () => { active = false; };
  }, [initialComments]);

  function redirectToLogin() {
    router.push(`/login?returnUrl=${encodeURIComponent(`/blog/${postId}`)}`);
  }

  async function handleAddComment(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!userId) {
      redirectToLogin();
      return;
    }

    const body = newComment.trim();

    if (!body) {
      show('error', 'Please enter a comment.');
      return;
    }

    if (body.length > 500) {
      show('error', 'Comments cannot exceed 500 characters.');
      return;
    }

    setLoading(true);

    try {
      await api.post(`/api/posts/${postId}/comments`, { body });

      setNewComment('');

      show('success', 'Your comment was added successfully.');

      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        redirectToLogin();
        return;
      }

      show(
        'error',
        error instanceof Error
          ? error.message
          : 'Unable to add your comment.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleEditComment(commentId: string) {
    const body = editingBody.trim();

    if (!body) {
      show('error', 'Comment cannot be empty.');
      return;
    }

    if (body.length > 500) {
      show('error', 'Comments cannot exceed 500 characters.');
      return;
    }

    setLoading(true);

    try {
      await api.patch(`/api/comments/${commentId}`, { body });

      setComments((previous) =>
        previous.map((comment) =>
          comment._id === commentId
            ? { ...comment, body }
            : comment,
        ),
      );

      setEditingId(null);
      setEditingBody('');

      show('success', 'Comment updated successfully.');
    } catch (error) {
      show(
        'error',
        error instanceof Error
          ? error.message
          : 'Unable to update comment.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteComment() {
    if (!deleteId) return;

    setLoading(true);

    try {
      await api.delete(`/api/comments/${deleteId}`, {
        confirmed: true,
      });

      setComments((previous) =>
        previous.filter((comment) => comment._id !== deleteId),
      );

      setDeleteId(null);

      show('success', 'Comment deleted successfully.');

      router.refresh();
    } catch (error) {
      show(
        'error',
        error instanceof Error
          ? error.message
          : 'Unable to delete comment.',
      );
    } finally {
      setLoading(false);
    }
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center gap-2">
        <MessageCircle className="h-6 w-6 text-primary-700" />

        <h2 className="text-2xl font-bold text-text">
          Comments ({comments.length})
        </h2>
      </div>

      {/* Add Comment */}
      <Card className="p-5">
        <h3 className="mb-3 font-semibold text-text">
          Leave a Comment
        </h3>

        {userId ? (
          <form onSubmit={handleAddComment} className="space-y-3">
            <textarea
              value={newComment}
              onChange={(event) =>
                setNewComment(event.target.value)
              }
              placeholder="Share your thoughts..."
              maxLength={500}
              rows={4}
              className="w-full resize-none rounded-md border border-border-strong bg-white p-3 text-sm text-text outline-none focus:border-primary-500"
            />

            <div className="flex items-center justify-between">
              <span className="text-xs text-text-muted">
                {newComment.length}/500 characters
              </span>

              <Button
                type="submit"
                loading={loading}
                disabled={!newComment.trim()}
              >
                Post Comment
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-text-muted">
              Please log in to participate in the discussion.
            </p>

            <Button onClick={redirectToLogin}>
              Log in to Comment
            </Button>
          </div>
        )}
      </Card>

      {/* Comments List */}
      <div className="space-y-4">
        {comments.length === 0 ? (
          <Card className="p-8 text-center">
            <MessageCircle className="mx-auto mb-3 h-8 w-8 text-text-muted" />

            <p className="font-medium text-text">
              No comments yet
            </p>

            <p className="mt-1 text-sm text-text-muted">
              Be the first to share your thoughts!
            </p>
          </Card>
        ) : (
          comments.map((comment) => {
            const isOwner = userId === comment.author?._id;

            return (
              <Card key={comment._id} className="p-5">
                <div className="mb-4 flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                      <UserRound className="h-5 w-5 text-primary-700" />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-text">
                        {comment.author?.name || 'Anonymous'}
                      </p>

                      <p className="text-xs text-text-muted">
                        {formatDate(comment.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <ReportButton
                      contentType="Comment"
                      contentId={comment._id}
                    />

                    {isOwner && editingId !== comment._id && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(comment._id);
                            setEditingBody(comment.body);
                          }}
                          className="rounded-md p-2 text-text-muted hover:bg-primary-50 hover:text-primary-700"
                          aria-label="Edit comment"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteId(comment._id)}
                          className="rounded-md p-2 text-text-muted hover:bg-danger/10 hover:text-danger"
                          aria-label="Delete comment"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {editingId === comment._id ? (
                  <div className="space-y-3">
                    <textarea
                      value={editingBody}
                      onChange={(event) =>
                        setEditingBody(event.target.value)
                      }
                      maxLength={500}
                      rows={3}
                      className="w-full resize-none rounded-md border border-border-strong p-3 text-sm outline-none focus:border-primary-500"
                    />

                    <div className="flex justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditingId(null);
                          setEditingBody('');
                        }}
                        disabled={loading}
                      >
                        Cancel
                      </Button>

                      <Button
                        size="sm"
                        loading={loading}
                        onClick={() =>
                          handleEditComment(comment._id)
                        }
                      >
                        Save Changes
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap text-sm leading-7 text-text-muted">
                    {comment.body}
                  </p>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* Delete Confirmation */}
      <Modal
        open={!!deleteId}
        title="Delete Comment"
        description="Are you sure you want to delete this comment? This action cannot be undone."
        confirmLabel="Delete"
        danger
        loading={loading}
        onCancel={() => setDeleteId(null)}
        onConfirm={handleDeleteComment}
      />
    </section>
  );
}
