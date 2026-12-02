import "server-only";
import type { Session } from "@/lib/auth/session";
import {
  getMyHireProvider,
  getStallsForVendor,
  listMyJobs,
  listMyMarkedDays,
  listMyPaymentRecords,
  listMyRequests,
  listVendorStallEvents,
  type ProviderJob,
  type ProviderRequest,
  type VendorStallEvent,
} from "@/lib/data/portal";
import type { Brief, EventOrganiser, HireProvider, ManagedEvent, PaymentPart, PaymentRecord } from "@/lib/data/portal-types";
import type {
  CalendarMark,
  CancellationTerms,
  IncomingRequest,
  OpenJob,
  OrganiserCard,
  ProviderBooking,
  ProviderBrief,
  ProviderKind,
  ProviderMoney,
  ProviderPayment,
  ProviderState,
  SharedProviderPart,
  StallCall,
  StallListing,
  StoredProviderState,
} from "@/lib/data/provider-types";

// The vendor and freelancer pages read their requests, job posts, bookings, stalls, listing,
// calendar and booking payments from the SAME stores the organiser pages use (through
// lib/data/portal.ts), turned into the shapes those pages were built on (provider-types.ts).
// So both sides show one set of records: a request the organiser sends here is the one on their
// Hiring tab, and an id in a link opens the same record on every page.

// What the provider agrees to on a request (V08). The shared records only keep a quote's own
// cancellation line, so these are the platform's standard terms.
const STANDARD_TERMS: CancellationTerms = {
  organiser: "If the organiser cancels within 7 days of the event, you keep the deposit.",
  provider: "If you cancel, the deposit is refunded in full. Within 7 days of the event it also shows on your profile.",
};

// "2026-12-12" from an ISO time or a date
const dayOf = (iso: string | null | undefined) => (iso ?? "").slice(0, 10);

const venueOf = (event: ManagedEvent) => [event.venueName, event.district].filter(Boolean).join(", ");

const briefOf = (brief: Brief): ProviderBrief => ({
  service: brief.service,
  duration: brief.duration,
  audience: brief.audience,
  deliverables: brief.deliverables,
  equipment: brief.equipment,
  file: null,
});

// One payment, with when it was paid from the shared payment records (O60, F13).
function paymentsOf(parts: PaymentPart[], requestId: string, records: PaymentRecord[]): ProviderPayment[] {
  const total = parts.reduce((sum, p) => sum + p.amountLkr, 0);
  return parts.map((part, index) => ({
    label: part.label,
    amountLkr: part.amountLkr,
    percent: index === 0 && total > 0 && /deposit/i.test(part.label) ? Math.round((part.amountLkr / total) * 100) : null,
    due: part.due || null,
    receivedAt: records.find((r) => r.requestId === requestId && r.partIndex === index && r.kind === "paid")?.at ?? null,
  }));
}

// waiting → new, a cancelled booking is still a booking (it shows as cancelled)
function statusOf(status: ProviderRequest["request"]["status"]): IncomingRequest["status"] {
  if (status === "waiting") return "new";
  if (status === "cancelled") return "accepted";
  return status;
}

function requestOf({ request: r, event, organiser }: ProviderRequest, records: PaymentRecord[]): IncomingRequest {
  const decided = r.status === "accepted" || r.status === "declined" || r.status === "cancelled";
  return {
    id: r.id,
    organiserId: organiser.id,
    eventTitle: event.title,
    title: r.brief.service || event.title,
    date: r.date,
    startTime: r.startTime,
    endTime: r.endTime,
    venue: r.location || venueOf(event),
    budgetLkr: r.budgetLkr,
    receivedAt: r.sentAt,
    brief: briefOf(r.brief),
    payments: paymentsOf(r.payments, r.id, records),
    cancellation: STANDARD_TERMS,
    status: statusOf(r.status),
    quote: r.quote
      ? {
          priceLkr: r.quote.priceLkr,
          includes: r.quote.includes ?? "",
          payments: paymentsOf(r.quote.payments, r.id, records),
          cancellation: r.quote.cancellation ? [r.quote.cancellation] : [],
          message: r.quote.message,
          sentAt: r.quote.sentAt ?? r.answeredAt ?? r.sentAt,
          decidedAt: decided ? r.answeredAt : null,
          note: r.status === "declined" ? (r.declineNote ?? "") : "",
        }
      : null,
    declined: r.status === "declined" && r.declineReason ? { reason: r.declineReason, note: r.declineNote ?? "", at: r.answeredAt ?? r.sentAt } : null,
    bookingId: r.status === "accepted" || r.status === "cancelled" ? r.id : null,
  };
}

// A booking keeps its request's id, as on the organiser side (O22): /vendor/bookings/<request id>.
function bookingOf({ request: r, event, organiser }: ProviderRequest, records: PaymentRecord[]): ProviderBooking {
  const terms = r.proposedTerms;
  return {
    id: r.id,
    ref: `TZ-${r.id.toUpperCase()}`,
    requestId: r.id,
    organiserId: organiser.id,
    eventTitle: event.title,
    service: r.brief.service.toLowerCase(),
    serviceDetail: r.brief.deliverables || r.brief.service,
    date: r.date,
    times: `${r.startTime} – ${r.endTime}`,
    venue: r.location || venueOf(event),
    priceLkr: r.quote?.priceLkr ?? r.budgetLkr,
    bookedAt: r.answeredAt ?? r.sentAt,
    payments: paymentsOf(r.quote?.payments ?? r.payments, r.id, records),
    cancellation: STANDARD_TERMS,
    completedAt: r.completedAt ?? null,
    reviewed: false,
    cancelled:
      r.status === "cancelled"
        ? { by: r.cancelledBy === "provider" ? "you" : "organiser", at: r.cancelledAt ?? "", reason: r.cancelReason ?? "", note: r.cancelNote ?? "" }
        : null,
    termsChange: terms
      ? {
          from: terms.by === "provider" ? "you" : "organiser",
          priceLkr: terms.priceLkr,
          payments: paymentsOf(terms.payments, r.id, records),
          date: terms.date ?? null,
          note: terms.note,
          at: terms.sentAt,
        }
      : null,
    reports: (r.reports ?? []).map(({ reason, text, at }) => ({ reason, text, at })),
  };
}

function jobOf({ job, event, organiser }: ProviderJob, me: HireProvider, requests: ProviderRequest[]): OpenJob {
  const quote = job.quotes.find((q) => q.providerId === me.id);
  const withdrawn = (job.withdrawn ?? []).find((w) => w.providerId === me.id);
  const booking = requests.find((r) => r.request.fromJob === job.id && r.request.status !== "declined");
  const status = { open: "waiting", accepted: "accepted", "not-chosen": "not-chosen" } as const;
  return {
    id: job.id,
    organiserId: organiser.id,
    eventTitle: event.title,
    title: job.title,
    date: job.date,
    venue: venueOf(event),
    district: job.district,
    tags: [job.category],
    budgetMinLkr: job.budgetMinLkr,
    budgetMaxLkr: job.budgetMaxLkr,
    quotesBy: dayOf(job.closesAt),
    quotes: job.quotes.length,
    brief: briefOf(job.brief),
    saved: (job.savedBy ?? []).includes(me.id),
    inYourDistricts: me.districts.includes(job.district),
    postedAt: job.postedAt,
    application: quote
      ? {
          priceLkr: quote.priceLkr,
          message: quote.message,
          availableOnDate: true,
          sentAt: quote.sentAt ?? job.postedAt,
          status: status[quote.status],
          decidedAt: quote.decidedAt ?? null,
          bookingId: quote.status === "accepted" ? (booking?.request.id ?? null) : null,
        }
      : withdrawn
        ? { priceLkr: withdrawn.priceLkr, message: "", availableOnDate: true, sentAt: withdrawn.at, status: "withdrawn", decidedAt: withdrawn.at, bookingId: null }
        : null,
  };
}

// A vendor's stall call is one event's stalls (V14), so it has the event's id: /vendor/payments/stall/<event id>.
async function stallsOf(session: Session, rows: VendorStallEvent[], money: ProviderMoney[]): Promise<{ stalls: StallCall[]; listings: StallListing[] }> {
  const stalls: StallCall[] = [];
  const listings: StallListing[] = [];
  for (const row of rows) {
    const { event, organiser, slots, myStall, myApplication, myInvitation, myRejection } = row;
    const zones = (await getStallsForVendor(session, event.id))?.stalls.zones;
    const type = myStall?.type ?? myApplication?.type ?? myInvitation?.type ?? myRejection?.type ?? slots[0]?.type ?? "Food";
    const slot = slots.find((s) => s.type === type);
    const paid = money.find((m) => m.kind === "stall-fee" && m.label.endsWith(event.title));
    const application: StallCall["application"] = myStall
      ? {
          status: "approved",
          stall: myStall.number,
          zone: zones?.[myStall.type]?.name ?? "",
          type: myStall.type,
          note: "",
          sentAt: event.publishedAt ?? event.editedAt,
          decidedAt: null,
          fee: {
            paidAt: myStall.fee === "due" ? null : (paid?.at ?? `${myStall.feeDue}T12:00:00+05:30`),
            due: myStall.feeDue,
            receipt: myStall.fee === "due" ? null : (paid?.id ?? null),
          },
        }
      : myApplication
        ? {
            status: "pending",
            stall: null,
            zone: zones?.[myApplication.type]?.name ?? "",
            type: myApplication.type,
            note: myApplication.message,
            sentAt: myApplication.receivedAt,
            decidedAt: null,
            fee: { paidAt: null, due: slot?.feeDue ?? "", receipt: null },
          }
        : myRejection
          ? {
              status: "rejected",
              stall: null,
              zone: "",
              type: myRejection.type,
              note: [myRejection.reason, myRejection.note].filter(Boolean).join(". "),
              sentAt: myRejection.appliedAt,
              decidedAt: myRejection.rejectedAt,
              fee: { paidAt: myRejection.feePaid?.at ?? null, due: "", receipt: myRejection.feePaid?.receipt ?? null },
            }
          : null;
    stalls.push({
      id: event.id,
      organiserId: organiser.id,
      eventTitle: event.title,
      eventId: event.id,
      date: dayOf(event.startsAt) || event.date,
      venue: venueOf(event),
      types: slots.map((s) => s.type),
      feeLkr: myInvitation?.feeLkr ?? slot?.feeLkr ?? 0,
      applyBy: slots.map((s) => s.closesOn).sort()[0] ?? "",
      slotsLeft: slots.reduce((sum, s) => sum + Math.max(0, s.slots - s.approved), 0),
      invited: myInvitation !== null && application === null,
      offer: myInvitation
        ? { setup: myInvitation.offer?.setup ?? "", power: myInvitation.offer?.power ?? "", crowd: myInvitation.offer?.crowd ?? "", message: myInvitation.message }
        : undefined,
      application,
    });
    if (myStall?.listing) {
      listings.push({
        stallId: event.id,
        description: myStall.listing.blurb,
        useProfilePrices: myStall.listing.useProfilePrices ?? false,
        items: myStall.listing.items.map((i) => ({
          id: i.id,
          name: i.name,
          kind: i.kind,
          priceLkr: i.priceLkr,
          searchWords: i.keywords ?? [],
          soldOut: i.soldOut ?? false,
          breaksRules: i.hidden,
        })),
        hidden: myStall.hidden ? { at: event.editedAt, reason: "Hidden by the organiser" } : null,
      });
    }
  }
  return { stalls, listings };
}

// Every day from `from` to `to`, both included ("2026-12-25").
function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  for (let d = new Date(`${from}T12:00:00Z`); d <= new Date(`${to}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

// Bookings, approved stalls and quotes waiting for an answer mark their days; the rest are the
// days the provider marked by hand on the calendar (F42), which organiser search also reads (O17).
function calendarOf(bookings: ProviderBooking[], requests: IncomingRequest[], stalls: StallCall[], marked: Awaited<ReturnType<typeof listMyMarkedDays>>): CalendarMark[] {
  const marks: CalendarMark[] = [];
  for (const b of bookings) {
    if (!b.cancelled) marks.push({ date: b.date, kind: "booked", label: b.eventTitle, detail: `${b.eventTitle} · confirmed booking`, auto: true, bookingId: b.id });
  }
  for (const s of stalls) {
    if (s.application?.status === "approved") marks.push({ date: s.date, kind: "booked", label: s.eventTitle, detail: `${s.eventTitle} · stall`, auto: true });
  }
  for (const r of requests) {
    if (r.status === "quoted") marks.push({ date: r.date, kind: "quote", label: "Quote sent", detail: `${r.eventTitle} · quote sent`, auto: true });
  }
  for (const m of marked) {
    for (const date of daysBetween(m.from, m.to)) {
      marks.push({ date, kind: m.kind, label: m.kind === "booked" ? "Booked" : "Unavailable", detail: m.note || "Marked by you", auto: false });
    }
  }
  return marks.sort((a, b) => a.date.localeCompare(b.date));
}

// Payments the organiser made on your bookings, and refunds, as money received (V21). Refunds
// count against you, so they're negative.
function moneyOf(records: PaymentRecord[], requests: ProviderRequest[]): ProviderMoney[] {
  return records.flatMap((r): ProviderMoney[] => {
    if (r.kind !== "paid" && r.kind !== "refunded") return [];
    const found = requests.find((x) => x.request.id === r.requestId);
    const label = r.kind === "paid" ? r.label.replace(/\bpaid\b/, "received") : r.label;
    return [{
      id: r.id,
      kind: "received",
      party: found?.organiser.name ?? r.party,
      label,
      amountLkr: r.kind === "refunded" ? -r.amountLkr : r.amountLkr,
      at: r.at,
      method: r.method,
      bookingId: r.requestId,
    }];
  });
}

// An organiser card (V08's panel, V54) for an organiser the provider's own samples don't describe.
function cardOf(o: EventOrganiser): OrganiserCard {
  const rating = o.rating ?? 0;
  return {
    id: o.id,
    name: o.name,
    verified: o.verified,
    district: "",
    about: o.since ? `On Tezera since ${o.since}` : "New on Tezera",
    pastEvents: o.pastEvents,
    lastEvent: "",
    rating,
    reviews: o.reviews ?? 0,
    scores: { payment: rating, communication: rating, planning: rating },
    paidOnTime: 100,
    lateCancellations: 0,
    upcoming: [],
    reviewList: [],
  };
}

// The signed-in provider's whole state: what their dev store keeps, plus the shared records.
export async function withSharedRecords(session: Session, kind: ProviderKind, stored: StoredProviderState): Promise<ProviderState> {
  const [mine, me, jobs, rows, records, marked] = await Promise.all([
    listMyRequests(session),
    getMyHireProvider(session),
    listMyJobs(session),
    kind === "vendor" ? listVendorStallEvents(session) : Promise.resolve([]),
    listMyPaymentRecords(session),
    listMyMarkedDays(session),
  ]);
  const requests = mine.map((r) => requestOf(r, records));
  const bookings = mine.filter((r) => r.request.status === "accepted" || r.request.status === "cancelled").map((r) => bookingOf(r, records));
  const { stalls, listings } = await stallsOf(session, rows, stored.money);
  const known = new Set(stored.organisers.map((o) => o.id));
  const extra = new Map<string, OrganiserCard>();
  for (const o of [...mine.map((r) => r.organiser), ...jobs.map((j) => j.organiser), ...rows.map((r) => r.organiser)]) {
    if (!known.has(o.id) && !extra.has(o.id)) extra.set(o.id, cardOf(o));
  }
  const shared: Pick<ProviderState, SharedProviderPart> = {
    requests,
    jobs: me ? jobs.map((j) => jobOf(j, me, mine)) : [],
    bookings,
    stalls,
    listings,
    calendar: calendarOf(bookings, requests, stalls, marked),
  };
  return {
    ...stored,
    ...shared,
    organisers: [...stored.organisers, ...extra.values()],
    money: [...stored.money, ...moneyOf(records, mine)].sort((a, b) => b.at.localeCompare(a.at)),
  };
}
