import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomBytes } from "node:crypto";
import type { Invite, User } from "@prisma/client";
import type { InviteDto, UserRole, UserSummaryDto, UserStatus } from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateInviteDto, UpdateUserAccessDto } from "./dto/user-access.dto";

type UserSummaryRow = Pick<User, "id" | "name" | "email" | "role" | "status" | "lastActiveAt">;

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private toInviteDto(inv: Invite): InviteDto {
    return {
      id: inv.id,
      name: inv.name,
      email: inv.email,
      role: inv.role as UserRole,
      expiresAt: inv.expiresAt.toISOString(),
      inviteUrl: `${this.config.getOrThrow<string>("WEB_ORIGIN")}/invite/${inv.token}`,
    };
  }

  private static toSummary(u: UserSummaryRow): UserSummaryDto {
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role as UserRole,
      status: u.status as UserStatus,
      lastActiveAt: u.lastActiveAt ? u.lastActiveAt.toISOString() : null,
    };
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** Company users for the access-control table + assignee pickers. */
  async listByCompany(companyId: string): Promise<UserSummaryDto[]> {
    const rows = await this.prisma.user.findMany({
      where: { companyId },
      select: { id: true, name: true, email: true, role: true, status: true, lastActiveAt: true },
      orderBy: { name: "asc" },
    });
    return rows.map(UsersService.toSummary);
  }

  /** Pending (unaccepted, unexpired) invites for the access-control panel. */
  async listInvites(companyId: string): Promise<InviteDto[]> {
    const rows = await this.prisma.invite.findMany({
      where: { companyId, acceptedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => this.toInviteDto(r));
  }

  /**
   * Issue a single-use invite link (valid 7 days). Re-inviting an email replaces
   * its pending invite so there's exactly one live link per person.
   */
  async createInvite(companyId: string, dto: CreateInviteDto): Promise<InviteDto> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (existing) throw new ConflictException("A user with this email already exists");

    const [, invite] = await this.prisma.$transaction([
      this.prisma.invite.deleteMany({ where: { companyId, email: dto.email, acceptedAt: null } }),
      this.prisma.invite.create({
        data: {
          companyId,
          name: dto.name,
          email: dto.email,
          role: dto.role,
          token: randomBytes(32).toString("base64url"),
          expiresAt: new Date(Date.now() + INVITE_TTL_MS),
        },
      }),
    ]);
    return this.toInviteDto(invite);
  }

  async revokeInvite(companyId: string, id: string): Promise<void> {
    const { count } = await this.prisma.invite.deleteMany({
      where: { id, companyId, acceptedAt: null },
    });
    if (count === 0) throw new NotFoundException("Invite not found");
  }

  async updateAccess(
    companyId: string,
    actingUserId: string,
    id: string,
    dto: UpdateUserAccessDto,
  ): Promise<UserSummaryDto> {
    const target = await this.prisma.user.findFirst({
      where: { id, companyId },
      select: { id: true },
    });
    if (!target) throw new NotFoundException("User not found");

    // Guard against an admin locking themselves out.
    if (id === actingUserId) {
      if (dto.status === "INACTIVE") {
        throw new BadRequestException("You cannot deactivate your own account");
      }
      if (dto.role && dto.role !== "ADMIN") {
        throw new BadRequestException("You cannot change your own role");
      }
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      select: { id: true, name: true, email: true, role: true, status: true, lastActiveAt: true },
    });
    return UsersService.toSummary(user);
  }

  /** Records activity (called on login/refresh). Non-blocking semantics are fine. */
  touchLastActive(id: string): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data: { lastActiveAt: new Date() },
    });
  }
}
