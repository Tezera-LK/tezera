import type { ReportKind, VerifiedRole } from "@/lib/data/admin-types";

// Wording the admin pages share (Reshan's admin wireframe). Kept in one place so EN-07-T4 can move
// it into translation files.

export const ROLE_NAME: Record<VerifiedRole, string> = {
  organiser: "Organiser",
  vendor: "Vendor",
  freelancer: "Freelancer",
};

export const REPORT_KIND: Record<ReportKind, string> = {
  event: "Event",
  review: "Review",
  user: "User",
  message: "Message",
  thread: "Thread",
  stall: "Stall",
  comment: "Comment",
};

// the queue filters' plural names
export const REPORT_KIND_PLURAL: Record<ReportKind, string> = {
  event: "Events",
  review: "Reviews",
  user: "Users",
  message: "Messages",
  thread: "Threads",
  stall: "Stalls",
  comment: "Comments",
};

export const SOON = "Comes with the admin backend";

const HOUR = 60 * 60 * 1000;

// How long ago, as the queues say it: "Just now", "5 hours", "1 day", "3 days".
export function formatAge(iso: string, now: Date): string {
  const hours = Math.floor((now.getTime() - new Date(iso).getTime()) / HOUR);
  if (hours < 1) return "Just now";
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"}`;
}

// "2 days ago", "5 hours ago"
export function formatAgo(iso: string, now: Date): string {
  const age = formatAge(iso, now);
  return age === "Just now" ? age : `${age} ago`;
}

// The verification queue's "Waiting" column: "Today", "1 day", "2 days".
export function formatWaiting(days: number): string {
  if (days <= 0) return "Today";
  return `${days} ${days === 1 ? "day" : "days"}`;
}

// "Good morning", "Good afternoon" or "Good evening", by the hour in Sri Lanka.
export function greeting(now: Date): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Colombo" }).format(now));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// "Tuesday 1 December"
export function longDate(now: Date): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Colombo" }).format(now);
}

// "Sun 29 Nov"
export function dayDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Colombo" }).format(new Date(iso));
}
