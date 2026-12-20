import { Module } from "@nestjs/common";
import { MaintenanceController } from "./maintenance.controller";
import { ComplaintsController } from "./complaints.controller";
import { MaintenanceService } from "./maintenance.service";

@Module({
  controllers: [MaintenanceController, ComplaintsController],
  providers: [MaintenanceService],
})
export class MaintenanceModule {}
