import { api } from './client';
import type { CurrentUser } from '@/types/auth';

export const authApi = {
  me: () => api.get<CurrentUser | null>('/api/auth/me'),
  login: (email: string, password: string) =>
    api.post<{ message: string }>('/api/auth/login', { email, password }),
  logout: () => api.post<{ message: string }>('/api/auth/logout'),
  register: (payload: {
    name: string;
    email: string;
    password: string;
    consent: boolean;
  }) => api.post<{ message: string }>('/api/auth/register', payload),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    api.patch<{ message: string }>('/api/auth/change-password', payload),
  updateProfile: (payload: {
    name?: string;
    phone?: string;
    preferredCurrency?: string;
  }) => api.patch<CurrentUser>('/api/users/me', payload),
  deactivateAccount: () =>
    api.delete<{ message: string }>('/api/users/me'),
};