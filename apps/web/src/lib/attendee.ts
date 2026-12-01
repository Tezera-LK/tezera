// Small helpers the attendee pages share: which list an event belongs on, and when its review
// window is. Plain functions, safe for server and client code. Dates and prices reuse
// lib/provider.ts's helpers, so every role writes them the same way.
import type { Audience, MyEvent, Privacy } from "@/lib/data/attendee-types";
import { daysUntil, day } from "@/lib/provider";

// Reviews open when an event ends and close this many days later (C43's Reviews panel).
export const REVIEW_DAYS = 14;

// The day an event happens now: the new day if it was postponed.
export const eventDay = (e: MyEvent) => (e.change?.kind === "postponed" ? e.change.newDate : e.date);

// Which My events tab an event is under (C09, C42, C43), or null when it's on none: an Interested
// event that has passed, or a cancelled one whose day has gone.
export function myEventsTab(e: MyEvent, now: Date): "upcoming" | "interested" | "past" | null {
  const ahead = daysUntil(eventDay(e), now) >= 0;
  if (e.status === "interested") return ahead ? "interested" : null;
  if (ahead) return "upcoming";
  return e.change?.kind === "cancelled" ? null : "past";
}

// Where reviewing an event stands (C43): open with some days left, or closed.
export function reviewWindow(e: MyEvent, now: Date): { open: true; daysLeft: number } | { open: false } {
  const since = -daysUntil(eventDay(e), now);
  return since >= 1 && since <= REVIEW_DAYS ? { open: true, daysLeft: REVIEW_DAYS - since } : { open: false };
}

// The "Who can see" choices (C10, C11), in the order the dropdowns list them.
export const AUDIENCES: readonly Audience[] = ["everyone", "friends", "only-me"];
export const isAudience = (value: unknown): value is Audience => AUDIENCES.includes(value as Audience);

// The five privacy settings, in C10's and C11's order.
export const PRIVACY_KEYS: readonly (keyof Privacy)[] = ["profile", "going", "friendsList", "eventsAttended", "messages"];

// Why someone deletes their account (C66). Figma shows only "Pick a reason"; these are ours.
export const LEAVING_REASONS = ["I don't go to events much", "Too many notifications", "Privacy worries", "I made another account", "Something else"] as const;

// An account is deleted this many days after asking, unless they log back in (C66).
export const DELETE_AFTER_DAYS = 30;

// "What are you reporting?" and "Why?" in the Report dialog (C58), in Figma's order.
export const REPORT_KINDS = { user: "A user", event: "An event", post: "A post", message: "A message", review: "A review" } as const;
export type ReportKind = keyof typeof REPORT_KINDS;
export const isReportKind = (value: unknown): value is ReportKind => typeof value === "string" && value in REPORT_KINDS;
export const REPORT_REASONS = ["Spam or a scam", "Harassment or hate", "Fake event or wrong details", "Something else"] as const;

// "Mute for 8 hours" (C55).
export const MUTE_HOURS = 8;

// "Sat 13 Dec", with the year when it isn't this year: "Sat 13 Dec 2025" (C43)
export function dayWithYear(date: string, now: Date): string {
  const thisYear = now.toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }).slice(0, 4);
  return date.startsWith(thisYear) ? day(date) : `${day(date)} ${date.slice(0, 4)}`;
}
