// Shapes of the admin API responses (backend: src/modules/admin).
// Keeping them in one file means every admin page agrees on the same data.

import type { UserRole } from './auth';

// GEN-05: every admin list endpoint returns this shape
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type AccountStatus = 'Active' | 'Suspended' | 'Deactivated';
export type ProviderType = 'Hotel' | 'Airline'; // as stored on a moderator
export type ProviderPathType = 'hotel' | 'airline'; // as used in URLs

// ACC-14: one row of GET /api/admin/accounts
export interface AdminAccount {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  isSuspended: boolean;
  isDeactivated?: boolean;
  mustChangePassword?: boolean;
  phone?: string;
  preferredCurrency?: string;
  providerType?: ProviderType;
  providerId?: string;
  createdAt: string;
  updatedAt: string;
}

// GET /api/admin/accounts/:id adds the provider a moderator manages
export interface AdminAccountDetail extends AdminAccount {
  provider: { type: ProviderType; _id: string; name: string } | null;
}

// ACC-15: one row of GET /api/admin/providers
export interface AdminProvider {
  type: ProviderPathType;
  _id: string;
  name: string;
  location: string | null;
  code: string | null;
  isActive: boolean;
  moderator: { _id: string; name: string; email: string; status: AccountStatus } | null;
}

// GEN-07: one row of GET /api/admin/audit-logs
export type AuditAction =
  | 'Create Moderator'
  | 'Reset Password'
  | 'Suspend Account'
  | 'Reactivate Account'
  | 'Deactivate Provider'
  | 'Reactivate Provider'
  | 'Dismiss Report'
  | 'Hide Content'
  | 'Unhide Content'
  | 'Delete Content';

export interface AuditLogEntry {
  _id: string;
  admin: { _id: string; name: string; email: string } | null;
  action: AuditAction;
  targetType: string;
  targetId: string;
  details?: string;
  createdAt: string;
}

// ACC-13: body of POST /api/admin/moderators
export interface CreateModeratorPayload {
  name: string;
  email: string;
  temporaryPassword: string;
  providerType: ProviderType;
  providerId: string;
}