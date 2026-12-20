import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import puppeteer, { type Browser } from "puppeteer";
import { PdfQueueService } from "./pdf-queue.service";

/**
 * Renders HTML → PDF with Puppeteer. Reuses one headless browser (lazy-launched)
 * and runs each render through the queue so jobs are serialized rather than
 * blocking the event loop or spawning many Chromium processes.
 */
@Injectable()
export class PdfService implements OnModuleDestroy {
  private browser: Browser | null = null;

  constructor(private readonly queue: PdfQueueService) {}

  private async getBrowser(): Promise<Browser> {
    if (this.browser?.connected) return this.browser;
    this.browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    return this.browser;
  }

  renderPdf(html: string): Promise<Buffer> {
    return this.queue.enqueue(async () => {
      const browser = await this.getBrowser();
      const page = await browser.newPage();
      try {
        await page.setContent(html, { waitUntil: "load" });
        const pdf = await page.pdf({
          format: "A4",
          printBackground: true,
          margin: { top: "16mm", bottom: "16mm", left: "14mm", right: "14mm" },
        });
        return Buffer.from(pdf);
      } finally {
        await page.close();
      }
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.browser?.close();
    this.browser = null;
  }
}
