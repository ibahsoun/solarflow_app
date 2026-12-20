import { Module } from "@nestjs/common";
import { SiteSurveysController } from "./site-surveys.controller";
import { SiteSurveysService } from "./site-surveys.service";

@Module({
  controllers: [SiteSurveysController],
  providers: [SiteSurveysService],
  exports: [SiteSurveysService],
})
export class SiteSurveysModule {}
