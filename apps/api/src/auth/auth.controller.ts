import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { AuthUser, InvitePreview, LoginResponse } from "@solarflow/shared";
import { AuthService } from "./auth.service";
import { AcceptInviteDto } from "./dto/accept-invite.dto";
import { LoginDto } from "./dto/login.dto";
import { RefreshDto } from "./dto/refresh.dto";
import { RegisterDto } from "./dto/register.dto";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { CurrentUser } from "./decorators/current-user.decorator";
import type { AuthenticatedUser } from "./auth.types";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("login")
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<LoginResponse> {
    return this.auth.login(dto.email, dto.password);
  }

  /** Public tenant signup — creates a Company + first ADMIN and signs them in. */
  @Post("register")
  register(@Body() dto: RegisterDto): Promise<LoginResponse> {
    return this.auth.register(dto);
  }

  /** Invite acceptance (public): preview the invite, then set a password to join. */
  @Get("invite/:token")
  invitePreview(@Param("token") token: string): Promise<InvitePreview> {
    return this.auth.getInvitePreview(token);
  }

  @Post("invite/:token/accept")
  acceptInvite(
    @Param("token") token: string,
    @Body() dto: AcceptInviteDto,
  ): Promise<LoginResponse> {
    return this.auth.acceptInvite(token, dto.password);
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshDto): Promise<LoginResponse> {
    return this.auth.refresh(dto.refreshToken);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser): Promise<AuthUser> {
    return this.auth.me(user.id);
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  logout(): { success: true } {
    // Tokens are stateless JWTs, so logout is completed client-side by discarding
    // them.
    // TODO: refresh-token revocation (needs a RefreshToken table) — revisit before launch.
    return { success: true };
  }
}
