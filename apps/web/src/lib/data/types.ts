// What the public pages may show. Events and organisers have full public pages (SP-14, SP-16,
// US-P04-T3); vendor and freelancer profiles are a teaser (decided 18 Nov), enough to recognise them
// from a shared link. A page can't show more than these types carry, because lib/data/public.ts
// only ever hands them these fields.
// Written by hand for now; once the backend has a schema (EN-03), derive them from it with SelectionSet.
// Public fields only: no drafts, no contact details, nothing personal.

export type EventStatus = "published" | "postponed" | "cancelled";

export type PublicEvent = {
  id: string;
  title: string;
  summary: string;
  // "Music · jazz", the first tag on the event page (Figma C75); "" when the organiser gave none
  category: string;
  // ISO 8601 date and time with offset, e.g. 2026-12-12T18:00:00+05:30
  startsAt: string;
  venueName: string;
  // the district (city), not the venue
  district: string;
  // postponed and cancelled events stay visible (PRD EV-02)
  status: EventStatus;
  // verified = the "✓ Verified organiser" tag (Figma C75)
  organiser: { id: string; name: string; verified: boolean };
};

export type EventSummary = Pick<PublicEvent, "id" | "title" | "startsAt" | "status">;

export type PublicOrganiser = {
  id: string;
  name: string;
  description: string;
  district: string;
  verified: boolean;
  upcomingEvents: EventSummary[];
};

// vendors are businesses; freelancers are individuals and don't take stalls (PRD section 3)
export type ProviderKind = "vendor" | "freelancer";

export type PublicProvider = {
  id: string;
  name: string;
  kind: ProviderKind;
  // what they do, e.g. "Photographer"
  category: string;
  verified: boolean;
};
