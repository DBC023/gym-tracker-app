export type UserRole = 'admin' | 'coach' | 'athlete';

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface User {
  id: string;
  gym_id: string|null;
  coach_id: string | null;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
}

export interface Gym {
  id: string;
  name: string;
}

export interface CreateGymRequest {
  name: string;
}

export interface CreateCoachRequest {
  gym_id: string;
  email: string;
  password: string;
  full_name: string;
}

export interface CreateAthleteRequest {
  email: string;
  password: string;
  full_name: string;
}