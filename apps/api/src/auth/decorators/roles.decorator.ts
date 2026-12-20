import { SetMetadata } from "@nestjs/common";
import type { UserRole } from "@solarflow/shared";

export const ROLES_KEY = "roles";

/**
 * Restrict a route (or controller) to one or more roles. Enforced by RolesGuard.
 * Usage: `@Roles("ADMIN")` or `@Roles("ADMIN", "SALES")`.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
