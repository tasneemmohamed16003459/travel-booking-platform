export type UserRole =
  | 'User'
  | 'Admin'
  | 'Airline Moderator'
  | 'Hotel Moderator';

export interface CurrentUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  preferredCurrency: string;
  role: UserRole;
  providerType?: 'hotel' | 'airline';
  providerId?: string;
  mustChangePassword?: boolean;
  createdAt: string;
}