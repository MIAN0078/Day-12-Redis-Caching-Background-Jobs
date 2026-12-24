export interface AuthenticatedUser {
  id: string;
  sessionId: string;
  roles: string[];
  permissions: string[];
}
