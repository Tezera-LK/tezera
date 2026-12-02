// Words and formats the vendor's and freelancer's pages share (V07, V14, V74–V89, F07–F89), in
// one place for the translation files (EN-07-T4).
import type { ManagedEvent, StallSlot } from "@/lib/data/portal-types";
import { formatCount, formatDayMonth, formatShortDate, formatTime } from "@/lib/format";
import type { ChipTone } from "../Chip";
import { hasEnded } from "../events/eventText";

export const lkr = (n: number) => `LKR ${formatCount(n)}`;

// A date input's "2026-12-05" → "Sat 5 Dec"; noon keeps it on that day in any time zone.
export const dayLabel = (date: string) => (date ? formatDayMonth(`${date}T12:00:00+05:30`) : "");

// "just now", "20 min ago", "3 hours ago", "yesterday", "3 days ago" (V89)
export function ago(iso: string, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60_000);
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

// The event's status tag (V07, V88): "On time", "Running late · 6:45 PM", "Postponed"…
export function eventState(event: ManagedEvent): { label: string; tone: ChipTone; dot: boolean } {
  if (event.status === "cancelled") return { label: "Cancelled", tone: "danger", dot: true };
  if (hasEnded(event)) return { label: "Ended", tone: "neutral", dot: false };
  if (event.status === "postponed") return { label: "Postponed", tone: "neutral", dot: false };
  if (event.liveStatus?.kind === "late") return { label: `Running late · ${formatTime(event.liveStatus.newStartAt)}`, tone: "warn", dot: true };
  return { label: "On time", tone: "good", dot: true };
}

// "Music · concert" → "Music": the first word of the category, for the white pill (F07)
export const categoryWord = (event: ManagedEvent) => event.category.split(" · ")[0] ?? "";

// One slot's line in V07's Stall slots panel: "LKR 15,000 · apply by 5 Dec"
export const slotLine = (slot: StallSlot) => `${lkr(slot.feeLkr)} · apply by ${formatShortDate(`${slot.closesOn}T12:00:00+05:30`)}`;
