import { api } from './client';

export type Notification = {
  _id: string;
  type: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

export type NotificationsResponse = {
  notifications: Notification[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export const notificationsApi = {
  list: (page = 1, limit = 10) =>
    api.get<NotificationsResponse>('/api/notifications', {
      query: { page, limit },
    }),

  unreadCount: () =>
    api.get<{ unreadCount: number }>('/api/notifications/unread-count'),

  markAsRead: (id: string) =>
    api.patch<{ message: string; notification: Notification }>(
      `/api/notifications/${id}/read`,
    ),
};
