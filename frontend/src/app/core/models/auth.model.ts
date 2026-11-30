export type UserRole = 'admin' | 'coach' | 'athlete';

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface User {
  id: string;
  gym_id: string;
  coach_id: string | null;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
}