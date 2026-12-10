import { api, ApiError } from './client';
import type { AuthMeResponse, CurrentUser } from '@/types/auth';

export const authApi = {
  me: async (): Promise<CurrentUser | null> => {
    try {
      const res = await api.get<AuthMeResponse>('/api/auth/me');
      if (!res || !res.user) return null;
      
      return {
        id: res.user.userId,
        email: res.user.email,
        role: res.user.role,
      };
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  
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
  
  // ACC-09: the saved profile values, to fill the profile form
  getProfile: () =>
    api.get<{ name?: string; phone?: string; preferredCurrency?: string }>('/api/users/me'),

  updateProfile: (payload: {
    name?: string;
    phone?: string;
    preferredCurrency?: string;
  }) => api.patch<CurrentUser>('/api/users/me', payload),
  
  deactivateAccount: () =>
    api.delete<{ message: string }>('/api/users/me'),
};
