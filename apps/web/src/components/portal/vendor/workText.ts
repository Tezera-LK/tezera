// Words and formats the vendor's and freelancer's work pages share (Figma F47–F73), in one place
// for the translation files (EN-07-T4).
import { dayIso } from "@/lib/bookings";
import type { BookingRequest, EventOrganiser, PaymentPart } from "@/lib/data/portal-types";
import { daysFrom, formatDayMonth, formatShortDate, formatTime } from "@/lib/format";
import { lkr } from "./vendorText";

export { lkr };

// "18:00" → "6:00 PM". Worked out by hand: a made-up date would pick up the old Sri Lanka offsets.
export function clock(time: string): string {
  const [h, m] = time.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// "2026-12-12" → "Sat 12 Dec"
export const day = (date: string) => (date ? formatDayMonth(dayIso(date)) : "");

// "2026-12-12" → "12 Dec"
export const shortDay = (date: string) => (date ? formatShortDate(dayIso(date)) : "");

// "Sat 12 Dec · 4:00 PM – 11:30 PM" (F08)
export const dateAndTimes = (r: Pick<BookingRequest, "date" | "startTime" | "endTime">) =>
  [day(r.date), [clock(r.startTime), clock(r.endTime)].filter(Boolean).join(" – ")].filter(Boolean).join(" · ");

// "today, 9:12 AM", "yesterday", "Mon 30 Nov" (F47's "received today, 9:12 AM")
export function whenSaid(iso: string, now: Date): string {
  const days = daysFrom(now, iso);
  if (days === 0) return `today, ${formatTime(iso)}`;
  if (days === -1) return "yesterday";
  return formatShortDate(iso);
}

// "2 Nov · 9:12 AM" (F51's timeline)
export const stampShort = (iso: string) => `${formatShortDate(iso)} · ${formatTime(iso)}`;

// The organiser's short name in buttons, "Message Islander Events Lanka"
export const message = (organiser: EventOrganiser) => `Message ${organiser.name}`;

// "Deposit · 30%" for a deposit, else the part's own label ("Final instalment")
export function partTitle(part: PaymentPart, index: number, total: number): string {
  if (index !== 0 || part.label !== "Deposit" || total <= 0) return part.label;
  return `Deposit · ${Math.round((part.amountLkr / total) * 100)}%`;
}

// "LKR 54,000 · when you accept", "LKR 126,000 · due Thu 10 Dec"
export function partLine(part: PaymentPart, accept = "when you accept"): string {
  return `${lkr(part.amountLkr)} · ${part.due ? `due ${day(part.due)}` : accept}`;
}

// a service in lower case mid-sentence: "stage photography"
export const lower = (service: string) => (service ? service.charAt(0).toLowerCase() + service.slice(1) : "");
