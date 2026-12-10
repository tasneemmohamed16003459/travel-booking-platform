import { api } from './client';

export interface PostImage {
  _id: string;
  url: string;
}

// BLG-13
export interface AttachedItinerary {
  _id: string;
  title: string;
  countries: string[];
  startDate: string;
}

export interface BlogPost {
  _id: string;
  title: string;
  body: string;
  tags: string[];
  status: 'Draft' | 'Published';
  images: PostImage[];
  itinerary?: string | null; // id of the attached itinerary (BLG-13)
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

  // Unlike my-posts, this endpoint returns the attached itinerary's summary, not its id (BLG-13)
  getPost: (id: string) =>
    api.get<Omit<BlogPost, 'itinerary'> & { itinerary: AttachedItinerary | null }>(`/api/posts/${id}`),

  createPost: (data: {
    title: string;
    body: string;
    tags: string[];
    status: 'Draft' | 'Published';
  }) =>
    api.post<BlogPost>('/api/posts', data),

  updatePost: (id: string, data: Partial<Pick<BlogPost, 'title' | 'body' | 'tags' | 'status'>>) =>
    api.patch<BlogPost>(`/api/posts/${id}`, data),

  // BLG-13: null removes the attached itinerary
  setItinerary: (id: string, itineraryId: string | null) =>
    api.patch<unknown>(`/api/posts/${id}/itinerary`, { itineraryId }),

  getPublicItineraries: (authorId: string) =>
    api
      .get<{ publicItineraries: AttachedItinerary[] }>(`/api/authors/${authorId}`)
      .then((author) => author.publicItineraries),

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
