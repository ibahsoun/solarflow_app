import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import type { UserRole } from "@solarflow/shared";
import { RolesGuard } from "./roles.guard";

function context(user: { role: UserRole } | undefined): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

function guardRequiring(required: UserRole[] | undefined): RolesGuard {
  const reflector = { getAllAndOverride: () => required } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe("RolesGuard", () => {
  it("allows any authenticated user when no @Roles metadata is set", () => {
    expect(guardRequiring(undefined).canActivate(context({ role: "TECHNICIAN" }))).toBe(true);
    expect(guardRequiring([]).canActivate(context({ role: "SALES" }))).toBe(true);
  });

  it("allows when the user's role is in the required set", () => {
    expect(guardRequiring(["ADMIN", "SALES"]).canActivate(context({ role: "SALES" }))).toBe(true);
  });

  it("forbids when the user's role is not in the required set", () => {
    expect(() => guardRequiring(["ADMIN"]).canActivate(context({ role: "TECHNICIAN" }))).toThrow(
      ForbiddenException,
    );
  });

  it("forbids when there is no authenticated user", () => {
    expect(() => guardRequiring(["ADMIN"]).canActivate(context(undefined))).toThrow(
      ForbiddenException,
    );
  });
});
