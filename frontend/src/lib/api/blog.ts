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
}

export const blogApi = {
  getMyPosts: () =>
    api.get<any>('/api/posts/mine'),

  createPost: (data: {
    title: string;
    body: string;
    tags: string[];
    status: 'Draft' | 'Published';
  }) =>
    api.post<BlogPost>('/api/posts', data),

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