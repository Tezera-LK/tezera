import "server-only";
import { serverApiFetch } from "@/lib/api-server";
import { startAndEnd } from "@/lib/data/event-store";
import type { EventDraft, ManagedEvent } from "@/lib/data/portal-types";
import type { EventStatus, PublicEvent } from "@/lib/data/types";

// The events endpoints, read and written as lib/data/public.ts and lib/data/portal.ts need them.
// Only called when EVENTS_API=1 (lib/api-server.ts); until then those files use the stand-in data.
//
// ASSUMED CONTRACT until SP-11 and SP-12 are merged. When they are, check the paths and the
// shapes below against Yevan's controller and DTOs; nothing outside this file should need to change.
//   POST /events          body: EventDraft + { publish }  → 201 { id, status }
//   GET  /events          (published and postponed only)  → 200 PublicEvent[]
//        PublicEvent = { id, title, summary, category, startsAt, venueName, district, status,
//                        organiser: { id, name, verified } }   (lib/data/types.ts)
//   GET  /events/:id      (never drafts)                   → 200 PublicEvent, or 404

// How long Next may serve a cached public read before asking the API again, in seconds.
// The same as the event page's revalidate (Decision 4b).
const PUBLIC_CACHE_SECONDS = 60;

// `ownerId` is only used to fill in the returned record: the API takes the owner from the access
// token, never from the body, so nobody can create an event as someone else.
export async function createEventViaApi(draft: EventDraft, publish: boolean, ownerId: string): Promise<ManagedEvent> {
  const response = await serverApiFetch("/events", {
    method: "POST",
    auth: true,
    body: JSON.stringify({ ...draft, ...startAndEnd(draft), publish }),
  });
  if (!response.ok) throw new Error(`POST /events failed: ${response.status}`);
  const saved = (await response.json()) as { id: string; status?: ManagedEvent["status"] };

  // the actions only need the id to redirect; the rest mirrors what was sent
  const now = new Date().toISOString();
  return {
    ...draft,
    ...startAndEnd(draft),
    id: saved.id,
    ownerId,
    status: saved.status ?? (publish ? "published" : "draft"),
    going: 0,
    interested: 0,
    bookings: null,
    stalls: null,
    liveStatus: null,
    publishedAt: publish ? now : null,
    editedAt: now,
    unpublishedReason: null,
    postponedFrom: null,
    cancelReason: null,
    announcements: [],
    questions: [],
  };
}

// One public event, or null when the API says 404 (no such event, or a draft).
export async function getPublicEventViaApi(eventId: string): Promise<PublicEvent | null> {
  const response = await serverApiFetch(`/events/${encodeURIComponent(eventId)}`, {
    revalidate: PUBLIC_CACHE_SECONDS,
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GET /events/${eventId} failed: ${response.status}`);
  return toPublicEvent(await response.json());
}

export async function listPublicEventsViaApi(): Promise<PublicEvent[]> {
  const response = await serverApiFetch("/events", { revalidate: PUBLIC_CACHE_SECONDS });
  if (!response.ok) throw new Error(`GET /events failed: ${response.status}`);
  const body: unknown = await response.json();
  // accept a bare list or { items: [...] }, whichever SP-12 settles on
  const rows = Array.isArray(body) ? body : ((body as { items?: unknown[] })?.items ?? []);
  return rows.map(toPublicEvent).filter((event): event is PublicEvent => event !== null);
}

const PUBLIC_STATUSES: EventStatus[] = ["published", "postponed", "cancelled"];

// The API's JSON as a PublicEvent. Anything that isn't public (a draft that slipped through, a
// row with no id) is dropped here, so a backend mistake can't leak a draft onto a public page.
function toPublicEvent(json: unknown): PublicEvent | null {
  const row = json as Partial<Omit<PublicEvent, "organiser">> & {
    organiser?: Partial<PublicEvent["organiser"]>;
    organiserId?: string;
    organiserName?: string;
  };
  if (!row?.id || !row.title || !row.startsAt) return null;
  if (!row.status || !PUBLIC_STATUSES.includes(row.status)) return null;
  // every public event links to its organiser; without an id that link would be /organisers/
  // (a 404), and /events would put all such events under one nameless organiser
  const organiserId = row.organiser?.id ?? row.organiserId;
  if (!organiserId) return null;
  return {
    id: row.id,
    title: row.title,
    summary: row.summary ?? "",
    category: row.category ?? "",
    startsAt: row.startsAt,
    venueName: row.venueName ?? "",
    district: row.district ?? "",
    status: row.status,
    organiser: {
      id: organiserId,
      name: row.organiser?.name ?? row.organiserName ?? "",
      // only shown when the API says so; never assumed
      verified: row.organiser?.verified === true,
    },
  };
}
