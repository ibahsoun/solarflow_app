# SolarFlow — Build Prompt for Cursor

> Paste this whole file into Cursor (Agent / Composer mode). It is the source of truth for the project. Build **incrementally in the milestone order at the bottom** — do not try to scaffold every feature in one pass. After each milestone, stop and let me review.

---

## 0. DECISIONS TO LOCK (fill these in once, then never mix)

- **Product name:** **SolarFlow** (tagline: "Precision Utility"). Use this name everywhere — never "Helios."
- **Market & currency:** This system is for **Lebanon**. Pricing is **dual-currency: USD (`$`) as the primary/default, and LBP (Lebanese Pound) as secondary.** Solar quotes in Lebanon are quoted in USD in practice, so USD is the default everywhere; LBP is shown alongside. Make currency a **configurable setting per company** (stored in DB) with default `USD`, and support a manual **USD→LBP exchange rate** field in Settings (the LBP rate is volatile, so it must be editable — do NOT hardcode it). Never hardcode a currency symbol in components; format via `Intl`.
- **Auth strategy:** JWT issued by the NestJS backend (access + refresh), with role-based guards. (Do NOT use Supabase Auth — Supabase is used only as hosted Postgres + file storage here.)
- **Locales:** English (`en`, LTR) and Arabic (`ar`, RTL). Arabic is essential for the Lebanese market and RTL is a first-class requirement, not an afterthought.

---

## 1. WHAT WE ARE BUILDING

A multi-tenant-ready SaaS for solar energy companies to manage the full lifecycle: clients → site survey → AI-generated solar plans → quotation → installation → maintenance, plus inventory and a dashboard.

**Core principle (non-negotiable): AI assists, humans decide.** The AI generates *recommended* solar plans. An admin or engineer must be able to review and edit every value (system size, panel count, inverter, battery, costs) before it becomes a quotation or is sent to a client. AI output is a draft, never a committed engineering decision.

**Primary roles:** Admin/Owner, Sales, Technician/Engineer — with permission-based access.

---

## 2. TECH STACK (locked)

**Frontend**
- React + Vite + TypeScript
- Tailwind CSS (configured with the design tokens in §4)
- React Router, TanStack Query (server state), React Hook Form + Zod (forms/validation)
- i18next + react-i18next for translations; full RTL support via `dir` switching
- Recharts for charts (revenue trends, installation velocity, budget donut)

**Backend**
- NestJS + TypeScript (modular: one module per domain)
- Prisma ORM
- PostgreSQL (hosted on Supabase)
- Supabase Storage for uploaded images (roof photos, electric panel/SLD photos, installation photos, company logo). Abstract this behind a `StorageService` interface so it can be swapped for S3 later.
- Auth: JWT (access + refresh), bcrypt password hashing, role + permission guards
- PDF: Puppeteer (render an HTML quotation template → PDF) running in a queue/worker, not blocking the request thread
- AI: Anthropic Claude API **or** OpenAI — behind an `AiProviderService` interface so the provider is swappable. Keys live only in backend env vars.
- WhatsApp: WhatsApp Cloud API; if not configured, fall back to a `wa.me` deep link with a prefilled message.
- Validation: class-validator / Zod on DTOs
- Config: `@nestjs/config`, validated env schema

**Repo layout:** monorepo with `/apps/web` (Vite) and `/apps/api` (NestJS), plus `/packages/shared` for shared TypeScript types (DTOs, enums, the design-token type definitions). Use npm/pnpm workspaces.

---

## 3. ARCHITECTURE & CONVENTIONS

- Backend modules (one folder each): `auth`, `users`, `clients`, `site-surveys`, `ai-plans`, `quotations`, `projects`, `installations`, `maintenance`, `inventory`, `dashboard`, `settings`, `storage`, `notifications`.
- Every list endpoint supports pagination, search, and filtering (the tables in the mockups show "Showing 1–10 of 1,284" pagination and Status/Location filters — build that into the API from the start).
- Use DTOs + Zod/class-validator everywhere. No `any`.
- Shared enums (`UserRole`, `ProjectStage`, `ClientStatus`, `InventoryCategory`, `PlanTier`, etc.) live in `/packages/shared` and are imported by both apps.
- Soft-delete clients/inventory (don't hard-delete records that have history).
- All money handled as integer minor units or `Decimal` (Prisma `Decimal`) — never floats.
- Audit fields on every table: `createdAt`, `updatedAt`, `createdBy`.

---

## 4. DESIGN SYSTEM (use these EXACT tokens)

Wire these into `tailwind.config` as CSS variables + Tailwind theme extensions. Font is **IBM Plex Sans** everywhere (load it; it has good Arabic support, which is why it was chosen).

### Colors
```yaml
surface: '#f7f9fb'
surface-dim: '#d8dadc'
surface-container-lowest: '#ffffff'
surface-container-low: '#f2f4f6'
surface-container: '#eceef0'
surface-container-high: '#e6e8ea'
surface-container-highest: '#e0e3e5'
on-surface: '#191c1e'
on-surface-variant: '#40493d'
inverse-surface: '#2d3133'
outline: '#707a6c'
outline-variant: '#bfcaba'
primary: '#0d631b'            # solar green — primary actions, success, growth
on-primary: '#ffffff'
primary-container: '#2e7d32'
on-primary-container: '#cbffc2'
secondary: '#795900'         # sun yellow family — active energy, warnings, callouts
secondary-container: '#fec330'
tertiary: '#434ca5'          # deep navy/indigo — accents
error: '#ba1a1a'
error-container: '#ffdad6'
background: '#f7f9fb'
```
- **Sidebar** is a dark charcoal column (near `#191c1e` / `#2d3133`), white/grey text. Active nav item = subtle green-tinted background + a **green left-edge accent bar** + green label + green icon. Match the mockups exactly.
- **Status chips** use tone-on-tone: desaturated background + high-contrast same-hue text (e.g. green "Installed", blue "Survey", amber "Lead/Pending", red "Critical/Urgent").

### Typography (IBM Plex Sans)
- display-lg: 48/56, 700, -0.02em
- headline-lg: 32/40, 600, -0.01em (mobile 24/32)
- headline-md / title-lg: 24/32 and 20/28, 600
- body-lg 18/28, body-md 16/24, 400
- label-md 14/20, label-sm 12/16, 500 (keep medium weight even at 12px)

### Shape / radius
- Default radius **4px (0.25rem)** on inputs, buttons, cards. Large containers/modals up to **8px (rounded-lg)**.

### Spacing
- Strict **8px grid**. Card padding 24px. Desktop container max-width 1440px, fixed sidebar 280px. Gutters 24px desktop / 20px tablet / 16px mobile.

### Elevation
- Flat-modern. Cards = white + 1px border (`#e0e3e5`/`outline-variant`) + very soft 4px blur shadow at ~0.05 opacity. Dropdowns/modals = 12px blur at ~0.1. On hover, interactive cards lift slightly and gain a 1px primary-green border.

### Components to standardize early
- **Primary button:** solar green, white text, subtle top-to-bottom gradient (~5%), 4px radius.
- **Secondary button:** navy/dark outline.
- **Input:** 1px border (`#bfcaba`-ish), light-grey fill; focus → green border + 2px soft outer glow.
- **Data table:** high density, sticky header with **dark/navy background + white text**, faint alternating row tint, status chips, row actions.

Build these as reusable components (`Button`, `Input`, `Select`, `Card`, `StatChip`, `DataTable`, `PageHeader`, `Sidebar`, `Topbar`) before building pages.

---

## 5. SCREENS (each maps to one of my mockups — build to match)

| Screen | Module | Notes |
|---|---|---|
| **Login** | auth | Email + password, show/hide, "remember me", forgot-password link, EN/AR toggle, branded card on a warm gradient background. |
| **Dashboard — "Operations Overview"** | dashboard | Stat cards (Total Clients, Active Quotes, Installed, Maintenance, Revenue, Total Capacity kWp), Monthly Revenue Trends (line), Installation Velocity (line, Res vs Com), Budget Segments donut (Enterprise/SME/Residential), Popular Configuration Packages (progress bars). |
| **Client Management** | clients | Searchable/filterable table (name+avatar/initials, ref code, phone, location, budget, property type, status chip, assigned engineer), tabs All/Residential/Business, Status & Location filters, Export, Add New Client, pagination. |
| **Client & Site Survey Intake** | site-surveys | Form: Personal Details, Technical Metrics (monthly bill, daily kWh, roof area m²), Infrastructure & Preferences (generator hours slider, battery backup preference, inverter preference, appliance checkboxes), Media & Documentation (roof images max 5, electric panel/SLD upload), a live "AI Capacity Insight" hint panel, autosave-to-draft, "Generate AI Proposal". |
| **AI Plan Comparison** | ai-plans | Input summary strip (budget range, avg usage, roof area, irradiance). Three plan cards — **Economy / Balanced (Recommended) / Premium** — each showing system size, panel units, battery kWh, payback years, 10-year savings, feature list, total investment, "Select & Generate Quotation". Plus Environmental Impact + AI Insights panels. **Every number must be editable before selection.** |
| **Quotation — "Solar System Proposal"** | quotations | Header with status (Draft), valid-until, prepared-for, project details; editable Equipment & Services line items (desc, qty, unit price, total); Financial Summary (subtotal, eco-incentive discount, net, VAT %, final price) shown in **USD with the LBP equivalent beside the final total**; Proposed Timeline; CRM Notes. Actions: Export PDF, Send via WhatsApp, Send via Email. |
| **Project Tracker** | projects | Kanban board with columns = pipeline stages (Leads, Site Survey, Plan Generated, Quotation Sent, Approved, Installation Scheduled, Installed, Maintenance). Cards show client, type chip, kWp, assignee avatar, status. Drag-and-drop between stages updates the project record. Filter + Export. |
| **Maintenance & Service** | maintenance | System Health Monitoring table (client, install date, last service, warranty status chip, health: Optimized/Alert/Critical, action to schedule). Stat cards (Active Warranties, Pending Repairs, Next-7-days schedule). Issue Reports feed with priority + Respond. |
| **Inventory & Stock** | inventory | Stat cards (Total Inventory Value, Low Stock Alerts, Pending Shipments, Storage Utilization). Tabbed table (All/Solar Panels/Inverters/Batteries/Accessories): item, SKU, category, brand, **stock-level bar with Min threshold + low-stock color states (red/amber/green)**, cost price, supplier link, warehouse/zone. Export, Add New Item, pagination. Preferred suppliers contact cards. |
| **Settings & AI Tuning** | settings | Company Profile (name, logo upload, VAT number, email, phone, HQ address, **primary currency + editable USD→LBP exchange rate**). AI Tuning Parameters (pricing margin sliders per category, efficiency thresholds, solar irradiance adjustment, hardware tier preferences). Quotation Templates. User Access Control table (member, role chip, last active, status, invite member). Save/Discard. |

---

## 6. DATA MODEL (Prisma sketch — refine as needed)

Define at least these entities with sensible relations:

- **Company** (tenant): name, logo, vatNumber, email, phone, hqAddress, primaryCurrency (default `USD`), usdToLbpRate(Decimal, editable), aiSettings(JSON: margins, thresholds, irradianceAdj, tierPrefs).
- **User**: name, email, passwordHash, role(`ADMIN|SALES|TECHNICIAN`), status, lastActiveAt, companyId.
- **Client**: name, phone, location, propertyType(`RESIDENTIAL|BUSINESS`), budget(Decimal), status(`LEAD|SURVEY|PLAN_GENERATED|QUOTED|APPROVED|SCHEDULED|INSTALLED|MAINTENANCE`), notes, refCode, assignedEngineerId.
- **SiteSurvey**: clientId, monthlyBill, dailyUsageKwh, roofAreaM2, backupHours, generatorHoursPerDay, gridAvailabilityHours, appliances(string[]), batteryBackupPref, inverterPref, roofImages(string[] storage keys), panelImages(string[]), irradiance, azimuth, status, autosaveDraft(JSON).
- **AiPlan**: clientId, siteSurveyId, tier(`ECONOMY|BALANCED|PREMIUM`), systemSizeKw, panelCount, inverterSizeKw, batteryKwh, estTotalCost, estMonthlySavings, paybackYears, installationNotes, warnings(string[]), features(string[]), isRecommended, rawAiResponse(JSON), editedByUserId (so we track human edits vs AI original).
- **Quotation**: clientId, aiPlanId, number, status(`DRAFT|SENT|APPROVED|REJECTED`), validUntil, lineItems(relation), subtotal, discount, vatPercent, vatAmount, total, crmNotes, pdfStorageKey, sentChannels(string[]).
- **QuotationLineItem**: quotationId, description, category, qty, unitPrice, total.
- **Project**: clientId, stage(enum = pipeline), assignedTechnicianId, scheduledDate, kWp, history(stage-change log).
- **Installation**: projectId, technicianId, scheduledDate, completedDate, photos(string[]), notes, status.
- **MaintenanceRecord**: clientId/projectId, installDate, lastServiceDate, warrantyStart, warrantyEnd, healthStatus(`OPTIMIZED|ALERT|CRITICAL`), visits(relation), complaints(relation), technicianNotes.
- **InventoryItem**: name, sku, category(`PANEL|INVERTER|BATTERY|CABLE|STRUCTURE|ACCESSORY`), brand, stockQty, minStock, costPrice, sellingPrice, supplierId, warehouseZone, imageKey. Computed `isLowStock = stockQty < minStock`.
- **Supplier**: name, email, phone.

---

## 7. AI PLAN GENERATOR — REQUIRED BEHAVIOR

Endpoint: `POST /ai-plans/generate` takes a clientId + siteSurveyId.

The backend builds a structured prompt from the survey data and the company's AI tuning settings (margins, efficiency thresholds, irradiance adjustment, hardware tier prefs), calls the AI provider, and **must return strict JSON** for three tiers (Economy / Balanced / Premium), each with: systemSizeKw, panelCount, inverterSizeKw, batteryKwh, estTotalCost, estMonthlySavings, paybackYears, installationNotes, features[], warnings[].

Rules:
- Validate the AI's JSON against a Zod schema; if it doesn't parse, retry once with a stricter instruction, then surface a clean error — never show raw broken output.
- If `estTotalCost > client.budget`, populate `warnings` (e.g. "Balanced plan exceeds stated budget by X") — the UI must display these prominently.
- Persist `rawAiResponse` separately from the editable fields so we always keep the AI's original recommendation alongside human edits.
- Mark exactly one tier `isRecommended`.
- The plan is a **draft**. The UI lets the admin/engineer edit any field; only on explicit "Select & Generate Quotation" does it convert into a `Quotation`.
- Provider key is server-side only. Add a deterministic mock provider for local dev / tests so the app works without burning API credits.

---

## 8. RBAC (permission matrix)

| Capability | Admin | Sales | Technician |
|---|---|---|---|
| Manage users / settings / AI tuning | ✅ | ❌ | ❌ |
| Clients CRUD | ✅ | ✅ | view |
| Site survey create/edit | ✅ | ✅ | ✅ |
| Generate & edit AI plans | ✅ | ✅ | view |
| Quotations create/edit/send | ✅ | ✅ | ❌ |
| Project stage changes | ✅ | ✅ | own assigned |
| Installations (photos/notes/complete) | ✅ | view | ✅ own |
| Maintenance records | ✅ | view | ✅ |
| Inventory CRUD | ✅ | view | view |
| Dashboard | ✅ | ✅ | limited |

Enforce on the backend with guards/decorators (`@Roles()`, permission checks). Also hide/disable UI the user can't use — but never trust the frontend for enforcement.

---

## 9. i18n + RTL (first-class)

- All UI strings come from i18next resource files (`en.json`, `ar.json`) — no hardcoded text in components.
- Language switcher in the topbar and login. Persist choice.
- When locale = `ar`, set `<html dir="rtl">` and ensure layout, sidebar, tables, icons, and charts mirror correctly. Use logical CSS properties (`margin-inline`, `padding-inline`) rather than left/right.
- Numbers/currency/dates formatted via `Intl` with the active locale. **Money is dual-currency:** display USD as the primary figure, with the LBP equivalent shown alongside (computed from the editable USD→LBP rate in Settings). A central `formatMoney(amountUsd, { showLbp })` helper handles this — never format currency inline.

---

## 10. QUALITY BAR

- TypeScript strict mode, ESLint + Prettier, no `any`.
- Loading, empty, and error states for every data view (tables, cards, AI generation).
- Forms validated with Zod; show inline field errors.
- Responsive down to tablet; sidebar collapses on mobile.
- Seed script that creates a demo company, one user per role, ~20 clients across statuses, inventory items (incl. low-stock examples), and a few projects across pipeline stages — so the dashboard and tables look like the mockups on first run.
- `.env.example` for both apps; README with setup steps (incl. Supabase connection string + storage bucket, and AI key).
- Basic tests for the AI JSON parser, the quotation total calculation, and RBAC guards.

---

## 11. BUILD ORDER (do these as separate milestones — pause after each)

1. **Scaffold** monorepo (`web` + `api` + `shared`), Tailwind with the design tokens, IBM Plex Sans, i18n bootstrap (en/ar + RTL toggle), Prisma schema + first migration against Supabase Postgres, env config.
2. **Design-system components**: Sidebar, Topbar, Button, Input, Select, Card, StatChip, DataTable, PageHeader. Build a `/dev/components` showcase page. (This is where the look-and-feel from the mockups gets locked in.)
3. **Auth + RBAC**: JWT login/refresh, role guards, the Login screen, protected routing, user context, language switcher.
4. **Clients + Site Survey**: client table (search/filter/paginate/CRUD) and the survey intake form with image uploads to Supabase Storage.
5. **AI Plan Generator**: provider interface + mock provider, generation endpoint with Zod validation + budget warnings, the editable 3-plan comparison screen.
6. **Quotations**: convert plan → quotation, editable line items + financial summary, Puppeteer PDF export, email + WhatsApp send (with `wa.me` fallback).
7. **Project Tracker** kanban with drag-and-drop stage changes + history.
8. **Installation + Maintenance** modules.
9. **Inventory** with low-stock logic and supplier cards.
10. **Dashboard** wired to real aggregates + charts.
11. **Settings & AI Tuning** + User Access Control.
12. Seed data, polish, RTL pass, tests, README.

---

**Start with Milestone 1 only.** Show me the folder structure and the Tailwind/token setup before writing feature code. Ask me before introducing any library not listed above.
