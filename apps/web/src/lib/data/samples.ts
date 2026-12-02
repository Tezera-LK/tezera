// Made-up records for `next dev`, so the public pages have something to show before the backend exists.
// Never used in production builds (see lib/data/public.ts). Real demo data comes from EN-03-T3's seed script.
import type { ProviderKind, PublicEvent, PublicOrganiser } from "@/lib/data/types";

// the backend also stores drafts; public reads must never return them
export type SampleEvent = Omit<PublicEvent, "status"> & { status: PublicEvent["status"] | "draft" };

export const sampleOrganisers: Omit<PublicOrganiser, "upcomingEvents">[] = [
  {
    // the organiser the portal's event store belongs to (lib/data/event-store.ts)
    id: "org-islander",
    name: "Islander Events Lanka",
    description: "Concerts and night markets around Colombo.",
    district: "Colombo",
    verified: true,
  },
  {
    id: "org-sample-1",
    name: "Lotus Pond Events (sample)",
    description: "Food festivals and night markets around Colombo, run by a small team of four.",
    district: "Colombo",
    verified: true,
  },
  {
    id: "org-sample-2",
    name: "Hill Country Gatherings (sample)",
    description: "Open-air music evenings in Kandy and Nuwara Eliya.",
    district: "Kandy",
    verified: false,
  },
  // the other organisers of the portal's stand-in events (portal-samples.ts, sampleOwnerOrganisers),
  // who send the freelancer's and vendor's requests and job posts (Figma F47, F10)
  { id: "org-techlk", name: "TechLK", description: "Tech launches and conferences in Colombo.", district: "Colombo", verified: true },
  { id: "org-pulse-events", name: "Pulse Events", description: "Night markets and music weeks.", district: "Colombo", verified: true },
  { id: "org-wave-events", name: "Wave Events", description: "Beach parties on the west coast.", district: "Gampaha", verified: true },
  { id: "org-hill-events", name: "Hill Events", description: "Food carnivals and fairs in the hill country.", district: "Kandy", verified: true },
  { id: "org-highland-co", name: "Highland Co", description: "Seasonal fairs in Nuwara Eliya.", district: "Nuwara Eliya", verified: false },
  { id: "org-glf", name: "GLF", description: "The Galle Literary Festival.", district: "Galle", verified: true },
];

export const sampleEvents: SampleEvent[] = [
  {
    id: "evt-sample-1",
    title: "Colombo Street Food Night (sample)",
    category: "Food · festival",
    summary: "Forty food stalls, live music and a kids' corner by the sea.",
    startsAt: "2026-12-12T17:00:00+05:30",
    venueName: "Galle Face Green",
    district: "Colombo",
    status: "published",
    organiser: { id: "org-sample-1", name: "Lotus Pond Events (sample)", verified: true },
  },
  {
    id: "evt-sample-2",
    title: "Kandy Lakeside Music Evening (sample)",
    category: "Music · concert",
    summary: "Acoustic sets from local bands. Moved to a new date because of the weather.",
    startsAt: "2027-01-09T18:30:00+05:30",
    venueName: "Lakeside Pavilion",
    district: "Kandy",
    status: "postponed",
    organiser: { id: "org-sample-2", name: "Hill Country Gatherings (sample)", verified: false },
  },
  {
    id: "evt-sample-3",
    title: "Galle Fort Craft Market (sample)",
    category: "Arts · exhibition",
    summary: "Handmade crafts, batik and woodwork from makers in the south.",
    startsAt: "2026-12-20T09:00:00+05:30",
    venueName: "Fort ramparts",
    district: "Galle",
    status: "cancelled",
    organiser: { id: "org-sample-1", name: "Lotus Pond Events (sample)", verified: true },
  },
  {
    // a draft: /events/evt-sample-draft must show "Event not found"
    id: "evt-sample-draft",
    title: "Unannounced New Year Festival (sample draft)",
    category: "Music · club night",
    summary: "Still being planned.",
    startsAt: "2026-12-31T20:00:00+05:30",
    venueName: "To be confirmed",
    district: "Colombo",
    status: "draft",
    organiser: { id: "org-sample-1", name: "Lotus Pond Events (sample)", verified: true },
  },
];

// Vendors and freelancers (public.ts getPublicProvider). Like the real backend, a record holds
// more than a visitor may see; public.ts picks out the public fields.
export type SampleProvider = {
  id: string;
  name: string;
  kind: ProviderKind;
  category: string;
  description: string;
  districtsServed: string[];
  verified: boolean;
};

export const sampleProviders: SampleProvider[] = [
  {
    id: "ven-sample-1",
    name: "Spice Route Kitchen (sample)",
    kind: "vendor",
    category: "Food and drink stall",
    description: "Kottu, hoppers and fresh juice for crowds of up to 2,000.",
    districtsServed: ["Colombo", "Gampaha"],
    verified: true,
  },
  {
    id: "fre-sample-1",
    name: "Studio Lumen Photography (sample)",
    kind: "freelancer",
    category: "Photographer",
    description: "Event and concert photography, with edited photos delivered within three days.",
    districtsServed: ["Kandy", "Colombo", "Galle"],
    verified: false,
  },
];
