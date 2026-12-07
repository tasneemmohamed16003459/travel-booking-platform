import { api } from './client';

export interface PostImage {
  _id: string;
  url: string;
}

export interface BlogPost {
  _id: string;
  title: string;
  body: string;
  tags: string[];
  status: 'Draft' | 'Published';
  images: PostImage[];
  createdAt: string;
  updatedAt?: string;
  likesCount?: number;
  commentsCount?: number;
}

export interface MyPostsResponse {
  items: BlogPost[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const blogApi = {
  getMyPosts: (page = 1, limit = 10) =>
    api.get<MyPostsResponse>('/api/posts/mine', { query: { page, limit } }),

  getPost: (id: string) => api.get<BlogPost>(`/api/posts/${id}`),

  createPost: (data: {
    title: string;
    body: string;
    tags: string[];
    status: 'Draft' | 'Published';
  }) =>
    api.post<BlogPost>('/api/posts', data),

  updatePost: (id: string, data: Partial<Pick<BlogPost, 'title' | 'body' | 'tags' | 'status'>>) =>
    api.patch<BlogPost>(`/api/posts/${id}`, data),

  deletePost: (id: string) =>
    api.delete<{ message: string }>(`/api/posts/${id}`, { confirmed: true }),

  uploadImage: async (postId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);

    const baseUrl =
      process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

    const response = await fetch(
      `${baseUrl}/api/posts/${postId}/images`,
      {
        method: 'POST',
        credentials: 'include',
        body: formData,
      },
    );

    const text = await response.text();

let data;

try {
  data = text ? JSON.parse(text) : null;
} catch {
  data = null;
}

if (!response.ok) {
  throw new Error(
    data?.message || 'Failed to upload image.',
  );
}

return data;
  },

  removeImage: (postId: string, imageId: string) =>
    api.delete(`/api/posts/${postId}/images/${imageId}`, {
      confirmed: true,
    }),
};
