/* Screenshot capture for the SolarFlow user manual. */
import { createRequire } from "module";
import fs from "fs";
import path from "path";

const require = createRequire("/Users/dev_lap05/solarflow-app/apps/api/package.json");
const puppeteer = require("puppeteer");

const WEB = "http://localhost:5173";
const API = "http://localhost:3011";
const OUT = new URL("../images", import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

const EMAIL = "admin@solarflow.dev";
const PASSWORD = "Admin123!";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function apiGet(token, p) {
  const res = await fetch(API + p, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`GET ${p} -> ${res.status}`);
  return res.json();
}

async function shot(page, name, opts = {}) {
  await sleep(opts.settle ?? 1200);
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: opts.fullPage ?? false });
  console.log("SHOT", name);
}

async function goAndShot(page, route, name, opts = {}) {
  await page.goto(WEB + route, { waitUntil: "networkidle2", timeout: 45000 }).catch((e) => console.log("nav warn", route, e.message));
  await shot(page, name, opts);
}

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });

// ── Login page + perform login through the real UI ──────────────────────────
await page.goto(WEB + "/login", { waitUntil: "networkidle2", timeout: 60000 });
await page.waitForSelector('input[type="email"]', { timeout: 30000 });
await page.type('input[type="email"]', EMAIL, { delay: 15 });
await page.type('input[type="password"]', PASSWORD, { delay: 15 });
await shot(page, "01-login", { settle: 400 });
await Promise.all([
  page.waitForNavigation({ waitUntil: "networkidle2", timeout: 45000 }).catch(() => {}),
  page.click('button[type="submit"]'),
]);
await sleep(1500);
console.log("after login url:", page.url());
if (page.url().includes("/login")) {
  console.error("LOGIN FAILED — still on /login");
  await page.screenshot({ path: path.join(OUT, "login-failed.png") });
  await browser.close();
  process.exit(1);
}

// Grab the access token the SPA stored, for API-side ID discovery.
const token = await page.evaluate(
  () => window.localStorage.getItem("solarflow.accessToken") ?? window.sessionStorage.getItem("solarflow.accessToken")
);
if (!token) console.error("WARN: no access token found in storage");

// ── Discover record IDs for detail pages ─────────────────────────────────────
let clientEditId = null, clientPlansId = null, quotationId = null, installProjectId = null;
try {
  const clientsRes = await apiGet(token, "/clients?pageSize=50");
  const clients = clientsRes.items ?? clientsRes.data ?? clientsRes;
  console.log("clients:", Array.isArray(clients) ? clients.length : JSON.stringify(clientsRes).slice(0, 200));
  if (Array.isArray(clients) && clients.length) {
    clientEditId = clients[0].id;
    const withPlan = clients.find((c) => ["PLAN_GENERATED", "QUOTED", "APPROVED", "SCHEDULED", "INSTALLED", "MAINTENANCE"].includes(c.status));
    clientPlansId = (withPlan ?? clients[0]).id;
  }
} catch (e) { console.error("clients discovery failed:", e.message); }
try {
  const qRes = await apiGet(token, "/quotations?pageSize=20");
  const qs = qRes.items ?? qRes.data ?? qRes;
  if (Array.isArray(qs) && qs.length) quotationId = qs[0].id;
  console.log("quotations:", Array.isArray(qs) ? qs.length : 0);
} catch (e) { console.error("quotations discovery failed:", e.message); }
try {
  const pRes = await apiGet(token, "/projects");
  const ps = pRes.items ?? pRes.data ?? pRes;
  if (Array.isArray(ps) && ps.length) {
    const scheduled = ps.find((p) => ["INSTALLATION_SCHEDULED", "INSTALLED"].includes(p.stage));
    installProjectId = (scheduled ?? ps[0]).id;
  }
  console.log("projects:", Array.isArray(ps) ? ps.length : 0);
} catch (e) { console.error("projects discovery failed:", e.message); }

// ── Main screens ─────────────────────────────────────────────────────────────
await goAndShot(page, "/dashboard", "02-dashboard", { settle: 2500, fullPage: true });
await goAndShot(page, "/clients", "03-clients", { settle: 1800 });
await goAndShot(page, "/clients/new", "04-client-intake", { settle: 1500, fullPage: true });
if (clientPlansId) await goAndShot(page, `/clients/${clientPlansId}/plans`, "05-ai-plans-compare", { settle: 2500, fullPage: true });
await goAndShot(page, "/site-surveys", "06-site-surveys", { settle: 1800 });
await goAndShot(page, "/ai-plans", "07-ai-plans-list", { settle: 1800 });
await goAndShot(page, "/quotations", "08-quotations", { settle: 1800 });
if (quotationId) await goAndShot(page, `/quotations/${quotationId}`, "09-quotation-detail", { settle: 2500, fullPage: true });
await goAndShot(page, "/projects", "10-projects-kanban", { settle: 2000 });
if (installProjectId) await goAndShot(page, `/projects/${installProjectId}/install`, "11-installation", { settle: 2000, fullPage: true });
await goAndShot(page, "/maintenance", "12-maintenance", { settle: 2000, fullPage: true });
await goAndShot(page, "/inventory", "13-inventory", { settle: 1800 });
await goAndShot(page, "/settings", "14-settings", { settle: 2000, fullPage: true });

await browser.close();
console.log("DONE");
