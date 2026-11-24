export type UserRole =
  | 'Registered User'
  | 'Admin'
  | 'Airline Moderator'
  | 'Hotel Moderator';

  export interface AuthMeResponse {
  user: {
    userId: string;
    email: string;
    role: UserRole;
  };
}

export interface CurrentUser {
  id: string;
  email: string;
  role: UserRole; }