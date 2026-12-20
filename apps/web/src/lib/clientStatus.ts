import type { ClientStatus } from "@solarflow/shared";
import type { StatTone } from "../components/ui";

/** Maps a client lifecycle status to a StatChip tone. */
export const CLIENT_STATUS_TONE: Record<ClientStatus, StatTone> = {
  LEAD: "warning",
  SURVEY: "info",
  PLAN_GENERATED: "info",
  QUOTED: "neutral",
  APPROVED: "success",
  SCHEDULED: "info",
  INSTALLED: "success",
  MAINTENANCE: "warning",
};

export function initialsOf(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
