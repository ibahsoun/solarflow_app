/**
 * SolarFlow demo seed (§10) — idempotent / re-runnable.
 *
 * Resets the demo company to a clean, realistic state: restores AI-tuning &
 * exchange-rate defaults, removes any ad-hoc/test rows, then creates one user
 * per role, ~20 clients spread across every pipeline stage (with surveys, AI
 * plans, quotations, projects, installations, maintenance records and issues),
 * suppliers, and inventory including genuine low-stock examples — so the
 * dashboard and every table look populated on first run.
 */
import { PrismaClient, Prisma } from "@prisma/client";
import type {
  ClientStatus,
  PlanTier,
  ProjectStage,
  PropertyType,
  HealthStatus,
} from "@prisma/client";
import * as bcrypt from "bcrypt";

const prisma = new PrismaClient();

const COMPANY_ID = "00000000-0000-0000-0000-000000000001";

const USERS = [
  { key: "admin", name: "Admin Owner", email: "admin@solarflow.dev", password: "Admin123!", role: "ADMIN" as const },
  { key: "sales", name: "Sales Rep", email: "sales@solarflow.dev", password: "Sales123!", role: "SALES" as const },
  { key: "tech", name: "Field Technician", email: "tech@solarflow.dev", password: "Tech123!", role: "TECHNICIAN" as const },
];
const SEED_EMAILS = USERS.map((u) => u.email);

const STATUS_TO_STAGE: Record<ClientStatus, ProjectStage> = {
  LEAD: "LEAD",
  SURVEY: "SITE_SURVEY",
  PLAN_GENERATED: "PLAN_GENERATED",
  QUOTED: "QUOTATION_SENT",
  APPROVED: "APPROVED",
  SCHEDULED: "INSTALLATION_SCHEDULED",
  INSTALLED: "INSTALLED",
  MAINTENANCE: "MAINTENANCE",
};

const STATUS_ORDER: ClientStatus[] = [
  "LEAD", "SURVEY", "PLAN_GENERATED", "QUOTED", "APPROVED", "SCHEDULED", "INSTALLED", "MAINTENANCE",
];

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
const monthsAgo = (n: number): Date => {
  const d = new Date();
  d.setDate(1); // avoid end-of-month rollover (e.g. 31st → wrong month)
  d.setMonth(d.getMonth() - n);
  d.setDate(15);
  return d;
};
const daysFromNow = (n: number): Date => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

interface ClientSeed {
  ref: string;
  name: string;
  location: string;
  propertyType: PropertyType;
  budget: number;
  status: ClientStatus;
  assign: "tech" | "admin" | "sales" | null;
  daily: number; // kWh/day
  monthlyBill: number; // USD
}

const CLIENTS: ClientSeed[] = [
  { ref: "SF-1001", name: "Rami Haddad", location: "Beirut", propertyType: "RESIDENTIAL", budget: 9000, status: "LEAD", assign: "sales", daily: 12, monthlyBill: 90 },
  { ref: "SF-1002", name: "Layla Khoury", location: "Jounieh", propertyType: "RESIDENTIAL", budget: 11000, status: "LEAD", assign: null, daily: 14, monthlyBill: 110 },
  { ref: "SF-1003", name: "Hadi Mansour", location: "Tripoli", propertyType: "RESIDENTIAL", budget: 8000, status: "LEAD", assign: "sales", daily: 10, monthlyBill: 80 },
  { ref: "SF-1004", name: "Nour Saliba", location: "Zahlé", propertyType: "RESIDENTIAL", budget: 13000, status: "SURVEY", assign: "sales", daily: 16, monthlyBill: 130 },
  { ref: "SF-1005", name: "Karim Nassar", location: "Byblos", propertyType: "RESIDENTIAL", budget: 12000, status: "SURVEY", assign: "tech", daily: 15, monthlyBill: 120 },
  { ref: "SF-1006", name: "Aley Mini-Market", location: "Aley", propertyType: "BUSINESS", budget: 30000, status: "SURVEY", assign: "tech", daily: 45, monthlyBill: 360 },
  { ref: "SF-1007", name: "Tarek Aoun", location: "Batroun", propertyType: "RESIDENTIAL", budget: 14000, status: "PLAN_GENERATED", assign: "sales", daily: 18, monthlyBill: 140 },
  { ref: "SF-1008", name: "Zgharta Bakery", location: "Zgharta", propertyType: "BUSINESS", budget: 42000, status: "PLAN_GENERATED", assign: "tech", daily: 60, monthlyBill: 480 },
  { ref: "SF-1009", name: "Maya Fares", location: "Saida", propertyType: "RESIDENTIAL", budget: 12500, status: "PLAN_GENERATED", assign: null, daily: 17, monthlyBill: 135 },
  { ref: "SF-1010", name: "Cedars Resort", location: "Bcharre", propertyType: "BUSINESS", budget: 85000, status: "QUOTED", assign: "tech", daily: 120, monthlyBill: 980 },
  { ref: "SF-1011", name: "Jad Saab", location: "Tyre", propertyType: "RESIDENTIAL", budget: 16000, status: "QUOTED", assign: "sales", daily: 20, monthlyBill: 160 },
  { ref: "SF-1012", name: "Chtoura Dairy", location: "Chtoura", propertyType: "BUSINESS", budget: 55000, status: "QUOTED", assign: "tech", daily: 80, monthlyBill: 650 },
  { ref: "SF-1013", name: "Rania Daher", location: "Nabatieh", propertyType: "RESIDENTIAL", budget: 15000, status: "APPROVED", assign: "tech", daily: 19, monthlyBill: 150 },
  { ref: "SF-1014", name: "Baalbek Hotel", location: "Baalbek", propertyType: "BUSINESS", budget: 70000, status: "APPROVED", assign: "tech", daily: 100, monthlyBill: 820 },
  { ref: "SF-1015", name: "Omar Zein", location: "Jbeil", propertyType: "RESIDENTIAL", budget: 17000, status: "SCHEDULED", assign: "tech", daily: 21, monthlyBill: 170 },
  { ref: "SF-1016", name: "Sidon Pharmacy", location: "Saida", propertyType: "BUSINESS", budget: 38000, status: "SCHEDULED", assign: "tech", daily: 50, monthlyBill: 410 },
  { ref: "SF-1017", name: "Lina Abboud", location: "Beirut", propertyType: "RESIDENTIAL", budget: 18000, status: "INSTALLED", assign: "tech", daily: 22, monthlyBill: 180 },
  { ref: "SF-1018", name: "Metn Logistics", location: "Beirut", propertyType: "BUSINESS", budget: 60000, status: "INSTALLED", assign: "tech", daily: 90, monthlyBill: 740 },
  { ref: "SF-1019", name: "Samir Khalil", location: "Aley", propertyType: "RESIDENTIAL", budget: 16500, status: "MAINTENANCE", assign: "tech", daily: 20, monthlyBill: 165 },
  { ref: "SF-1020", name: "Tripoli Textiles", location: "Tripoli", propertyType: "BUSINESS", budget: 52000, status: "MAINTENANCE", assign: "tech", daily: 75, monthlyBill: 610 },
];

interface PlanRow {
  tier: PlanTier;
  systemSizeKw: number;
  panelCount: number;
  inverterSizeKw: number;
  batteryKwh: number;
  estTotalCost: number;
  estMonthlySavings: number;
  paybackYears: number;
  features: string[];
}

function buildPlans(daily: number, monthlyBill: number): PlanRow[] {
  const irr = 5;
  const pr = 0.78;
  const baseKw = daily / (irr * pr);
  const specs: Array<{ tier: PlanTier; size: number; batt: number; margin: number; features: string[] }> = [
    { tier: "ECONOMY", size: 0.8, batt: 0.4, margin: 0.15, features: ["Grid-tie + essential backup", "Covers ~80% of usage", "Fastest payback"] },
    { tier: "BALANCED", size: 1.0, batt: 0.8, margin: 0.22, features: ["Hybrid day + night coverage", "Right-sized for full usage", "Best value"] },
    { tier: "PREMIUM", size: 1.25, batt: 1.2, margin: 0.3, features: ["Whole-home backup", "EV / expansion headroom", "Premium hardware"] },
  ];
  return specs.map((s) => {
    const kw = round1(baseKw * s.size);
    const battery = round1(daily * s.batt);
    const hardware = kw * 700 + kw * 250 + battery * 400 + 500;
    const estTotalCost = Math.round(hardware * (1 + s.margin));
    const monthlyGen = kw * irr * pr * 30;
    const estMonthlySavings = Math.round(Math.min(monthlyGen * 0.15, monthlyBill));
    return {
      tier: s.tier,
      systemSizeKw: kw,
      panelCount: Math.max(1, Math.ceil((kw * 1000) / 450)),
      inverterSizeKw: round1(kw * 1.1),
      batteryKwh: battery,
      estTotalCost,
      estMonthlySavings,
      paybackYears: estMonthlySavings > 0 ? round1(estTotalCost / (estMonthlySavings * 12)) : 0,
      features: s.features,
    };
  });
}

function lineItemsFromCost(cost: number, panelCount: number, inverterKw: number, batteryKwh: number) {
  return [
    { description: `Solar panels (${panelCount} units)`, category: "PANEL" as const, qty: panelCount, unitPrice: round2((cost * 0.45) / panelCount) },
    { description: `Hybrid inverter ${inverterKw} kW`, category: "INVERTER" as const, qty: 1, unitPrice: round2(cost * 0.18) },
    { description: `Battery storage ${batteryKwh} kWh`, category: "BATTERY" as const, qty: 1, unitPrice: round2(cost * 0.22) },
    { description: "Mounting structure", category: "STRUCTURE" as const, qty: 1, unitPrice: round2(cost * 0.06) },
    { description: "Cables & protection", category: "CABLE" as const, qty: 1, unitPrice: round2(cost * 0.04) },
    { description: "Installation & labor", category: "ACCESSORY" as const, qty: 1, unitPrice: round2(cost * 0.05) },
  ];
}

async function main(): Promise<void> {
  // 1. Company — reset profile, exchange rate and AI tuning to sane defaults.
  await prisma.company.upsert({
    where: { id: COMPANY_ID },
    update: {
      name: "SolarFlow Demo Co.",
      email: "hello@solarflow.dev",
      phone: "+961 1 000 000",
      hqAddress: "Beirut Digital District, Beirut, Lebanon",
      vatNumber: "LB-VAT-0001",
      primaryCurrency: "USD",
      usdToLbpRate: 89000,
      aiSettings: Prisma.DbNull,
    },
    create: {
      id: COMPANY_ID,
      name: "SolarFlow Demo Co.",
      email: "hello@solarflow.dev",
      phone: "+961 1 000 000",
      hqAddress: "Beirut Digital District, Beirut, Lebanon",
      vatNumber: "LB-VAT-0001",
      primaryCurrency: "USD",
      usdToLbpRate: 89000,
    },
  });

  // 2. Users — one per role (idempotent). Then drop any other (test) users.
  const userId: Record<string, string> = {};
  for (const u of USERS) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    const row = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, status: "ACTIVE", companyId: COMPANY_ID },
      create: { name: u.name, email: u.email, passwordHash, role: u.role, status: "ACTIVE", companyId: COMPANY_ID },
    });
    userId[u.key] = row.id;
  }

  // 3. Wipe transactional data (clients cascade to everything client-scoped).
  await prisma.client.deleteMany({ where: { companyId: COMPANY_ID } });
  await prisma.inventoryItem.deleteMany({ where: { companyId: COMPANY_ID } });
  await prisma.supplier.deleteMany({ where: { companyId: COMPANY_ID } });
  await prisma.user.deleteMany({ where: { companyId: COMPANY_ID, email: { notIn: SEED_EMAILS } } });

  // 4. Suppliers + inventory (incl. low-stock & out-of-stock examples).
  const sunSupply = await prisma.supplier.create({ data: { companyId: COMPANY_ID, name: "SunSupply Co", email: "sales@sunsupply.example", phone: "+961 1 222 333" } });
  const voltTrade = await prisma.supplier.create({ data: { companyId: COMPANY_ID, name: "VoltTrade SARL", email: "info@volttrade.example", phone: "+961 3 444 555" } });
  const cedarParts = await prisma.supplier.create({ data: { companyId: COMPANY_ID, name: "Cedar Parts", email: "hello@cedarparts.example", phone: "+961 6 777 888" } });

  await prisma.inventoryItem.createMany({
    data: [
      { companyId: COMPANY_ID, name: "JA 550W Mono Panel", sku: "PNL-JA-550", category: "PANEL", brand: "JA Solar", stockQty: 180, minStock: 60, costPrice: 95, sellingPrice: 140, capacity: 550, warehouseZone: "A1", supplierId: sunSupply.id },
      { companyId: COMPANY_ID, name: "Jinko 555W Panel", sku: "PNL-JK-555", category: "PANEL", brand: "Jinko", stockQty: 40, minStock: 50, costPrice: 98, sellingPrice: 145, capacity: 555, warehouseZone: "A2", supplierId: sunSupply.id },
      { companyId: COMPANY_ID, name: "Deye 8kW Hybrid Inverter", sku: "INV-DY-8K", category: "INVERTER", brand: "Deye", stockQty: 6, minStock: 10, costPrice: 1200, sellingPrice: 1650, capacity: 8, warehouseZone: "B1", supplierId: voltTrade.id },
      { companyId: COMPANY_ID, name: "Solis 5kW Inverter", sku: "INV-SL-5K", category: "INVERTER", brand: "Solis", stockQty: 14, minStock: 8, costPrice: 780, sellingPrice: 1100, capacity: 5, warehouseZone: "B2", supplierId: voltTrade.id },
      { companyId: COMPANY_ID, name: "Pylontech 5kWh Battery", sku: "BAT-PY-5K", category: "BATTERY", brand: "Pylontech", stockQty: 0, minStock: 8, costPrice: 1800, sellingPrice: 2400, capacity: 5, warehouseZone: "C1", supplierId: voltTrade.id },
      { companyId: COMPANY_ID, name: "Dyness 10kWh Battery", sku: "BAT-DY-10K", category: "BATTERY", brand: "Dyness", stockQty: 9, minStock: 6, costPrice: 3200, sellingPrice: 4200, capacity: 10, warehouseZone: "C2", supplierId: voltTrade.id },
      { companyId: COMPANY_ID, name: "DC Cable 6mm² (100m)", sku: "CBL-DC-6", category: "CABLE", brand: "Nexans", stockQty: 35, minStock: 20, costPrice: 120, sellingPrice: 190, capacity: 25, warehouseZone: "D1", supplierId: cedarParts.id },
      { companyId: COMPANY_ID, name: "AC Cable 10mm² (100m)", sku: "CBL-AC-10", category: "CABLE", brand: "Nexans", stockQty: 12, minStock: 15, costPrice: 160, sellingPrice: 240, capacity: 25, warehouseZone: "D1", supplierId: cedarParts.id },
      { companyId: COMPANY_ID, name: "Tilt Mounting Rail Set", sku: "STR-RAIL-T", category: "STRUCTURE", brand: "K2 Systems", stockQty: 60, minStock: 25, costPrice: 55, sellingPrice: 90, capacity: 4, warehouseZone: "E1", supplierId: cedarParts.id },
      { companyId: COMPANY_ID, name: "Flat-roof Ballast Kit", sku: "STR-BAL-F", category: "STRUCTURE", brand: "K2 Systems", stockQty: 4, minStock: 10, costPrice: 70, sellingPrice: 120, capacity: 4, warehouseZone: "E2", supplierId: cedarParts.id },
      { companyId: COMPANY_ID, name: "DC Surge Protector", sku: "ACC-SPD-DC", category: "ACCESSORY", brand: "Schneider", stockQty: 48, minStock: 20, costPrice: 28, sellingPrice: 55, warehouseZone: "F1", supplierId: voltTrade.id },
      { companyId: COMPANY_ID, name: "Monitoring Gateway", sku: "ACC-MON-GW", category: "ACCESSORY", brand: "Solarman", stockQty: 7, minStock: 12, costPrice: 65, sellingPrice: 120, warehouseZone: "F2", supplierId: sunSupply.id },
    ],
  });

  // 5. Clients + their pipeline artefacts.
  let qNum = 0;
  let approvedIdx = 0;
  let installIdx = 0;

  for (const c of CLIENTS) {
    const idx = STATUS_ORDER.indexOf(c.status);
    const assignedEngineerId =
      c.assign === "tech" ? userId.tech : c.assign === "admin" ? userId.admin : c.assign === "sales" ? userId.sales : null;
    const techForProject = c.assign === "tech" ? userId.tech : null;
    const plans = buildPlans(c.daily, c.monthlyBill);
    const balanced = plans[1];

    const client = await prisma.client.create({
      data: {
        companyId: COMPANY_ID,
        createdById: userId.admin,
        name: c.name,
        phone: `+961 ${70 + (idx % 9)} ${100000 + CLIENTS.indexOf(c) * 137}`.slice(0, 18),
        location: c.location,
        propertyType: c.propertyType,
        budget: c.budget,
        status: c.status,
        refCode: c.ref,
        assignedEngineerId,
      },
    });

    // Site survey (SURVEY+)
    let surveyId: string | null = null;
    if (idx >= 1) {
      const survey = await prisma.siteSurvey.create({
        data: {
          clientId: client.id,
          createdById: userId.admin,
          monthlyBill: c.monthlyBill,
          dailyUsageKwh: c.daily,
          roofAreaM2: round1(c.daily * 3),
          irradiance: 5,
          generatorHoursPerDay: c.propertyType === "BUSINESS" ? 4 : 6,
          gridAvailabilityHours: 12,
          backupHours: 8,
          appliances: c.propertyType === "BUSINESS" ? ["Refrigeration", "Lighting", "Pumps"] : ["AC", "Fridge", "Lighting"],
          status: "COMPLETE",
        },
      });
      surveyId = survey.id;
    }

    // AI plans (PLAN_GENERATED+)
    let balancedPlanId: string | null = null;
    if (idx >= 2) {
      for (const p of plans) {
        const overBudget = p.estTotalCost > c.budget;
        const row = await prisma.aiPlan.create({
          data: {
            clientId: client.id,
            siteSurveyId: surveyId,
            tier: p.tier,
            isRecommended: p.tier === "BALANCED",
            systemSizeKw: p.systemSizeKw,
            panelCount: p.panelCount,
            inverterSizeKw: p.inverterSizeKw,
            batteryKwh: p.batteryKwh,
            estTotalCost: p.estTotalCost,
            estMonthlySavings: p.estMonthlySavings,
            paybackYears: p.paybackYears,
            installationNotes: `${p.tier} configuration for ${c.name}.`,
            features: p.features,
            warnings: overBudget ? [`${p.tier} plan exceeds the stated budget by $${(p.estTotalCost - c.budget).toLocaleString("en-US")}`] : [],
            rawAiResponse: p as unknown as Prisma.InputJsonValue,
            createdById: userId.admin,
          },
        });
        if (p.tier === "BALANCED") balancedPlanId = row.id;
      }
    }

    // Quotation (QUOTED+): SENT for QUOTED, APPROVED for APPROVED+
    if (idx >= 3 && balancedPlanId) {
      qNum += 1;
      const isApproved = idx >= 4;
      const items = lineItemsFromCost(balanced.estTotalCost, balanced.panelCount, balanced.inverterSizeKw, balanced.batteryKwh);
      const subtotal = round2(items.reduce((s, li) => s + li.qty * li.unitPrice, 0));
      const discount = round2(subtotal * 0.03);
      const vatPercent = 11;
      const net = subtotal - discount;
      const vatAmount = round2((net * vatPercent) / 100);
      const total = round2(net + vatAmount);
      // Spread approved quotations across the last 6 months for the revenue trend.
      const createdAt = isApproved ? monthsAgo(approvedIdx++ % 6) : new Date();
      await prisma.quotation.create({
        data: {
          clientId: client.id,
          aiPlanId: balancedPlanId,
          number: `Q-2026-${String(qNum).padStart(4, "0")}`,
          status: isApproved ? "APPROVED" : "SENT",
          validUntil: daysFromNow(30),
          subtotal,
          discount,
          vatPercent,
          vatAmount,
          total,
          crmNotes: isApproved ? "Approved by client." : "Sent for review.",
          sentChannels: ["email"],
          createdById: userId.admin,
          createdAt,
          lineItems: {
            create: items.map((li) => ({
              description: li.description,
              category: li.category,
              qty: li.qty,
              unitPrice: li.unitPrice,
              total: round2(li.qty * li.unitPrice),
            })),
          },
        },
      });
    }

    // Project (always)
    const project = await prisma.project.create({
      data: {
        clientId: client.id,
        stage: STATUS_TO_STAGE[c.status],
        kWp: idx >= 2 ? balanced.systemSizeKw : null,
        assignedTechnicianId: techForProject,
        createdById: userId.admin,
        history: {
          create: { toStage: STATUS_TO_STAGE[c.status], changedById: userId.admin },
        },
      },
    });

    // Installation (SCHEDULED+)
    if (idx >= 5) {
      const completed = idx >= 6;
      const completedDate = completed ? monthsAgo(installIdx++ % 6) : null;
      await prisma.installation.create({
        data: {
          projectId: project.id,
          technicianId: userId.tech,
          scheduledDate: completed ? completedDate : daysFromNow(7 + idx),
          completedDate,
          status: completed ? "COMPLETED" : "SCHEDULED",
          notes: completed ? "Installed and commissioned." : "Scheduled with the client.",
          createdById: userId.admin,
        },
      });
    }

    // Maintenance record (INSTALLED+)
    if (idx >= 6) {
      const isMaint = c.status === "MAINTENANCE";
      const installDate = monthsAgo(isMaint ? 14 : 2);
      const warrantyStart = installDate;
      const warrantyEnd = new Date(warrantyStart);
      // MAINTENANCE clients get a near-expiry / varied warranty; INSTALLED get a fresh 5y.
      warrantyEnd.setFullYear(warrantyEnd.getFullYear() + (isMaint ? 1 : 5));
      const health: HealthStatus = isMaint ? (c.ref === "SF-1020" ? "CRITICAL" : "ALERT") : "OPTIMIZED";
      const record = await prisma.maintenanceRecord.create({
        data: {
          clientId: client.id,
          installDate,
          lastServiceDate: monthsAgo(isMaint ? 2 : 1),
          warrantyStart,
          warrantyEnd,
          healthStatus: health,
          technicianNotes: isMaint ? "Under active monitoring." : "Operating normally.",
          createdById: userId.admin,
          visits: isMaint
            ? { create: { date: monthsAgo(2), technicianId: userId.tech, notes: "Routine inspection + cleaning." } }
            : undefined,
        },
      });
      void record;

      // Complaints for MAINTENANCE clients (Issue Reports feed + Pending Repairs).
      if (isMaint) {
        await prisma.complaint.create({
          data: {
            clientId: client.id,
            title: c.ref === "SF-1020" ? "Inverter fault code E04" : "Reduced output after dust storm",
            description: "Reported by client; awaiting technician visit.",
            priority: c.ref === "SF-1020" ? "URGENT" : "MEDIUM",
            status: "OPEN",
            createdById: userId.admin,
          },
        });
      }
    }
  }

  // Summary
  const [clients, items, quotes, projects] = await Promise.all([
    prisma.client.count({ where: { companyId: COMPANY_ID } }),
    prisma.inventoryItem.count({ where: { companyId: COMPANY_ID } }),
    prisma.quotation.count({ where: { client: { companyId: COMPANY_ID } } }),
    prisma.project.count({ where: { client: { companyId: COMPANY_ID } } }),
  ]);
  // eslint-disable-next-line no-console
  console.log(`\nSeeded: ${clients} clients, ${items} inventory items, ${quotes} quotations, ${projects} projects.`);
  // eslint-disable-next-line no-console
  console.log("Logins:  admin@solarflow.dev / Admin123!   sales@solarflow.dev / Sales123!   tech@solarflow.dev / Tech123!");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
