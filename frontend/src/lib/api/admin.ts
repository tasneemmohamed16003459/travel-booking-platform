import { api } from './client';
import type {
  AccountStatus,
  AdminAccount,
  AdminAccountDetail,
  AdminAnalytics,
  AdminBookingsPage,
  AdminContentDetail,
  AdminProvider,
  AdminReport,
  AuditAction,
  AuditLogEntry,
  BookingStatus,
  BookingType,
  ContentPathType,
  ContentType,
  CreateModeratorPayload,
  Paginated,
  ProviderPathType,
  ReportAction,
  ReportStatus,
} from '@/types/admin';
import type { UserRole } from '@/types/auth';

// Every admin request in one place, so the pages only call short functions.
// The backend checks the Admin role on every one of these (401/403), whatever the page shows.
export const adminApi = {
  // ACC-14: paginated accounts, search by name or email, filter by role and status
  listAccounts: (query: {
    page?: number;
    search?: string;
    role?: UserRole | '';
    status?: AccountStatus | '';
  }) => api.get<Paginated<AdminAccount>>('/api/admin/accounts', { query }),

  // One account (with the provider a moderator manages)
  getAccount: (id: string) => api.get<AdminAccountDetail>(`/api/admin/accounts/${id}`),

  // ACC-13: returns the new moderator; the page shows the temporary password it sent
  createModerator: (payload: CreateModeratorPayload) =>
    api.post<{ message: string; moderator: AdminAccount }>('/api/admin/moderators', payload),

  // ACC-07a
  resetPassword: (id: string, temporaryPassword: string) =>
    api.post<{ message: string; user: AdminAccount }>(`/api/admin/users/${id}/reset-password`, {
      temporaryPassword,
    }),

  // ACC-15, ACC-16. Suspending needs confirmed: true (GEN-03), which the page sends
  // only after the admin clicks Confirm in the modal.
  suspendAccount: (id: string, reason?: string) =>
    api.patch<{ message: string; user: AdminAccount }>(`/api/admin/accounts/${id}/suspend`, {
      confirmed: true,
      reason: reason || undefined,
    }),

  reactivateAccount: (id: string, reason?: string) =>
    api.patch<{ message: string; user: AdminAccount }>(`/api/admin/accounts/${id}/reactivate`, {
      reason: reason || undefined,
    }),

  // ACC-15: hotels or airlines, including deactivated ones
  listProviders: (query: {
    type: ProviderPathType;
    page?: number;
    search?: string;
    status?: 'active' | 'inactive' | '';
  }) => api.get<Paginated<AdminProvider>>('/api/admin/providers', { query }),

  // ACC-15. Deactivating needs confirmed: true (GEN-03)
  deactivateProvider: (type: ProviderPathType, id: string, reason?: string) =>
    api.patch<{ message: string }>(`/api/admin/providers/${type}/${id}/deactivate`, {
      confirmed: true,
      reason: reason || undefined,
    }),

  reactivateProvider: (type: ProviderPathType, id: string, reason?: string) =>
    api.patch<{ message: string }>(`/api/admin/providers/${type}/${id}/reactivate`, {
      reason: reason || undefined,
    }),

  // GEN-07: newest first, filter by action and date range
  listAuditLogs: (query: { page?: number; action?: AuditAction | ''; from?: string; to?: string }) =>
    api.get<Paginated<AuditLogEntry>>('/api/admin/audit-logs', { query }),
  
  // ---------- Phase 3 ----------

  // ACC-17: hotel and flight bookings together, newest first
  listBookings: (query: {
    page?: number;
    type?: BookingType | '';
    status?: BookingStatus | '';
    from?: string;
    to?: string;
  }) => api.get<AdminBookingsPage>('/api/admin/bookings', { query }),

  // BON-01: bookings and revenue per provider; empty dates mean all time
  getAnalytics: (query: { from?: string; to?: string }) =>
    api.get<AdminAnalytics>('/api/admin/analytics', { query }),

  // GEN-10: reports (open ones by default) with a preview of the reported content
  listReports: (query: { page?: number; status?: ReportStatus; contentType?: ContentType | '' }) =>
    api.get<Paginated<AdminReport>>('/api/admin/reports', { query }),

  // GEN-10. Deleting needs confirmed: true (GEN-03), sent only after the modal's Confirm
  resolveReport: (id: string, action: ReportAction, note?: string) =>
    api.patch<{ message: string; report: AdminReport }>(`/api/admin/reports/${id}`, {
      action,
      confirmed: action === 'delete' ? true : undefined,
      note: note || undefined,
    }),

  // GEN-10: one item, including hidden ones, with its reports
  getContent: (type: ContentPathType, id: string) =>
    api.get<AdminContentDetail>(`/api/admin/content/${type}/${id}`),

  hideContent: (type: ContentPathType, id: string, reason?: string) =>
    api.patch<{ message: string }>(`/api/admin/content/${type}/${id}/hide`, {
      reason: reason || undefined,
    }),

  unhideContent: (type: ContentPathType, id: string, reason?: string) =>
    api.patch<{ message: string }>(`/api/admin/content/${type}/${id}/unhide`, {
      reason: reason || undefined,
    }),

  // GEN-03: confirmed: true, sent only after the modal's Confirm
  deleteContent: (type: ContentPathType, id: string) =>
    api.delete<{ message: string }>(`/api/admin/content/${type}/${id}`, { confirmed: true }),
};