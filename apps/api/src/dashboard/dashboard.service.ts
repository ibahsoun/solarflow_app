import { Injectable } from "@nestjs/common";
import type {
  BudgetSegment,
  DashboardOverviewDto,
  PlanTier,
} from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthenticatedUser } from "../auth/auth.types";

const MONTHS = 6;

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function lastMonths(n: number): string[] {
  const now = new Date();
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    keys.push(monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)));
  }
  return keys;
}

function budgetBand(budget: number): BudgetSegment {
  if (budget >= 50000) return "ENTERPRISE";
  if (budget >= 15000) return "SME";
  return "RESIDENTIAL";
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(user: AuthenticatedUser): Promise<DashboardOverviewDto> {
    const companyId = user.companyId;
    const clientScope = { companyId, deletedAt: null };
    const isTechnician = user.role === "TECHNICIAN";

    const [totalClients, activeQuotes, installed, maintenance, revenueAgg, capacityAgg] =
      await this.prisma.$transaction([
        this.prisma.client.count({ where: clientScope }),
        this.prisma.quotation.count({
          where: { status: { in: ["DRAFT", "SENT"] }, client: clientScope },
        }),
        this.prisma.project.count({ where: { stage: "INSTALLED", client: clientScope } }),
        this.prisma.maintenanceRecord.count({ where: { client: clientScope } }),
        this.prisma.quotation.aggregate({
          _sum: { total: true },
          where: { status: "APPROVED", client: clientScope },
        }),
        this.prisma.project.aggregate({
          _sum: { kWp: true },
          where: { stage: "INSTALLED", client: clientScope },
        }),
      ]);

    const revenueValue = revenueAgg._sum.total ? revenueAgg._sum.total.toNumber() : 0;

    const stats: DashboardOverviewDto["stats"] = {
      totalClients,
      activeQuotes,
      installed,
      maintenance,
      // Financials are hidden for Technicians (limited dashboard, §8).
      revenue: isTechnician ? null : revenueValue.toFixed(2),
      totalCapacityKwp: capacityAgg._sum.kWp ?? 0,
    };

    const months = lastMonths(MONTHS);

    // ── Monthly revenue trends (APPROVED quotations) — hidden for Technicians.
    const revenueTrends = isTechnician ? [] : months.map((month) => ({ month, revenue: 0 }));
    if (!isTechnician) {
      const approved = await this.prisma.quotation.findMany({
        where: { status: "APPROVED", client: clientScope },
        select: { total: true, createdAt: true },
      });
      for (const q of approved) {
        const point = revenueTrends.find((p) => p.month === monthKey(q.createdAt));
        if (point) point.revenue += q.total.toNumber();
      }
    }

    // ── Installation velocity (completed installs, Residential vs Business).
    const velocity = months.map((month) => ({ month, residential: 0, business: 0 }));
    const completed = await this.prisma.installation.findMany({
      where: { status: "COMPLETED", completedDate: { not: null }, project: { client: clientScope } },
      select: { completedDate: true, project: { select: { client: { select: { propertyType: true } } } } },
    });
    for (const inst of completed) {
      if (!inst.completedDate) continue;
      const point = velocity.find((p) => p.month === monthKey(inst.completedDate as Date));
      if (!point) continue;
      if (inst.project.client.propertyType === "BUSINESS") point.business += 1;
      else point.residential += 1;
    }

    // ── Budget segments (hidden for Technicians — financial).
    let budgetSegments: DashboardOverviewDto["budgetSegments"] = [];
    if (!isTechnician) {
      const clients = await this.prisma.client.findMany({
        where: { ...clientScope, budget: { not: null } },
        select: { budget: true },
      });
      const counts: Record<BudgetSegment, number> = { ENTERPRISE: 0, SME: 0, RESIDENTIAL: 0 };
      for (const c of clients) {
        if (c.budget) counts[budgetBand(c.budget.toNumber())] += 1;
      }
      budgetSegments = (["ENTERPRISE", "SME", "RESIDENTIAL"] as BudgetSegment[]).map((segment) => ({
        segment,
        count: counts[segment],
      }));
    }

    // ── Popular configuration packages (AI plan tier distribution).
    const grouped = await this.prisma.aiPlan.groupBy({
      by: ["tier"],
      where: { client: clientScope },
      _count: { _all: true },
    });
    const tierCounts = new Map(grouped.map((g) => [g.tier as PlanTier, g._count._all]));
    const popularPackages = (["ECONOMY", "BALANCED", "PREMIUM"] as PlanTier[]).map((tier) => ({
      tier,
      count: tierCounts.get(tier) ?? 0,
    }));

    return { stats, revenueTrends, installationVelocity: velocity, budgetSegments, popularPackages };
  }
}
