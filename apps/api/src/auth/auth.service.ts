import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService, type JwtSignOptions } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import { Prisma } from "@prisma/client";
import type { User } from "@prisma/client";
import type {
  AuthUser,
  AuthTokens,
  InvitePreview,
  LoginResponse,
  RegisterRequest,
  UserRole,
} from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import { UsersService } from "../users/users.service";
import type { JwtPayload } from "./auth.types";

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Verify credentials. Throws on bad email/password or inactive account. */
  private async validateCredentials(email: string, password: string): Promise<User> {
    const user = await this.users.findByEmail(email);
    // Always run a compare to keep timing roughly constant whether or not the
    // email exists, then reject with a single generic message.
    const hash = user?.passwordHash ?? "$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinv";
    const ok = await bcrypt.compare(password, hash);

    if (!user || !ok || user.status !== "ACTIVE") {
      throw new UnauthorizedException("Invalid email or password");
    }
    return user;
  }

  private async issueTokens(user: User): Promise<AuthTokens> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role as UserRole,
      companyId: user.companyId,
    };

    // `expiresIn` accepts a vercel/ms string (e.g. "15m", "7d"); the value comes
    // from validated env, so assert it to the branded option type.
    const accessTtl = this.config.getOrThrow<string>(
      "JWT_ACCESS_TTL",
    ) as JwtSignOptions["expiresIn"];
    const refreshTtl = this.config.getOrThrow<string>(
      "JWT_REFRESH_TTL",
    ) as JwtSignOptions["expiresIn"];

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
        expiresIn: accessTtl,
      }),
      this.jwt.signAsync(payload, {
        secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
        expiresIn: refreshTtl,
      }),
    ]);

    return { accessToken, refreshToken };
  }

  static toAuthUser(user: User): AuthUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as UserRole,
      companyId: user.companyId,
      status: user.status,
      lastActiveAt: user.lastActiveAt ? user.lastActiveAt.toISOString() : null,
    };
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    const user = await this.validateCredentials(email, password);
    const tokens = await this.issueTokens(user);
    const touched = await this.users.touchLastActive(user.id);
    return { ...tokens, user: AuthService.toAuthUser(touched) };
  }

  /**
   * Public tenant signup: create the Company and its first ADMIN user in one
   * transaction, then sign them in. Email uniqueness is global (User.email).
   */
  async register(dto: RegisterRequest): Promise<LoginResponse> {
    const passwordHash = await bcrypt.hash(dto.password, 10);
    let user: User;
    try {
      const company = await this.prisma.company.create({
        data: {
          name: dto.companyName,
          users: {
            create: {
              name: dto.name,
              email: dto.email,
              passwordHash,
              role: "ADMIN",
              status: "ACTIVE",
              lastActiveAt: new Date(),
            },
          },
        },
        include: { users: true },
      });
      user = company.users[0];
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new ConflictException("A user with this email already exists");
      }
      throw e;
    }
    const tokens = await this.issueTokens(user);
    return { ...tokens, user: AuthService.toAuthUser(user) };
  }

  /** Resolve a live (unaccepted, unexpired) invite by token, or 404. */
  private async findLiveInvite(token: string) {
    const invite = await this.prisma.invite.findUnique({
      where: { token },
      include: { company: { select: { name: true } } },
    });
    if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
      throw new NotFoundException("This invite link is invalid or has expired");
    }
    return invite;
  }

  async getInvitePreview(token: string): Promise<InvitePreview> {
    const invite = await this.findLiveInvite(token);
    return {
      companyName: invite.company.name,
      name: invite.name,
      email: invite.email,
      role: invite.role as UserRole,
    };
  }

  /** Create the invited user with their chosen password, burn the invite, sign in. */
  async acceptInvite(token: string, password: string): Promise<LoginResponse> {
    const invite = await this.findLiveInvite(token);
    const passwordHash = await bcrypt.hash(password, 10);
    let user: User;
    try {
      [user] = await this.prisma.$transaction([
        this.prisma.user.create({
          data: {
            companyId: invite.companyId,
            name: invite.name,
            email: invite.email,
            passwordHash,
            role: invite.role,
            status: "ACTIVE",
            lastActiveAt: new Date(),
          },
        }),
        this.prisma.invite.update({
          where: { id: invite.id },
          data: { acceptedAt: new Date() },
        }),
      ]);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new ConflictException("A user with this email already exists");
      }
      throw e;
    }
    const tokens = await this.issueTokens(user);
    return { ...tokens, user: AuthService.toAuthUser(user) };
  }

  /** Verify a refresh token and mint a fresh token pair (rotation). */
  async refresh(refreshToken: string): Promise<LoginResponse> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
      });
    } catch {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    const user = await this.users.findById(payload.sub);
    if (!user || user.status !== "ACTIVE") {
      throw new UnauthorizedException("Account is no longer active");
    }

    const tokens = await this.issueTokens(user);
    return { ...tokens, user: AuthService.toAuthUser(user) };
  }

  async me(userId: string): Promise<AuthUser> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedException();
    }
    return AuthService.toAuthUser(user);
  }
}
