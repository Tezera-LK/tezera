// Small helpers the attendee pages share: which list an event belongs on, and when its review
// window is. Plain functions, safe for server and client code. Dates and prices reuse
// lib/provider.ts's helpers, so every role writes them the same way.
import type { AttendeeEvent, Audience, EventScores, FeedEvent, MyEvent, Privacy, StallScores } from "@/lib/data/attendee-types";
import { daysUntil, day, lkr } from "@/lib/provider";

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

// A Going or Interested value from a server action, or null (take it back). Arguments bound to a
// server action come from the browser, so anything else is refused before it's saved.
export const isEventStatusOrNull = (value: unknown): value is "going" | "interested" | null =>
  value === null || value === "going" || value === "interested";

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

// ---------- Reviews (C16, C44, C47) ----------

// C16's scores, in Figma's order. Facilities is the optional one.
export const EVENT_PARTS: readonly { key: keyof EventScores; label: string; optional?: boolean }[] = [
  { key: "organisation", label: "Organisation" },
  { key: "value", label: "Value for money" },
  { key: "overall", label: "Overall experience" },
  { key: "facilities", label: "Facilities: toilets, queues, food", optional: true },
];
export const STALL_PARTS: readonly { key: keyof StallScores; label: string }[] = [
  { key: "quality", label: "Quality" },
  { key: "value", label: "Value for money" },
  { key: "service", label: "Service" },
];

// The stars a review shows: the average of the event's scores, leaving out an unrated facilities
// score, to one decimal (C44's "★ 4.3").
export function reviewStars(scores: EventScores): number {
  const given = [scores.organisation, scores.value, scores.overall, scores.facilities].filter((n) => n > 0);
  return Math.round((given.reduce((a, b) => a + b, 0) / given.length) * 10) / 10;
}

// The last day a review can be written or edited (C16's "closes … on Fri 18 Dec").
export const reviewClosesOn = (e: MyEvent) => new Date(Date.parse(`${eventDay(e)}T12:00:00+05:30`) + REVIEW_DAYS * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });

// ---------- Home feed (C05, C23) ----------

// C23's choices, in Figma's order. "Pick dates" needs a date picker, so it isn't offered yet.
export const FEED_DATES = { any: "Any time", today: "Today", weekend: "This weekend", week: "Next 7 days", month: "This month" } as const;
export const FEED_DISTRICTS = ["Colombo", "Gampaha", "Kalutara", "Kandy", "Galle"] as const;
export const FEED_PRICES = { free: "Free", under2000: "Under LKR 2,000", mid: "LKR 2,000 – 5,000", over5000: "Over LKR 5,000" } as const;
export const FEED_CATEGORIES = ["Music", "Food", "Comedy", "Tech", "Sports", "Theatre", "Culture", "Family"] as const;

export type FeedFilters = { date: keyof typeof FEED_DATES; district: string | null; price: keyof typeof FEED_PRICES | null; categories: string[] };

// Reads C23's filters from the address (?date=&district=&price=&category=…), ignoring anything else.
export function readFeedFilters(q: Record<string, string | string[] | undefined>): FeedFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
  const date = one(q.date);
  const price = one(q.price);
  const district = one(q.district);
  return {
    date: date && date in FEED_DATES ? (date as FeedFilters["date"]) : "any",
    district: district && (FEED_DISTRICTS as readonly string[]).includes(district) ? district : null,
    price: price && price in FEED_PRICES ? (price as FeedFilters["price"]) : null,
    categories: many(q.category).filter((c) => (FEED_CATEGORIES as readonly string[]).includes(c)),
  };
}

// Whether a feed event passes C23's filters.
export function feedMatches(e: Pick<FeedEvent, "date" | "priceLkr" | "district" | "category">, f: FeedFilters, now: Date): boolean {
  const days = daysUntil(e.date, now);
  if (days < 0) return false;
  // Saturday or Sunday of this week (today counts if it's one)
  const weekday = new Date(`${e.date}T12:00:00+05:30`).getUTCDay();
  const dateOk =
    f.date === "any" ||
    (f.date === "today" && days === 0) ||
    (f.date === "weekend" && days <= 6 && (weekday === 0 || weekday === 6)) ||
    (f.date === "week" && days <= 7) ||
    (f.date === "month" && e.date.slice(0, 7) === now.toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }).slice(0, 7));
  const priceOk =
    !f.price ||
    (f.price === "free" && e.priceLkr === 0) ||
    (f.price === "under2000" && e.priceLkr < 2_000) ||
    (f.price === "mid" && e.priceLkr >= 2_000 && e.priceLkr <= 5_000) ||
    (f.price === "over5000" && e.priceLkr > 5_000);
  return dateOk && priceOk && (!f.district || e.district === f.district) && (f.categories.length === 0 || f.categories.includes(e.category));
}

// "1.2k", "410" (C26's likes)
export const compactCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));

// "Sat 13 Dec", with the year when it isn't this year: "Sat 13 Dec 2025" (C43)
export function dayWithYear(date: string, now: Date): string {
  const thisYear = now.toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }).slice(0, 4);
  return date.startsWith(thisYear) ? day(date) : `${day(date)} ${date.slice(0, 4)}`;
}

// ---------- Event pages (C06–C08, C30–C41) ----------

// "Free" or "LKR 3,500" (C05)
export const price = (priceLkr: number) => (priceLkr === 0 ? "Free" : lkr(priceLkr));

// The day a catalogue event happens now: the new day if it was postponed.
export const catalogueDay = (e: AttendeeEvent) => (e.change?.kind === "postponed" ? e.change.newDate : e.date);

// Still to come and not cancelled: what Explore lists (C06).
export const isUpcoming = (e: AttendeeEvent, now: Date) => e.change?.kind !== "cancelled" && daysUntil(catalogueDay(e), now) >= 0;

// When an event starts now: a late start's new time, on a postponed event's new day.
export const startTime = (e: AttendeeEvent) => (e.change?.kind === "late" ? e.change.newTime : e.startTime);

// "Add to calendar" (C37): a Google Calendar link and an .ics file, both in UTC. An end before the
// start runs past midnight.
export function calendarLinks(e: AttendeeEvent, where: string): { google: string; ics: string } {
  const utc = (date: string, time: string, nextDay = false) => {
    const t = new Date(`${date}T${time}:00+05:30`).getTime() + (nextDay ? 86_400_000 : 0);
    return new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  };
  const date = catalogueDay(e);
  const start = utc(date, startTime(e));
  const end = utc(date, e.endTime, e.endTime < startTime(e));
  const google = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${start}/${end}`, details: where, location: e.address })}`;
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tezera//EN", "BEGIN:VEVENT", `UID:${e.id}@tezera.lk`, `DTSTAMP:${start}`, `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${e.title}`, `LOCATION:${e.address.replace(/,/g, "\\,")}`, `URL:${where}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  return { google, ics: `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}` };
}

// The event page's tabs (C07, C30–C34), in Figma's order.
export const EVENT_TABS = { about: "About", know: "Know before you go", lineup: "Line-up", stalls: "Stalls", qa: "Q&A", board: "Board" } as const;
export type EventTab = keyof typeof EVENT_TABS;
