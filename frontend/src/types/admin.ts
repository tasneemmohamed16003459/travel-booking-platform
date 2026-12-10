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

// ---------- Phase 3: bookings and moderation ----------

// ACC-17: GET /api/admin/bookings
export type BookingType = 'hotel' | 'flight';

export type BookingStatus = 'Pending Payment' | 'Confirmed' | 'Completed' | 'Cancelled' | 'Expired';

// One booking in the admin list. "details" differs for hotel and flight bookings.
export interface AdminBooking {
  type: BookingType;
  bookingId: string;
  reference: string;
  status: BookingStatus;
  user: { _id: string; name: string; email: string } | null;
  startDate: string;
  endDate: string;
  totalPrice: number;
  currency: string;
  createdAt: string;
  details: {
    // hotel bookings
    hotel?: { _id: string; name: string } | null;
    nights?: number;
    guests?: number;
    // flight bookings
    segments?: {
      airlineName?: string;
      flightNumber?: string;
      origin?: { iataCode: string; name?: string };
      destination?: { iataCode: string; name?: string };
    }[];
    passengers?: unknown[];
  };
}

// The bookings list also says which booking types are connected so far
export type AdminBookingsPage = Paginated<AdminBooking> & { availableTypes: BookingType[] };

// GEN-10: what users can report. The URL uses lowercase, the database uses capitals.
export type ContentType = 'Post' | 'Comment' | 'Review' | 'Itinerary';
export type ContentPathType = 'post' | 'comment' | 'review' | 'itinerary';

export type ReportStatus = 'Open' | 'Resolved';
export type ReportResolution = 'Dismissed' | 'Hidden' | 'Deleted';
export type ReportAction = 'dismiss' | 'hide' | 'delete';

// The reported item. Only some fields exist, depending on the type.
export interface ContentPreview {
  _id: string;
  title?: string; // post, itinerary
  body?: string; // post, comment
  comment?: string; // review
  rating?: number; // review
  isHidden?: boolean; // missing on old items means "not hidden"
  [key: string]: unknown;
}

export interface AdminReport {
  _id: string;
  contentType: ContentType;
  contentId: string;
  reason: string;
  reportedBy: { _id: string; name: string; email: string } | null;
  status: ReportStatus;
  resolution?: ReportResolution;
  adminNote?: string;
  createdAt: string;
  resolvedAt?: string;
  // null means the content was already deleted
  content?: ContentPreview | null;
}

// GET /api/admin/content/:type/:id
export interface AdminContentDetail {
  type: ContentType;
  content: ContentPreview;
  reports: AdminReport[];
}

// ---------- BON-01: GET /api/admin/analytics ----------

export interface AnalyticsNumbers {
  bookings: number; // Confirmed + Completed
  cancelledBookings: number;
  revenue: number; // price minus refunds, including money kept from cancellations
  keptFromCancellations: number;
  refunded: number;
}

export interface ProviderAnalytics extends AnalyticsNumbers {
  type: 'airline' | 'hotel';
  id: string;
  name: string;
}

export interface AdminAnalytics {
  currency: string;
  from: string | null;
  to: string | null;
  totals: AnalyticsNumbers;
  providers: ProviderAnalytics[]; // highest revenue first
}
