import "server-only";
import { sampleAvailability } from "@/lib/data/portal-samples";
import type { MarkedDays } from "@/lib/data/portal-types";

// STAND-IN for the providers' availability calendars (F17, F42) while there's no backend (EN-03),
// kept in the dev server's memory like event-store.ts: the days each vendor or freelancer marked
// booked or unavailable, by provider id. Only lib/data/portal.ts uses it, and only in `next dev`.
// Resets when the dev server restarts.

const globalStore = globalThis as typeof globalThis & { __tezeraDevAvailability?: Record<string, MarkedDays[]> };

function availability(): Record<string, MarkedDays[]> {
  globalStore.__tezeraDevAvailability ??= sampleAvailability(new Date());
  return globalStore.__tezeraDevAvailability;
}

// One provider's marked days, as copies.
export function storedMarkedDays(providerId: string): MarkedDays[] {
  return structuredClone(availability()[providerId] ?? []);
}

// Replaces one provider's marked days.
export function saveStoredMarkedDays(providerId: string, days: MarkedDays[]) {
  availability()[providerId] = structuredClone(days);
}
