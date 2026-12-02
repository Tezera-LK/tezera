"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, type Session } from "@/lib/auth/session";
import { OUTSIDE_TEZERA, dayIso, paymentStates } from "@/lib/bookings";
import {
  getMyHireProvider,
  getMyJob,
  getMyRequest,
  listMyMarkedDays,
  listMyPaymentRecords,
  recordMyPayment,
  saveMyMarkedDays,
  updateMyJob,
  updateMyRequest,
} from "@/lib/data/portal";
import type { BookingRequest, PaymentPart } from "@/lib/data/portal-types";
import { colomboDay } from "@/lib/format";
import { readLkr } from "@/lib/hiring";
import { cancellationText, checkPayments, takesQuotes } from "@/lib/provider-work";
import { routes } from "@/lib/routes";

// The vendor's and freelancer's work actions (Figma F48–F73, F11, F42). Each reads the form, checks
// it, saves through lib/data/portal.ts into the SAME records the organiser pages read, clears both
// sides' pages, and goes on. When something's wrong it goes back with ?error=… (and, on the long
// forms, what was typed), so the page can say what.

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

const withQuery = (path: string, query: Record<string, string>) => `${path}?${new URLSearchParams(query)}`;

// Clears every page, on both sides, that shows this request or booking.
function refreshRequest(request: Pick<BookingRequest, "id" | "eventId" | "fromJob">) {
  revalidatePath(routes.vendorArea.requests);
  revalidatePath(routes.vendorArea.request(request.id));
  revalidatePath(routes.vendorArea.bookings);
  revalidatePath(routes.vendorArea.booking(request.id));
  revalidatePath(routes.vendorArea.availability);
  revalidatePath(routes.vendorArea.event(request.eventId));
  // the organiser's request (O78), booking (O22), Hiring tab (O14), payments (O60) and dashboard
  revalidatePath(routes.bookingRequest(request.id));
  revalidatePath(routes.booking(request.id));
  revalidatePath(routes.eventHiring(request.eventId));
  revalidatePath(routes.manageEvent(request.eventId));
  revalidatePath(routes.hiring);
  revalidatePath(routes.payments);
  revalidatePath(routes.dashboard);
}

function refreshJob(jobId: string, eventId: string) {
  revalidatePath(routes.vendorArea.jobs);
  revalidatePath(routes.vendorArea.job(jobId));
  // the organiser's compare page (O21) and Hiring tab (O14)
  revalidatePath(routes.job(jobId));
  revalidatePath(routes.eventHiring(eventId));
  revalidatePath(routes.hiring);
}

async function loadRequest(id: string) {
  const session = await requireRole("vendor", "freelancer");
  const found = await getMyRequest(session, id);
  if (!found) redirect(routes.vendorArea.requests);
  return { session, ...found };
}

async function save(session: Session, request: BookingRequest, patch: Partial<BookingRequest>, back: string) {
  const result = await updateMyRequest(session, request.id, patch);
  if (!result.ok) redirect(withQuery(back, { error: "save" }));
  refreshRequest(request);
}

// ---------- Booking requests (F48, F50, F09, F55, F51) ----------

// "Accept booking" (F48): ticking "I agree" makes it a booking on the organiser's terms. Locked
// until you're verified (F46). The day shows as booked on your calendar (F17) and to organisers.
export async function acceptRequest(requestId: string, form: FormData) {
  const { session, request } = await loadRequest(requestId);
  const page = routes.vendorArea.request(requestId);
  if (request.status !== "waiting") redirect(page);
  const me = await getMyHireProvider(session);
  if (!me?.verified) redirect(withQuery(page, { error: "verify" }));
  if (form.get("agree") !== "on") redirect(withQuery(page, { dialog: "accept", error: "agree" }));
  await save(session, request, { status: "accepted", answeredAt: new Date().toISOString() }, page);
  redirect(withQuery(page, { done: "accepted" }));
}

const DECLINE_REASONS: Record<string, string> = {
  busy: "Not free that day",
  budget: "Budget is too low",
  service: "Not a service I offer",
  other: "Other",
};

// "Decline request" (F50): the organiser is told; they see the reason only with a note.
export async function declineRequest(requestId: string, form: FormData) {
  const { session, request } = await loadRequest(requestId);
  const page = routes.vendorArea.request(requestId);
  if (request.status !== "waiting") redirect(page);
  const reason = DECLINE_REASONS[field(form, "reason")];
  const note = field(form, "note");
  if (!reason) redirect(withQuery(page, { dialog: "decline", error: "reason" }));
  if (note.length > 500) redirect(withQuery(page, { dialog: "decline", error: "note" }));
  await save(session, request, { status: "declined", answeredAt: new Date().toISOString(), declineReason: reason, declineNote: note }, page);
  redirect(withQuery(routes.vendorArea.requests, { tab: "declined" }));
}

// The payments a quote form sends: the deposit (as a share of the price, or an amount) and up to
// three instalments, each with its due day. An empty due day on the deposit means "when they accept".
function readPayments(form: FormData, price: number): PaymentPart[] {
  const depositText = field(form, "deposit");
  const deposit = depositText.endsWith("%") ? Math.round((price * Number(depositText.replace(/[^\d.]/g, ""))) / 100) : readLkr(depositText);
  const parts: PaymentPart[] = [{ label: "Deposit", amountLkr: deposit, due: field(form, "depositDue") }];
  for (let i = 1; i <= 3; i++) {
    const amount = field(form, `pay${i}`);
    if (!amount && i > 1) continue;
    parts.push({ label: i === 1 && !field(form, "pay2") ? "Final instalment" : `Instalment ${i}`, amountLkr: readLkr(amount), due: field(form, `due${i}`) });
  }
  return parts;
}

// The form's own fields, to send back when something's wrong (F55 keeps what was typed).
function echo(form: FormData, names: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of names) out[name] = field(form, name);
  out.cancel = form.getAll("cancel").map(String).join(",");
  return out;
}

const QUOTE_FIELDS = ["price", "includes", "deposit", "depositDue", "pay1", "due1", "pay2", "due2", "pay3", "due3", "message"];

// "Send quote" (F09). The payments have to add up to the price and be due before the event (F55).
// It waits on the organiser's request page (O78) until they accept or decline.
export async function sendQuote(requestId: string, form: FormData) {
  const { session, request } = await loadRequest(requestId);
  const back = routes.vendorArea.quote(requestId);
  if (request.status !== "waiting" && request.status !== "quoted") redirect(routes.vendorArea.request(requestId));
  const price = readLkr(field(form, "price"));
  const payments = readPayments(form, price);
  const message = field(form, "message");
  const { errors } = checkPayments(price, payments, request.date, colomboDay(new Date()));
  if (message.length > 1000) errors.message = "Keep the message under 1,000 characters.";
  if (Object.keys(errors).length > 0) redirect(withQuery(back, { ...echo(form, QUOTE_FIELDS), check: "1" }));

  const now = new Date().toISOString();
  await save(
    session,
    request,
    {
      status: "quoted",
      answeredAt: now,
      quote: {
        priceLkr: price,
        includes: field(form, "includes"),
        payments,
        cancellation: cancellationText(form.getAll("cancel").map(String)),
        message,
        sentAt: now,
      },
    },
    back,
  );
  redirect(routes.vendorArea.request(requestId));
}

// "Withdraw quote" (F51): the request goes back to New, as if you hadn't answered yet.
export async function withdrawQuote(requestId: string) {
  const { session, request } = await loadRequest(requestId);
  if (request.status !== "quoted") redirect(routes.vendorArea.request(requestId));
  await save(session, request, { status: "waiting", answeredAt: null, quote: null }, routes.vendorArea.request(requestId));
  redirect(routes.vendorArea.request(requestId));
}

// ---------- Job posts (F11, F58, F59, F10) ----------

async function loadJob(id: string) {
  const session = await requireRole("vendor", "freelancer");
  const [found, me] = await Promise.all([getMyJob(session, id), getMyHireProvider(session)]);
  if (!found || !me) redirect(routes.vendorArea.jobs);
  return { session, me, ...found };
}

const APPLY_FIELDS = ["price", "deposit", "pay1", "due1", "pay2", "due2", "pay3", "due3", "message"];

// "Send application" (F11): your quote joins the post's quotes, which the organiser compares (O21).
// Sending again before they decide replaces it ("Edit your quote", F58).
export async function applyToJob(jobId: string, form: FormData) {
  const { session, me, job } = await loadJob(jobId);
  const back = routes.vendorArea.apply(jobId);
  if (!takesQuotes(job)) redirect(withQuery(routes.vendorArea.job(jobId), { error: "closed" }));
  const mine = job.quotes.find((q) => q.providerId === me.id);
  if (mine && mine.status !== "open") redirect(routes.vendorArea.job(jobId));

  const price = readLkr(field(form, "price"));
  const payments = readPayments(form, price);
  const message = field(form, "message");
  const { errors } = checkPayments(price, payments, job.date, colomboDay(new Date()));
  if (message.length < 3 || message.length > 1000) errors.message = "Write a short message, 3 to 1,000 characters.";
  if (Object.keys(errors).length > 0) redirect(withQuery(back, { ...echo(form, APPLY_FIELDS), check: "1" }));

  const quote = {
    id: mine?.id ?? `q-${Date.now().toString(36)}`,
    providerId: me.id,
    priceLkr: price,
    message,
    status: "open" as const,
    payments,
    cancellation: cancellationText(form.getAll("cancel").map(String)),
    sentAt: new Date().toISOString(),
  };
  const result = await updateMyJob(session, jobId, {
    quotes: mine ? job.quotes.map((q) => (q.id === mine.id ? quote : q)) : [...job.quotes, quote],
    // applying again after withdrawing clears the old withdrawal
    withdrawn: (job.withdrawn ?? []).filter((w) => w.providerId !== me.id),
  });
  if (!result.ok) redirect(withQuery(back, { error: "save" }));
  refreshJob(jobId, job.eventId);
  redirect(withQuery(routes.vendorArea.job(jobId), { sent: "1" }));
}

// "Withdraw" (F58, F59): your quote leaves the organiser's compare page, and shows as Withdrawn.
export async function withdrawApplication(jobId: string) {
  const { session, me, job } = await loadJob(jobId);
  const mine = job.quotes.find((q) => q.providerId === me.id && q.status === "open");
  if (!mine) redirect(routes.vendorArea.job(jobId));
  await updateMyJob(session, jobId, {
    quotes: job.quotes.filter((q) => q.id !== mine.id),
    withdrawn: [...(job.withdrawn ?? []), { providerId: me.id, priceLkr: mine.priceLkr, at: new Date().toISOString() }],
  });
  refreshJob(jobId, job.eventId);
  redirect(withQuery(routes.vendorArea.jobs, { tab: "applications" }));
}

// "Save" (F10, F57): keeps the post on My applications' Saved tab; again to unsave.
export async function toggleSaveJob(jobId: string, form: FormData) {
  const { session, me, job } = await loadJob(jobId);
  const saved = job.savedBy ?? [];
  await updateMyJob(session, jobId, { savedBy: saved.includes(me.id) ? saved.filter((id) => id !== me.id) : [...saved, me.id] });
  refreshJob(jobId, job.eventId);
  const back = field(form, "back");
  redirect(back.startsWith("/vendor/") ? back : routes.vendorArea.job(jobId));
}

// ---------- Bookings (F63, F65, F67, F68, F72, F73) ----------

async function loadBooking(id: string) {
  const found = await loadRequest(id);
  if (found.request.status !== "accepted") redirect(routes.vendorArea.booking(id));
  return found;
}

const CANCEL_REASONS: Record<string, string> = {
  illness: "Illness or emergency",
  double: "Double booked",
  brief: "The organiser changed the brief",
  other: "Other",
};

// "Cancel booking" (F63): everything the organiser paid is refunded (your terms: full refund if you
// cancel), the day is free again, and inside 7 days of the event it shows on your profile. The
// organiser sees it as cancelled by the provider (O85).
export async function cancelBooking(bookingId: string, form: FormData) {
  const { session, request } = await loadBooking(bookingId);
  const page = routes.vendorArea.booking(bookingId);
  if (request.completedAt) redirect(page);
  const reason = CANCEL_REASONS[field(form, "reason")];
  const note = field(form, "note");
  if (!reason) redirect(withQuery(page, { dialog: "cancel", error: "reason" }));
  if (note.length > 1000) redirect(withQuery(page, { dialog: "cancel", error: "note" }));

  const now = new Date();
  const me = await getMyHireProvider(session);
  for (const part of paymentStates(request, await listMyPaymentRecords(session), now)) {
    if (part.state !== "paid") continue;
    await recordMyPayment(session, {
      kind: "refunded",
      party: me?.name ?? "",
      label: `${part.label} refunded · booking cancelled by ${me?.name ?? "the provider"}`,
      amountLkr: part.amountLkr,
      at: now.toISOString(),
      eventId: request.eventId,
      requestId: request.id,
      partIndex: part.index,
      method: part.paid?.method ?? "PayHere sandbox",
    });
  }
  await save(
    session,
    request,
    { status: "cancelled", cancelledBy: "provider", cancelledAt: now.toISOString(), cancelReason: reason, cancelNote: note, proposedTerms: null },
    page,
  );
  redirect(page);
}


// "Send to Islander Events Lanka" (F65): new terms the organiser has to accept (on O22) before anything
// changes. Payments already received can't change; the rest must add up to the new price.
export async function proposeTerms(bookingId: string, form: FormData) {
  const { session, request } = await loadBooking(bookingId);
  // the same rule as the terms page (F65): not on a completed booking, and not while a proposal
  // from either side is waiting, so the organiser's proposal (F67) is never written over
  if (request.completedAt || request.proposedTerms) redirect(routes.vendorArea.booking(bookingId));
  const back = routes.vendorArea.changeTerms(bookingId);
  const states = paymentStates(request, await listMyPaymentRecords(session), new Date());
  const price = readLkr(field(form, "price"));
  const payments = request.payments.map((part, i) =>
    states[i]?.state === "paid" ? part : { ...part, amountLkr: readLkr(field(form, `pay${i}`)), due: field(form, `due${i}`) || part.due },
  );
  const { errors } = checkPayments(price, payments.map((p, i) => (states[i]?.state === "paid" ? { ...p, due: "" } : p)), "9999-12-31", colomboDay(new Date()));
  const why = field(form, "why");
  if (why.length < 3 || why.length > 1000) errors.why = "Say why, in 3 to 1,000 characters.";
  if (Object.keys(errors).length > 0) {
    const typed: Record<string, string> = { price: field(form, "price"), why, cancelChange: field(form, "cancelChange"), check: "1" };
    request.payments.forEach((_, i) => {
      typed[`pay${i}`] = field(form, `pay${i}`);
      typed[`due${i}`] = field(form, `due${i}`);
    });
    redirect(withQuery(back, typed));
  }
  const changeCancel = field(form, "cancelChange") === "change";
  await save(
    session,
    request,
    {
      proposedTerms: {
        by: "provider",
        priceLkr: price,
        startTime: request.startTime,
        endTime: request.endTime,
        payments,
        note: why,
        sentAt: new Date().toISOString(),
        ...(changeCancel ? { cancellation: cancellationText(form.getAll("cancel").map(String)) } : {}),
      },
    },
    back,
  );
  redirect(routes.vendorArea.booking(bookingId));
}

// "Withdraw" (F66): your proposal goes; the booking stays as it was.
export async function withdrawTerms(bookingId: string) {
  const { session, request } = await loadBooking(bookingId);
  if (request.proposedTerms?.by !== "provider") redirect(routes.vendorArea.booking(bookingId));
  await save(session, request, { proposedTerms: null }, routes.vendorArea.booking(bookingId));
  redirect(routes.vendorArea.booking(bookingId));
}

// "Accept new terms" and "Decline" (F67): the organiser's proposal (O83). Accepting moves the
// booking to its date, times, price and payments, and the calendar with it.
export async function answerTerms(bookingId: string, accept: boolean) {
  const { session, request } = await loadBooking(bookingId);
  const terms = request.proposedTerms;
  if (!terms || terms.by === "provider") redirect(routes.vendorArea.booking(bookingId));
  const changes: Partial<BookingRequest> = accept
    ? {
        date: terms.date || request.date,
        startTime: terms.startTime,
        endTime: terms.endTime,
        budgetLkr: terms.priceLkr,
        payments: terms.payments,
        ...(request.quote ? { quote: { ...request.quote, priceLkr: terms.priceLkr, payments: terms.payments } } : {}),
      }
    : {};
  await save(session, request, { ...changes, proposedTerms: null }, routes.vendorArea.booking(bookingId));
  redirect(routes.vendorArea.booking(bookingId));
}

const HOW: Record<string, string> = { bank: "Bank transfer", cash: "Cash", card: "Card" };

// "Mark received" (F68): an instalment the organiser paid outside Tezera. Both sides get a receipt:
// it shows as paid on the organiser's booking (O22) and payments (O60).
export async function markReceived(bookingId: string, form: FormData) {
  const { session, request } = await loadBooking(bookingId);
  const page = routes.vendorArea.booking(bookingId);
  const index = Number(field(form, "part"));
  const states = paymentStates(request, await listMyPaymentRecords(session), new Date());
  const part = states[index];
  const again = (error: string) => redirect(withQuery(page, { dialog: "received", part: String(index), error }));
  if (!part || part.state === "paid" || part.state === "refunded") redirect(page);
  const on = field(form, "on");
  const how = HOW[field(form, "how")];
  const reference = field(form, "reference");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(on) || on > colomboDay(new Date())) again("on");
  if (!how) again("how");
  if (reference.length > 60) again("reference");

  const me = await getMyHireProvider(session);
  const result = await recordMyPayment(session, {
    kind: "paid",
    party: me?.name ?? "",
    label: `${part.label} paid · ${request.brief.service.toLowerCase() || "booking"} · marked received`,
    amountLkr: part.amountLkr,
    at: new Date(dayIso(on)).toISOString(),
    eventId: request.eventId,
    requestId: request.id,
    partIndex: part.index,
    method: [OUTSIDE_TEZERA, how, reference].filter(Boolean).join(" · "),
  });
  if (!result.ok) redirect(withQuery(page, { error: "save" }));
  refreshRequest(request);
  redirect(page);
}

const PROBLEMS: Record<string, string> = {
  payment: "Payment not received",
  changed: "The organiser changed the job",
  safety: "Safety or conduct",
  else: "Something else",
};

// "Send report" (F72): an admin sees it with the booking's whole history (EN-08). The organiser's
// booking history (O22) shows that a problem was reported.
export async function reportProblem(bookingId: string, form: FormData) {
  const { session, request } = await loadRequest(bookingId);
  const page = routes.vendorArea.booking(bookingId);
  const reason = PROBLEMS[field(form, "reason")];
  const text = field(form, "text");
  if (!reason) redirect(withQuery(page, { dialog: "report", error: "reason" }));
  if (text.length < 10 || text.length > 1000) redirect(withQuery(page, { dialog: "report", error: "text" }));
  await save(session, request, { reports: [...(request.reports ?? []), { reason, text, at: new Date().toISOString(), by: "provider" }] }, page);
  redirect(withQuery(page, { sent: "report" }));
}

// "Send a reminder" (F73): the organiser is reminded of an overdue instalment (EN-09 sends it).
export async function sendReminder(bookingId: string) {
  const { session, request } = await loadBooking(bookingId);
  const page = routes.vendorArea.booking(bookingId);
  await save(session, request, { remindedAt: [...(request.remindedAt ?? []), new Date().toISOString()] }, page);
  redirect(withQuery(page, { sent: "reminder" }));
}

// ---------- Availability (F42) ----------

const KINDS = { booked: "booked", unavailable: "unavailable" } as const;

// "Mark unavailable" / "Mark booked" (F42): the days show on your calendar and organisers searching
// for someone free on them (O17) don't see you.
export async function markDays(form: FormData) {
  const session = await requireRole("vendor", "freelancer");
  const from = field(form, "from");
  const to = field(form, "to") || from;
  const kind = KINDS[field(form, "kind") as keyof typeof KINDS];
  const note = field(form, "note");
  const month = from.slice(0, 7);
  const back = (error: string) => redirect(withQuery(routes.vendorArea.availability, { month, dialog: "mark", from, to, error }));
  const date = /^\d{4}-\d{2}-\d{2}$/;
  if (!date.test(from) || !date.test(to) || to < from) back("dates");
  if (from < colomboDay(new Date())) back("past");
  if (!kind) back("kind");
  if (note.length > 200) back("note");
  const days = await listMyMarkedDays(session);
  const result = await saveMyMarkedDays(session, [...days, { id: `md-${Date.now().toString(36)}`, from, to, kind, note }]);
  if (!result.ok) back("save");
  refreshCalendar();
  redirect(withQuery(routes.vendorArea.availability, { month }));
}

// "Clear" (F17): the marked days are free again.
export async function clearDays(id: string, month: string) {
  const session = await requireRole("vendor", "freelancer");
  const days = await listMyMarkedDays(session);
  await saveMyMarkedDays(session, days.filter((d) => d.id !== id));
  refreshCalendar();
  redirect(/^\d{4}-\d{2}$/.test(month) ? withQuery(routes.vendorArea.availability, { month }) : routes.vendorArea.availability);
}

function refreshCalendar() {
  revalidatePath(routes.vendorArea.availability);
  revalidatePath(routes.vendorArea.requests);
  // the organiser's search (O17) and provider profiles (O18)
  revalidatePath(routes.hiring);
}

