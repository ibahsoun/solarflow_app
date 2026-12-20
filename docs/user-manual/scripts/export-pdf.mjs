import { createRequire } from "module";
const require = createRequire("/Users/dev_lap05/solarflow-app/apps/api/package.json");
const puppeteer = require("puppeteer");

const browser = await puppeteer.launch({ headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.goto("file:///Users/dev_lap05/solarflow-app/docs/user-manual/index.html", { waitUntil: "networkidle0" });
await page.pdf({
  path: "/Users/dev_lap05/solarflow-app/docs/SolarFlow-User-Manual.pdf",
  format: "A4",
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: "<span></span>",
  footerTemplate: `<div style="width:100%;font-size:8px;color:#8aa892;padding:0 14mm;display:flex;justify-content:space-between;font-family:Arial,sans-serif;">
      <span>SolarFlow — User Manual</span>
      <span><span class="pageNumber"></span> / <span class="totalPages"></span></span>
    </div>`,
  margin: { top: "14mm", bottom: "16mm", left: "0", right: "0" },
});
await browser.close();
console.log("PDF_DONE");
