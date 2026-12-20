import type { UserRole } from "@solarflow/shared";

/** Claims embedded in both access and refresh JWTs. */
export interface JwtPayload {
  sub: string; // user id
  email: string;
  role: UserRole;
  companyId: string;
}

/** What the JWT strategy attaches to `request.user` for authenticated requests. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  companyId: string;
}
