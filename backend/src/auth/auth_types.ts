export type Role = 'admin' | 'user';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}
