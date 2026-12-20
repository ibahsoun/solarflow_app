import { Module } from "@nestjs/common";
import { QuotationsController } from "./quotations.controller";
import { QuotationsService } from "./quotations.service";
import { PdfService } from "./pdf/pdf.service";
import { PdfQueueService } from "./pdf/pdf-queue.service";

@Module({
  controllers: [QuotationsController],
  providers: [QuotationsService, PdfService, PdfQueueService],
})
export class QuotationsModule {}
