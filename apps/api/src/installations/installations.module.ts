import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { InstallationsController } from "./installations.controller";
import { InstallationsService } from "./installations.service";

@Module({
  imports: [ProjectsModule],
  controllers: [InstallationsController],
  providers: [InstallationsService],
})
export class InstallationsModule {}
