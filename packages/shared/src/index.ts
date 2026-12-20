/**
 * @solarflow/shared
 *
 * Cross-app TypeScript surface shared by `apps/web` and `apps/api`.
 *
 * Milestone 1 keeps this intentionally minimal — just the bits both apps need
 * to agree on today (app identity + supported locales). Per the build prompt
 * (§3, §9), the following land here in later milestones and should be imported
 * by both apps rather than redefined:
 *   - Domain enums: UserRole, ClientStatus, ProjectStage, PlanTier,
 *     InventoryCategory, etc. (mirrors of the Prisma enums).
 *   - DTOs and Zod schemas shared between client and server.
 *   - Design-token type definitions.
 */

export const APP_NAME = "SolarFlow" as const;
export const APP_TAGLINE = "Precision Utility" as const;

/** Supported UI locales. `ar` is RTL and a first-class requirement. */
export const LOCALES = ["en", "ar"] as const;
export type Locale = (typeof LOCALES)[number];

/** Text direction for a given locale. */
export type Direction = "ltr" | "rtl";

export const LOCALE_DIRECTION: Record<Locale, Direction> = {
  en: "ltr",
  ar: "rtl",
};

export const DEFAULT_LOCALE: Locale = "en";

/* ── Auth / RBAC ──────────────────────────────────────────────────────────── */

/** Primary roles (mirrors the Prisma `UserRole` enum). */
export const USER_ROLES = ["ADMIN", "SALES", "TECHNICIAN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

/** The authenticated user shape returned by the API (never includes the hash). */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  companyId: string;
  status: UserStatus;
  lastActiveAt: string | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResponse extends AuthTokens {
  user: AuthUser;
}

/** Public tenant signup: creates a Company and its first ADMIN user. */
export interface RegisterRequest {
  companyName: string;
  name: string;
  email: string;
  password: string;
}

/* ── Invites (admin adds members; invitee sets their own password) ─────── */

export interface CreateInviteRequest {
  name: string;
  email: string;
  role: UserRole;
}

/** A pending invite. `inviteUrl` is the link the admin shares by hand. */
export interface InviteDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  expiresAt: string;
  inviteUrl: string;
}

/** What the invitee sees on the accept page before choosing a password. */
export interface InvitePreview {
  companyName: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AcceptInviteRequest {
  password: string;
}

/* ── Clients ──────────────────────────────────────────────────────────────── */

export const PROPERTY_TYPES = ["RESIDENTIAL", "BUSINESS"] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const CLIENT_STATUSES = [
  "LEAD",
  "SURVEY",
  "PLAN_GENERATED",
  "QUOTED",
  "APPROVED",
  "SCHEDULED",
  "INSTALLED",
  "MAINTENANCE",
] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export interface ClientDto {
  id: string;
  name: string;
  phone: string | null;
  location: string | null;
  propertyType: PropertyType;
  budget: string | null; // USD, Decimal serialized as string
  status: ClientStatus;
  notes: string | null;
  refCode: string | null;
  assignedEngineerId: string | null;
  assignedEngineer: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

/* ── Site survey ──────────────────────────────────────────────────────────── */

export const SURVEY_STATUSES = ["DRAFT", "COMPLETE"] as const;
export type SurveyStatus = (typeof SURVEY_STATUSES)[number];

export type SurveyImageKind = "roof" | "panel";
export const MAX_ROOF_IMAGES = 5;

export interface SiteSurveyDto {
  id: string;
  clientId: string;
  monthlyBill: string | null; // USD
  dailyUsageKwh: number | null;
  roofAreaM2: number | null;
  backupHours: number | null;
  generatorHoursPerDay: number | null;
  gridAvailabilityHours: number | null;
  appliances: string[];
  batteryBackupPref: string | null;
  inverterPref: string | null;
  irradiance: number | null;
  azimuth: number | null;
  roofImageKeys: string[];
  panelImageKeys: string[];
  status: SurveyStatus;
  autosaveDraft: unknown | null;
  createdAt: string;
  updatedAt: string;
}

/** Site survey with its owning client's name, for the company-wide list view. */
export interface SiteSurveyListItemDto extends SiteSurveyDto {
  client: { id: string; name: string };
}

/* ── Pagination ───────────────────────────────────────────────────────────── */

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

/* ── AI plans ─────────────────────────────────────────────────────────────── */

export const PLAN_TIERS = ["ECONOMY", "BALANCED", "PREMIUM"] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

/** Company AI-tuning knobs (Company.aiSettings JSON; defaults applied server-side). */
export interface AiTuningSettings {
  /** Markup applied to hardware cost, per tier (0.2 = +20%). */
  margins: { economy: number; balanced: number; premium: number };
  /** System performance ratio used to size arrays (e.g. 0.78). */
  efficiencyThreshold: number;
  /** Multiplier on the site irradiance figure. */
  irradianceAdj: number;
  /** Reference unit costs (USD) the estimate is built from. */
  costs: {
    panelPerKw: number;
    inverterPerKw: number;
    batteryPerKwh: number;
    baseInstall: number;
  };
  panelWatt: number;
  /** Local electricity tariff (USD/kWh) used to value savings. */
  tariffUsdPerKwh: number;
}

export interface AiPlanDto {
  id: string;
  clientId: string;
  siteSurveyId: string | null;
  tier: PlanTier;
  isRecommended: boolean;
  systemSizeKw: number;
  panelCount: number;
  inverterSizeKw: number;
  batteryKwh: number;
  estTotalCost: string; // USD
  estMonthlySavings: string; // USD
  paybackYears: number;
  installationNotes: string | null;
  features: string[];
  warnings: string[];
  /** Set once a human edits the AI's original recommendation. */
  editedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** AI plan with its owning client's name, for the company-wide list view. */
export interface AiPlanListItemDto extends AiPlanDto {
  client: { id: string; name: string };
}

export interface GenerateAiPlansRequest {
  clientId: string;
  siteSurveyId: string;
}

/** Editable fields a human may override before selecting a plan. */
export interface UpdateAiPlanInput {
  systemSizeKw?: number;
  panelCount?: number;
  inverterSizeKw?: number;
  batteryKwh?: number;
  estTotalCost?: number;
  estMonthlySavings?: number;
  paybackYears?: number;
  installationNotes?: string;
  features?: string[];
}

/* ── Company ──────────────────────────────────────────────────────────────── */

export const CURRENCIES = ["USD", "LBP"] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface CompanyDto {
  id: string;
  name: string;
  logoKey: string | null;
  vatNumber: string | null;
  email: string | null;
  phone: string | null;
  hqAddress: string | null;
  primaryCurrency: Currency;
  /** Editable USD→LBP rate (volatile — never hardcoded). */
  usdToLbpRate: string;
}

/* ── Quotations ───────────────────────────────────────────────────────────── */

export const QUOTATION_STATUSES = ["DRAFT", "SENT", "APPROVED", "REJECTED"] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

export const INVENTORY_CATEGORIES = [
  "PANEL",
  "INVERTER",
  "BATTERY",
  "CABLE",
  "STRUCTURE",
  "ACCESSORY",
] as const;
export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];

export interface QuotationLineItemDto {
  id: string;
  description: string;
  category: InventoryCategory | null;
  qty: number;
  unitPrice: string; // USD
  total: string; // USD (qty × unitPrice, computed server-side)
}

export interface QuotationDto {
  id: string;
  number: string;
  clientId: string;
  aiPlanId: string | null;
  status: QuotationStatus;
  validUntil: string | null;
  lineItems: QuotationLineItemDto[];
  subtotal: string;
  discount: string;
  vatPercent: string;
  vatAmount: string;
  total: string;
  crmNotes: string | null;
  pdfStorageKey: string | null;
  sentChannels: string[];
  createdAt: string;
  updatedAt: string;
  /** Header context: prepared-for + project details. */
  client: {
    id: string;
    name: string;
    phone: string | null;
    location: string | null;
    propertyType: PropertyType;
  };
  plan: {
    tier: PlanTier;
    systemSizeKw: number;
    panelCount: number;
    inverterSizeKw: number;
    batteryKwh: number;
  } | null;
}

export interface QuotationLineItemInput {
  description: string;
  category?: InventoryCategory | null;
  qty: number;
  unitPrice: number;
}

export type SendChannel = "email" | "whatsapp";

export interface SendQuotationResponse {
  channel: SendChannel;
  /** Present for WhatsApp — a wa.me deep link with a prefilled message. */
  waLink?: string;
  sentChannels: string[];
}

export interface QuotationPdfResponse {
  url: string;
  key: string;
}

/* ── Users (summary) ──────────────────────────────────────────────────────── */

export interface UserSummaryDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  lastActiveAt: string | null;
}

/* ── Projects / pipeline ──────────────────────────────────────────────────── */

export const PROJECT_STAGES = [
  "LEAD",
  "SITE_SURVEY",
  "PLAN_GENERATED",
  "QUOTATION_SENT",
  "APPROVED",
  "INSTALLATION_SCHEDULED",
  "INSTALLED",
  "MAINTENANCE",
] as const;
export type ProjectStage = (typeof PROJECT_STAGES)[number];

export interface ProjectAssignee {
  id: string;
  name: string;
}

export interface ProjectCardDto {
  id: string;
  clientId: string;
  clientName: string;
  refCode: string | null;
  propertyType: PropertyType;
  stage: ProjectStage;
  status: ClientStatus;
  kWp: number | null;
  assignee: ProjectAssignee | null;
}

export interface ProjectBoardColumn {
  stage: ProjectStage;
  projects: ProjectCardDto[];
}

export interface ProjectBoardDto {
  columns: ProjectBoardColumn[];
}

export interface ProjectStageHistoryDto {
  id: string;
  fromStage: ProjectStage | null;
  toStage: ProjectStage;
  changedBy: { id: string; name: string } | null;
  changedAt: string;
}

/* ── Installations ────────────────────────────────────────────────────────── */

export const INSTALLATION_STATUSES = ["SCHEDULED", "IN_PROGRESS", "COMPLETED"] as const;
export type InstallationStatus = (typeof INSTALLATION_STATUSES)[number];

export interface InstallationDto {
  id: string;
  projectId: string;
  clientId: string;
  clientName: string;
  technicianId: string | null;
  technician: { id: string; name: string } | null;
  scheduledDate: string | null;
  completedDate: string | null;
  photoKeys: string[];
  notes: string | null;
  status: InstallationStatus;
}

/* ── Maintenance ──────────────────────────────────────────────────────────── */

export const HEALTH_STATUSES = ["OPTIMIZED", "ALERT", "CRITICAL"] as const;
export type HealthStatus = (typeof HEALTH_STATUSES)[number];

/** Derived from warrantyEnd vs. now. */
export const WARRANTY_STATUSES = ["ACTIVE", "EXPIRING", "EXPIRED", "NONE"] as const;
export type WarrantyStatus = (typeof WARRANTY_STATUSES)[number];

export interface MaintenanceVisitDto {
  id: string;
  date: string;
  technician: { id: string; name: string } | null;
  notes: string | null;
}

export interface MaintenanceRecordDto {
  id: string;
  clientId: string;
  clientName: string;
  installDate: string | null;
  lastServiceDate: string | null;
  warrantyStart: string | null;
  warrantyEnd: string | null;
  warrantyStatus: WarrantyStatus;
  healthStatus: HealthStatus;
  technicianNotes: string | null;
  visits: MaintenanceVisitDto[];
}

export const COMPLAINT_PRIORITIES = ["LOW", "MEDIUM", "URGENT"] as const;
export type ComplaintPriority = (typeof COMPLAINT_PRIORITIES)[number];

export const COMPLAINT_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED"] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export interface ComplaintDto {
  id: string;
  clientId: string;
  clientName: string;
  title: string;
  description: string | null;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  createdAt: string;
}

export interface MaintenanceStatsDto {
  activeWarranties: number;
  pendingRepairs: number;
  next7Days: number;
}

/* ── Inventory & suppliers ────────────────────────────────────────────────── */
// InventoryCategory is defined above (shared with quotations).

export interface SupplierDto {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  itemCount: number;
}

export interface InventoryItemDto {
  id: string;
  name: string;
  sku: string;
  category: InventoryCategory;
  brand: string | null;
  stockQty: number;
  minStock: number;
  /** Derived (stockQty < minStock), never stored. */
  isLowStock: boolean;
  costPrice: string; // USD
  sellingPrice: string | null; // USD
  /** Per-unit rating (INVERTER=kW, BATTERY=kWh, PANEL=W, STRUCTURE/CABLE=panels per unit). */
  capacity: string | null;
  warehouseZone: string | null;
  imageKey: string | null;
  /** Short-lived signed URL for the item photo; null when none uploaded. */
  imageUrl: string | null;
  supplierId: string | null;
  supplier: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryStatsDto {
  totalValue: string; // USD, sum(stockQty × costPrice)
  lowStockAlerts: number;
  /** Items at zero stock (proxy for awaiting-shipment until a shipments model exists). */
  pendingShipments: number;
  /** Heuristic % of notional capacity in use (no warehouse-capacity field yet). */
  storageUtilizationPct: number;
}

/* ── Dashboard (Operations Overview) ──────────────────────────────────────── */

export interface DashboardStats {
  totalClients: number;
  activeQuotes: number; // DRAFT + SENT quotations
  installed: number; // projects at stage INSTALLED
  maintenance: number; // systems under maintenance tracking
  /** Recognized revenue = Σ total of APPROVED quotations (USD). Null when hidden (Technician). */
  revenue: string | null;
  totalCapacityKwp: number; // Σ kWp of installed projects
}

/** A month bucket keyed `YYYY-MM`; the client localizes the label. */
export interface RevenuePoint {
  month: string;
  revenue: number;
}

export interface VelocityPoint {
  month: string;
  residential: number;
  business: number;
}

export type BudgetSegment = "ENTERPRISE" | "SME" | "RESIDENTIAL";
export interface BudgetSegmentPoint {
  segment: BudgetSegment;
  count: number;
}

export interface PackagePoint {
  tier: PlanTier;
  count: number;
}

export interface DashboardOverviewDto {
  stats: DashboardStats;
  revenueTrends: RevenuePoint[];
  installationVelocity: VelocityPoint[];
  budgetSegments: BudgetSegmentPoint[];
  popularPackages: PackagePoint[];
}
