import "server-only";
import { cache } from "react";
import { allStoredEvents, findStoredEvent } from "@/lib/data/event-store";
import { OTHER_ORGANISER_USER_ID, sampleOrganiserProfile, sampleOwnerOrganisers } from "@/lib/data/portal-samples";
import { sampleEvents, sampleOrganisers, sampleProviders } from "@/lib/data/samples";
import type { ProviderKind, PublicEvent, PublicOrganiser, PublicProvider } from "@/lib/data/types";
import { previewMode } from "@/lib/preview";
import { eventsApiOn } from "@/lib/api-server";
import { getPublicEventViaApi, listPublicEventsViaApi } from "@/lib/data/events-api";

// The only way public pages read data. Pages call these functions and never talk to the backend
// directly, so the backend can change (Amplify, or NestJS if the team picks it) without touching them.
//
// STAND-IN until EN-03 and EN-04 exist: sample records in preview mode (`next dev` and dev.tezera.lk,
// lib/preview.ts), nothing in other builds, so the live site never shows made-up events. Phase B replaces the insides with reads as a guest.
// React cache(): generateMetadata() and the page share one read per request.

const useSamples = previewMode;

// One event's public page (SP-14). With EVENTS_API=1 it reads GET /events/:id from API_URL, and a
// 404 is null, so the page shows "Event not found". Otherwise the sample and stand-in events, in
// preview mode only. This runs on the server, so it works the same in `next build && next start`.
export const getPublicEvent = cache(async (eventId: string): Promise<PublicEvent | null> => {
  if (eventsApiOn) return getPublicEventViaApi(eventId);
  if (!useSamples) return null;
  return allSampleEvents().find((e) => e.id === eventId) ?? null;
});

// The public events list (SP-16), soonest first. Postponed and cancelled events stay in the list,
// flagged on their row, so people who planned to go can see at a glance that something changed.
// Events that have already started drop off once they're 6 hours old, like the organiser dashboard.
export const listPublicEvents = cache(async (): Promise<PublicEvent[]> => {
  const all = eventsApiOn ? await listPublicEventsViaApi() : useSamples ? allSampleEvents() : [];
  const cutoff = Date.now() - 6 * 3_600_000;
  return all
    .filter((e) => Date.parse(e.startsAt) >= cutoff)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
});

// Every public sample event: the portal's stand-in store first (an id there wins), then samples.ts.
// Drafts are never public; the backend must enforce this as well (Decision 4a).
function allSampleEvents(): PublicEvent[] {
  const stored = allStoredEvents().flatMap((e) => storedPublicEvent(e.id) ?? []);
  const seen = new Set(stored.map((e) => e.id));
  const samples = sampleEvents.flatMap((e) =>
    e.status === "draft" || seen.has(e.id) ? [] : [{ ...e, status: e.status }],
  );
  return [...stored, ...samples];
}

export const getPublicOrganiser = cache(
  async (organiserId: string): Promise<PublicOrganiser | null> => {
    if (!useSamples) return null;
    const organiser = sampleOrganisers.find((o) => o.id === organiserId);
    if (!organiser) return null;
    const upcomingEvents = sampleEvents.flatMap(({ id, title, startsAt, status, organiser: by }) =>
      by.id === organiser.id && status !== "draft" ? [{ id, title, startsAt, status }] : [],
    );
    // plus the organiser's events in the portal's stand-in store
    for (const event of allStoredEvents()) {
      const shown = storedPublicEvent(event.id);
      if (shown?.organiser.id === organiser.id && Date.parse(shown.startsAt) >= Date.now()) {
        upcomingEvents.push({ id: shown.id, title: shown.title, startsAt: shown.startsAt, status: shown.status });
      }
    }
    return { ...organiser, upcomingEvents };
  },
);

// Vendors and freelancers have separate addresses (/vendors/<id>, /freelancers/<id>), so each page
// asks for its own kind; the other kind's ID is "not found" there.
export const getPublicProvider = cache(
  async (kind: ProviderKind, providerId: string): Promise<PublicProvider | null> => {
    if (!useSamples) return null;
    const provider = sampleProviders.find((p) => p.id === providerId && p.kind === kind);
    if (!provider) return null;
    const { id, name, category, verified } = provider;
    return { id, name, kind, category, verified };
  },
);

// An event an organiser made in the portal (lib/data/event-store.ts), as the public page sees it.
// Drafts and events an admin unpublished stay hidden, like drafts above.
function storedPublicEvent(eventId: string): PublicEvent | null {
  const event = findStoredEvent(eventId);
  if (!event?.startsAt) return null;
  if (event.status !== "published" && event.status !== "postponed" && event.status !== "cancelled") return null;
  return {
    id: event.id,
    title: event.title,
    // events made before SP-15 have no summary; their description stands in
    summary: event.summary || event.description,
    category: event.category,
    startsAt: event.startsAt,
    venueName: event.venueName,
    district: event.district,
    status: event.status,
    organiser: storedOrganiser(event.ownerId),
  };
}

// Who the stand-in store's owners are on the public pages: you (preview mode's user) are Islander
// Events; the other organisers are Hill Country Gatherings and the ones in sampleOwnerOrganisers
// (TechLK, Pulse Events…), all from samples.ts.
function storedOrganiser(ownerId: string): PublicEvent["organiser"] {
  const id = ownerId === OTHER_ORGANISER_USER_ID ? "org-sample-2" : (sampleOwnerOrganisers[ownerId]?.organiserId ?? "org-islander");
  const organiser = sampleOrganisers.find((o) => o.id === id);
  return {
    id,
    name: id === "org-islander" ? sampleOrganiserProfile.name : (organiser?.name ?? ""),
    verified: organiser?.verified ?? false,
  };
}
