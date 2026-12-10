'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { api, ApiError } from '@/lib/api/client';
import { authApi } from '@/lib/api/auth';

interface LikeButtonProps {
  postId: string;
  initialLikes: number;
  likes: string[];
}

export default function LikeButton({
  postId,
  initialLikes,
  likes,
}: LikeButtonProps) {
  const router = useRouter();
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(initialLikes);
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    async function checkUser() {
      try {
        const user = await authApi.me();

        if (user) {
          setAuthenticated(true);
          setLiked(likes.includes(user.id));
        }
      } catch {
        setAuthenticated(false);
      }
    }

    checkUser();
  }, [likes]);

  async function handleLike() {
    if (!authenticated) {
      router.push(`/login?returnUrl=${encodeURIComponent(`/blog/${postId}`)}`);
      return;
    }

    if (loading) return;

    setLoading(true);

    const previousLiked = liked;
    const previousCount = likesCount;

    setLiked(!previousLiked);
    setLikesCount(
      previousCount + (previousLiked ? -1 : 1),
    );

    try {
      if (previousLiked) {
        await api.delete(`/api/posts/${postId}/like`);
      } else {
        await api.post(`/api/posts/${postId}/like`);
      }
    } catch (error) {
      setLiked(previousLiked);
      setLikesCount(previousCount);

      if (error instanceof ApiError && error.status === 401) {
        router.push(`/login?returnUrl=${encodeURIComponent(`/blog/${postId}`)}`);
      } else {
        alert(
          error instanceof Error
            ? error.message
            : 'Unable to update your like. Please try again.',
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLike}
      disabled={loading}
      aria-label={liked ? 'Unlike post' : 'Like post'}
      aria-pressed={liked}
      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
        liked
          ? 'bg-danger/10 text-danger'
          : 'bg-surface-subtle text-text-muted hover:bg-danger/10 hover:text-danger'
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <Heart
        className={`h-5 w-5 ${
          liked ? 'fill-current' : ''
        }`}
      />

      {likesCount} {likesCount === 1 ? 'Like' : 'Likes'}
    </button>
  );
}
