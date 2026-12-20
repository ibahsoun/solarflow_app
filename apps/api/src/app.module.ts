import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "./prisma/prisma.module";
import { StorageModule } from "./storage/storage.module";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { ClientsModule } from "./clients/clients.module";
import { SiteSurveysModule } from "./site-surveys/site-surveys.module";
import { AiPlansModule } from "./ai-plans/ai-plans.module";
import { QuotationsModule } from "./quotations/quotations.module";
import { ProjectsModule } from "./projects/projects.module";
import { InstallationsModule } from "./installations/installations.module";
import { MaintenanceModule } from "./maintenance/maintenance.module";
import { InventoryModule } from "./inventory/inventory.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { CompanyModule } from "./company/company.module";
import { validateEnv } from "./config/env.validation";

/**
 * Root module. Domain modules (auth, users, clients, site-surveys, ai-plans,
 * quotations, projects, installations, maintenance, inventory, dashboard,
 * settings, storage, notifications) are registered here in later milestones.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      // `.env.local` (gitignored, never edited by milestone work) takes precedence
      // over `.env`. Put durable secrets — SUPABASE_*, JWT_*, AI keys — there so
      // they survive any tool that rewrites `.env`.
      envFilePath: [".env.local", ".env"],
    }),
    PrismaModule,
    StorageModule,
    UsersModule,
    AuthModule,
    ClientsModule,
    SiteSurveysModule,
    AiPlansModule,
    QuotationsModule,
    ProjectsModule,
    InstallationsModule,
    MaintenanceModule,
    InventoryModule,
    DashboardModule,
    CompanyModule,
  ],
})
export class AppModule {}
