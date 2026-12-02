import type { BookingRequest, JobPost, JobQuote, PaymentPart } from "@/lib/data/portal-types";
import { colomboDay } from "@/lib/format";
import { totalOf } from "@/lib/hiring";

// Helpers the vendor's and freelancer's work pages (Figma F47–F73, V08–V17) and their actions
// share. The organiser's side of the same records is lib/hiring.ts and lib/bookings.ts.

// Providers reply to a request within 48 hours to keep their response rate up (F47, F08).
export const REPLY_HOURS = 48;

// Where a request sits on Booking requests (F47): New (waiting for you), Quotes sent (waiting for
// the organiser), Accepted (a booking) or Declined (by you, or your quote by them; and cancelled).
export type RequestGroup = "new" | "quoted" | "accepted" | "declined";

export function requestGroup(request: BookingRequest): RequestGroup {
  switch (request.status) {
    case "waiting":
      return "new";
    case "quoted":
      return "quoted";
    case "accepted":
      return "accepted";
    default:
      return "declined";
  }
}

// Where a booking sits on My bookings (F12): Upcoming, Completed (the organiser marked it, O88) or
// Cancelled. null for a request that isn't a booking.
export type BookingGroup = "upcoming" | "completed" | "cancelled";

export function bookingGroup(request: BookingRequest): BookingGroup | null {
  if (request.status === "cancelled") return "cancelled";
  if (request.status !== "accepted") return null;
  return request.completedAt ? "completed" : "upcoming";
}

// What the booking costs: the provider's quote once accepted, else the organiser's budget.
export const agreedPrice = (request: BookingRequest) => (request.quote ? request.quote.priceLkr : request.budgetLkr);

// The payments as they stand: a quote's while it's the answer, else the request's.
export const paymentsOf = (request: BookingRequest): PaymentPart[] =>
  request.status === "quoted" && request.quote ? request.quote.payments : request.payments;

// A deposit's share of the price: "30%"
export function share(part: number, total: number): string {
  return total > 0 ? `${Math.round((part / total) * 100)}%` : "";
}

// Hours left to reply to a new request (F47 "26 hours left"); 0 once the 48 hours are up.
export function hoursLeft(request: BookingRequest, now: Date): number {
  const left = Date.parse(request.sentAt) + REPLY_HOURS * 3_600_000 - now.getTime();
  return Math.max(0, Math.ceil(left / 3_600_000));
}

// The share of requests in the last 90 days answered within 48 hours (F47's Response rate, which
// feeds the rank score). null when nothing came in.
export function responseRate(requests: BookingRequest[], now: Date): number | null {
  const since = now.getTime() - 90 * 86_400_000;
  const recent = requests.filter((r) => !r.fromJob && Date.parse(r.sentAt) >= since);
  // a request still inside its 48 hours doesn't count yet
  const due = recent.filter((r) => r.answeredAt !== null || hoursLeft(r, now) === 0);
  if (due.length === 0) return null;
  const inTime = due.filter((r) => r.answeredAt && Date.parse(r.answeredAt) - Date.parse(r.sentAt) <= REPLY_HOURS * 3_600_000);
  return Math.round((inTime.length / due.length) * 100);
}

// Your quote on a job post, if you sent one.
export const myQuote = (job: JobPost, providerId: string): JobQuote | null => job.quotes.find((q) => q.providerId === providerId) ?? null;

// Where your application stands (F59): waiting, accepted, not chosen or withdrawn; null if you
// never applied.
export type ApplicationState = "waiting" | "accepted" | "not-chosen" | "withdrawn";

export function applicationState(job: JobPost, providerId: string): ApplicationState | null {
  const quote = myQuote(job, providerId);
  if (quote) return quote.status === "open" ? "waiting" : quote.status;
  return (job.withdrawn ?? []).some((w) => w.providerId === providerId) ? "withdrawn" : null;
}

// A job post still takes quotes: open and not past its deadline.
export const takesQuotes = (job: JobPost, now = new Date()) => job.status === "open" && Date.parse(job.closesAt) > now.getTime();

// The cancellation terms a provider can tick on a quote (F09, F11), as stored on the quote:
// "Deposit kept if they cancel within 7 days · Full refund if you cancel".
export const CANCEL_TERMS = [
  { key: "late7", title: "If the organiser cancels within 7 days", detail: "You keep the deposit", text: "Deposit kept if they cancel within 7 days" },
  { key: "late72", title: "If the organiser cancels within 72 hours", detail: "You keep 50% of the total", text: "50% kept if they cancel within 72 hours" },
  { key: "you", title: "If you cancel", detail: "Full refund of anything paid", text: "Full refund if you cancel" },
] as const;

export const cancellationText = (keys: string[]) =>
  CANCEL_TERMS.filter((t) => keys.includes(t.key))
    .map((t) => t.text)
    .join(" · ");

// The cancellation line a provider reads on a request or booking (F08, F13): the quote's own terms
// when there is one, else Tezera's default.
export function cancellationOf(request: BookingRequest): string {
  return request.quote?.cancellation || "Deposit kept if they cancel within 7 days · Full refund if you cancel";
}

// What's wrong with a quote's payments (F55): each field's message, and the totals for the panel.
export type QuoteCheck = { errors: Record<string, string>; total: number };

export function checkPayments(price: number, payments: PaymentPart[], eventDate: string, today = colomboDay(new Date())): QuoteCheck {
  const errors: Record<string, string> = {};
  const total = totalOf(payments.filter((p) => Number.isFinite(p.amountLkr)));
  if (!Number.isFinite(price) || price <= 0) errors.price = "Add your price in rupees.";
  payments.forEach((p, i) => {
    if (!Number.isFinite(p.amountLkr) || p.amountLkr <= 0) errors[`pay${i}`] = "Add an amount.";
    if (p.due && p.due > eventDate) errors[`due${i}`] = `Must be before the event on ${eventDate}`;
    else if (p.due && p.due < today) errors[`due${i}`] = "Pick a day that hasn't passed.";
  });
  if (Number.isFinite(price) && price > 0 && !Object.keys(errors).some((k) => k.startsWith("pay")) && total !== price) {
    errors.total = String(price - total);
  }
  return { errors, total };
}
