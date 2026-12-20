import { Controller, Get, UseGuards } from "@nestjs/common";
import type { DashboardOverviewDto } from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { DashboardService } from "./dashboard.service";

// All roles may load the dashboard; the service returns a LIMITED payload for
// Technicians (financials nulled/empty) per §8.
@Controller("dashboard")
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get("overview")
  overview(@CurrentUser() user: AuthenticatedUser): Promise<DashboardOverviewDto> {
    return this.dashboard.getOverview(user);
  }
}
