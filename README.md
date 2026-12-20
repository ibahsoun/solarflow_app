# SolarFlow — Precision Utility

A multi-tenant-ready SaaS for solar energy companies (built for the Lebanese market) to manage the full lifecycle: **clients → site survey → AI-generated plans → quotation → installation → maintenance**, plus inventory and an operations dashboard. English (LTR) + Arabic (RTL), dual-currency **USD / LBP**.

> Core principle: **AI assists, humans decide.** Every AI-generated plan value is editable before it becomes a quotation.

---

## Tech stack

- **Frontend** — React + Vite + TypeScript, Tailwind CSS, React Router, TanStack Query, React Hook Form + Zod, i18next (en/ar + RTL), Recharts.
- **Backend** — NestJS + TypeScript (one module per domain), Prisma ORM, PostgreSQL (Supabase), JWT auth (access + refresh) with role guards, Supabase Storage (behind a swappable `StorageService`), Puppeteer for quotation PDFs, an `AiProviderService` with a deterministic mock + Claude/OpenAI implementations.
- **Monorepo** — pnpm workspaces: `apps/web`, `apps/api`, `packages/shared`.

```
solarflow-app/
├── apps/
│   ├── web/      # Vite + React SPA
│   └── api/      # NestJS API + Prisma + seed
├── packages/
│   └── shared/   # shared TS types, enums, DTOs (dual ESM/CJS build)
└── docs/         # BUILD_PROMPT, schema.prisma, tailwind tokens
```

---

## Prerequisites

- **Node ≥ 20**, **pnpm ≥ 9**
- A **Supabase** project (hosted Postgres + Storage)

---

## 1. Install

```bash
pnpm install          # installs all workspaces; builds native deps (bcrypt) + downloads Chromium for Puppeteer
pnpm build:shared     # compile @solarflow/shared (dual ESM/CJS) so both apps can import it
```

## 2. Configure environment

### API — `apps/api/.env` (non-secret config)

Copy the template and fill in the **Supabase pooler** connection strings:

```bash
cp apps/api/.env.example apps/api/.env
```

```dotenv
# Supabase → Connect → "Transaction pooler" (6543) and "Session pooler" (5432).
# The direct db.<ref>.supabase.co host is IPv6-only; use the pooler hosts on IPv4.
# Percent-encode any special characters in the password (@ → %40, # → %23, / → %2F, + → %2B).
DATABASE_URL="postgresql://postgres.<ref>:<encoded-pw>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.<ref>:<encoded-pw>@aws-0-<region>.pooler.supabase.com:5432/postgres"

PORT=3000
WEB_ORIGIN=http://localhost:5173

AI_PROVIDER=mock              # mock (default, no API cost) | anthropic | openai
# AI_MODEL=claude-sonnet-4-6  # optional override for the real providers
```

### API — `apps/api/.env.local` (durable secrets)

`.env.local` is loaded **before** `.env` and is never touched by tooling, so secrets here survive even if `.env` is rewritten:

```bash
cp apps/api/.env.local.example apps/api/.env.local
```

```dotenv
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role key from Supabase → Settings → API>
SUPABASE_STORAGE_BUCKET=solarflow-uploads
# ANTHROPIC_API_KEY=  / OPENAI_API_KEY=   (only if AI_PROVIDER != mock)
```

In **Supabase → Storage**, create a bucket named **`solarflow-uploads`** (used for roof/panel/installation photos, company logo, inventory images, and generated quotation PDFs). Image/PDF features return a clean `503` until `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are set.

### Web — `apps/web/.env` (optional)

```bash
cp apps/web/.env.example apps/web/.env   # VITE_API_BASE_URL defaults to http://localhost:3000
```

## 3. Database — migrate + seed

```bash
# Apply the schema (fresh DB):
pnpm --filter @solarflow/api exec prisma migrate deploy
pnpm --filter @solarflow/api prisma:generate

# Seed demo data (idempotent / re-runnable — resets the demo company to a clean state):
pnpm --filter @solarflow/api prisma:seed
```

The seed creates a demo company, one user per role, ~20 clients across every pipeline stage, suppliers, inventory (with low-stock examples), quotations, projects, installations and maintenance records — so the dashboard and tables are populated on first run.

**Demo logins:**

| Role | Email | Password |
|---|---|---|
| Admin | `admin@solarflow.dev` | `Admin123!` |
| Sales | `sales@solarflow.dev` | `Sales123!` |
| Technician | `tech@solarflow.dev` | `Tech123!` |

## 4. Run

```bash
pnpm dev:api     # NestJS API → http://localhost:3000
pnpm dev:web     # Vite SPA  → http://localhost:5173
```

Open http://localhost:5173 and log in. Toggle EN ⇄ العربية from the top bar (the choice persists and flips the whole UI to RTL).

---

## Useful commands

```bash
pnpm typecheck                         # typecheck all packages
pnpm --filter @solarflow/api test      # API unit tests (RBAC guard, quotation pricing, AI JSON parser)
pnpm --filter @solarflow/api prisma:studio   # browse the DB
pnpm build                             # build all packages
```

---

## Notes

- **AI provider**: defaults to a deterministic **mock** (no API credits). Set `AI_PROVIDER=anthropic` or `openai` with the matching key to use a real model. Set `AI_MOCK_FORCE_INVALID=once|always` to exercise the JSON-validation retry/error paths.
- **AI tuning**: pricing margins, costs, efficiency, irradiance and tariff are editable in **Settings → AI Tuning** (stored on `Company.aiSettings`); the generator reads them, falling back to defaults per unset field.
- **Money**: stored as `Decimal` in USD; the UI shows USD with the LBP equivalent via the editable `usdToLbpRate` (Settings). Never hardcode currency — format via the central `formatMoney` helper.
- **Auth**: access + refresh JWTs; logout is currently client-side (stateless). Server-side refresh-token revocation is a tracked follow-up (`// TODO` in `auth.controller.ts`) needing a `RefreshToken` table.
- **WhatsApp / email**: stubbed — sending logs the message and returns a `wa.me` deep link; mark `sentChannels`. Wire the WhatsApp Cloud API / an email provider later.
- **Prisma v5** is intentional; the schema uses the classic `datasource { url / directUrl }` form. A v7-flavored IDE linter may flag it — the v5 CLI validates and generates fine.
