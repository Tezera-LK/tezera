import "server-only";
import type {
  OrganiserCard,
  ProviderKind,
  ProviderNotification,
  ProviderState,
  StoredProviderState,
} from "@/lib/data/provider-types";
import { routes } from "@/lib/routes";

// Made-up records for the vendor and freelancer pages in preview mode, so every screen in the Figma
// vendor (V…) and freelancer (F…) files has something to show. Never used in production builds
// (lib/data/provider.ts checks lib/preview.ts). Real data comes from EN-03.
//
// The two files draw the same screens with different people: vendors are Spice Route Catering, a
// food stall; freelancers are Tharindu Jayawardena, a photographer. WORDS holds what differs; everything
// else is shared. Dates are the files' own (December 2026); "today" ones follow the clock.

// Bump when the samples change shape, so a running next dev drops the old copy (provider-store.ts).
export const SAMPLE_VERSION = 7;

// "2026-11-23T09:12:00+05:30": today in Sri Lanka at a set time
// "YYYY-MM-DD", some days after today in Sri Lanka
function dayAfter(now: Date, days: number): string {
  return new Date(now.getTime() + days * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });
}

function todayAt(now: Date, time: string, daysAgo = 0): string {
  const day = new Date(now.getTime() - daysAgo * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });
  return `${day}T${time}:00+05:30`;
}

const at = (day: string, time = "10:00") => `${day}T${time}:00+05:30`;

// ---------- What differs between the two files ----------

type Words = {
  name: string;
  greeting: string;
  category: string;
  rankCategory: string;
  bio: string;
  email: string;
  phone: string;
  website: string;
  services: ProviderState["profile"]["services"];
  portfolio: ProviderState["profile"]["portfolio"];
  leaderboard: [string, string, string, string];
  rating: number;
  reviews: number;
  reviewSplit: { organisers: number; guests: number };
  completedBookings: number;
  since: string;
  rankScore: number;
  homeNotice: string;
};

const WORDS: Record<ProviderKind, Words> = {
  vendor: {
    name: "Spice Route Catering",
    greeting: "Spice Route",
    category: "F&B stall",
    rankCategory: "F&B",
    bio: "Colombo street food for festivals and crews since 2019. Kottu, short eats and cold drinks, halal kitchen.",
    email: "orders@spiceroute.lk",
    phone: "077 123 4567",
    website: "@spiceroute.lk",
    services: [
      { id: "svc-1", name: "Food stall, per event day", detail: "Kottu, short eats, drinks · up to 400 plates", priceLkr: 15_000, from: true },
      { id: "svc-2", name: "Crew catering", detail: "Rice and curry or buffet, per head", priceLkr: 1_500, from: false },
      { id: "svc-3", name: "Tea and short eats", detail: "Per head, min 50", priceLkr: 450, from: false },
    ],
    portfolio: [
      { id: "pf-1", title: "Galle Beach Party", kind: "photo", views: { count: 214, organisers: 9 } },
      { id: "pf-2", title: "Colombo Night Market", kind: "video" },
      { id: "pf-3", title: "TechLK meetup", kind: "photo" },
      { id: "pf-4", title: "Kandy Perahera crew", kind: "menu" },
      { id: "pf-5", title: "Menu 2026", kind: "menu", views: { count: 133, organisers: 0 } },
      { id: "pf-6", title: "Wedding tea", kind: "photo" },
    ],
    leaderboard: ["Lanka Bites", "Kottu Kade", "Brew Bros", "Spice Route Catering"],
    rating: 4.7,
    reviews: 38,
    reviewSplit: { organisers: 21, guests: 17 },
    completedBookings: 12,
    since: "March 2025",
    rankScore: 78,
    homeNotice: "2 new booking requests and 1 stall invitation",
  },
  freelancer: {
    name: "Tharindu Jayawardena",
    greeting: "Tharindu",
    category: "Photographer and videographer",
    rankCategory: "Photographers",
    bio: "Concert and festival photographer since 2020. Stage, crowd and candid shots, with edited photos in 48 hours.",
    email: "tharindu@example.com",
    phone: "071 555 0192",
    website: "@tharindu.shoots",
    services: [
      { id: "svc-1", name: "Event photography, per event day", detail: "Up to 8 hours · edited photos in 48 hours", priceLkr: 45_000, from: true },
      { id: "svc-2", name: "Highlight video", detail: "2 to 3 minute promo of the night", priceLkr: 35_000, from: false },
      { id: "svc-3", name: "Same-night social pack", detail: "20 edited shots before the event ends", priceLkr: 15_000, from: false },
    ],
    portfolio: [
      { id: "pf-1", title: "Galle Beach Party", kind: "photo", views: { count: 214, organisers: 9 } },
      { id: "pf-2", title: "Colombo Jazz Night", kind: "video" },
      { id: "pf-3", title: "TechLK meetup", kind: "photo" },
      { id: "pf-4", title: "Kandy Esala Perahera", kind: "photo" },
      { id: "pf-5", title: "Showreel 2026", kind: "menu", views: { count: 133, organisers: 0 } },
      { id: "pf-6", title: "Wedding highlights", kind: "photo" },
    ],
    leaderboard: ["Ruwan Fernando", "Ishara Jayasinghe", "Kasun Mendis", "Tharindu Jayawardena"],
    rating: 4.8,
    reviews: 21,
    reviewSplit: { organisers: 21, guests: 0 },
    completedBookings: 12,
    since: "March 2025",
    rankScore: 78,
    homeNotice: "2 new booking requests and 3 new job posts for photographers",
  },
};

// ---------- Organisers (V08's side panel, V54) ----------

const ORGANISERS: OrganiserCard[] = [
  {
    id: "org-islander",
    name: "Islander Events Lanka",
    verified: true,
    district: "Colombo",
    about: "Concerts and festivals · Colombo · since 2023",
    pastEvents: 24,
    lastEvent: "Galle Beach Party, Oct",
    rating: 4.6,
    reviews: 52,
    scores: { payment: 4.5, communication: 4.6, planning: 4.7 },
    paidOnTime: 92,
    lateCancellations: 0,
    upcoming: [
      { title: "Colombo Music Fest", date: "2026-12-12", note: "you are booked" },
      { title: "New Year Countdown", date: "2026-12-31", note: "stalls open" },
    ],
    reviewList: [
      { id: "orv-1", by: "Brew Bros", byKind: "Vendor", stars: 5, event: "Galle Beach Party · Oct 2026", text: "Deposit on time, clear brief, they even sorted power for us on the day." },
      { id: "orv-2", by: "Nimal P.", byKind: "Freelancer", stars: 4, event: "Colombo Jazz Night · Aug 2026", text: "Paid in full but the final instalment was 3 days late." },
    ],
  },
  {
    id: "org-hill-events",
    name: "Hill Events",
    verified: true,
    district: "Kandy",
    about: "Food festivals · Kandy · since 2022",
    pastEvents: 9,
    lastEvent: "Kandy Lake Market, Sep",
    rating: 4.5,
    reviews: 23,
    scores: { payment: 4.6, communication: 4.4, planning: 4.5 },
    paidOnTime: 95,
    lateCancellations: 0,
    upcoming: [{ title: "Kandy Food Carnival", date: "2026-12-20", note: "you are booked" }],
    reviewList: [{ id: "orv-3", by: "Lanka Bites", byKind: "Vendor", stars: 5, event: "Kandy Lake Market · Sep 2026", text: "Well run, fees were clear and the stall map was ready a week early." }],
  },
  {
    id: "org-techlk",
    name: "TechLK",
    verified: true,
    district: "Colombo",
    about: "Tech conferences and meetups · Colombo · since 2021",
    pastEvents: 11,
    lastEvent: "TechLK meetup, Mar",
    rating: 4.4,
    reviews: 19,
    scores: { payment: 4.3, communication: 4.5, planning: 4.4 },
    paidOnTime: 88,
    lateCancellations: 0,
    upcoming: [{ title: "Tech Expo 2027", date: "2027-01-15", note: "job post open" }],
    reviewList: [],
  },
  {
    id: "org-pulse-events",
    name: "Pulse Events",
    verified: true,
    district: "Colombo",
    about: "Night markets · Colombo · since 2024",
    pastEvents: 6,
    lastEvent: "Colombo Night Market, Sep",
    rating: 4.2,
    reviews: 11,
    scores: { payment: 4.1, communication: 4.3, planning: 4.2 },
    paidOnTime: 84,
    lateCancellations: 1,
    upcoming: [{ title: "Colombo Night Market", date: "2026-12-18", note: "request sent to you" }],
    reviewList: [],
  },
  {
    id: "org-wave-events",
    name: "Wave Events",
    verified: true,
    district: "Gampaha",
    about: "Beach parties · Negombo · since 2023",
    pastEvents: 8,
    lastEvent: "Negombo Sunset Party, Aug",
    rating: 4.3,
    reviews: 15,
    scores: { payment: 4.4, communication: 4.2, planning: 4.3 },
    paidOnTime: 90,
    lateCancellations: 0,
    upcoming: [{ title: "Negombo Beach Night", date: "2027-01-09", note: "stalls open" }],
    reviewList: [],
  },
  {
    id: "org-highland-co",
    name: "Highland Co",
    verified: false,
    district: "Nuwara Eliya",
    about: "Seasonal fairs · Nuwara Eliya · since 2025",
    pastEvents: 2,
    lastEvent: "April Season Fair, Apr",
    rating: 3.9,
    reviews: 4,
    scores: { payment: 3.5, communication: 4.1, planning: 4.0 },
    paidOnTime: 61,
    lateCancellations: 0,
    upcoming: [{ title: "Nuwara Eliya Christmas Fair", date: "2026-12-24", note: "you are booked" }],
    reviewList: [],
  },
  {
    id: "org-glf",
    name: "GLF",
    verified: true,
    district: "Galle",
    about: "Literature festivals · Galle · since 2007",
    pastEvents: 18,
    lastEvent: "Galle Literary Festival, Jan",
    rating: 4.7,
    reviews: 30,
    scores: { payment: 4.8, communication: 4.6, planning: 4.7 },
    paidOnTime: 97,
    lateCancellations: 0,
    upcoming: [{ title: "Galle Literary Festival", date: "2027-01-23", note: "job post open" }],
    reviewList: [],
  },
];

// ---------- The whole sample set for one provider ----------

export function sampleProviderState(kind: ProviderKind, now: Date): StoredProviderState {
  const w = WORDS[kind];
  const vendor = kind === "vendor";

  // Each "Open" goes to a record in the shared stores (hiring-store.ts, stall-store.ts), the same
  // ones the organiser pages show: the vendor is Spice Route Catering (ven-spice-route), the
  // freelancer Tharindu Jayawardena (prv-1), as in lib/auth/dev-role.ts.
  const notifications: ProviderNotification[] = [
    ...(vendor
      ? []
      : [
          {
            id: "pn-1",
            type: "bookings" as const,
            tab: "events" as const,
            sms: true,
            title: "Event moved: Kandy Food Carnival",
            shortTitle: "Event moved: Kandy Food Carnival",
            detail: "Hill Events moved the carnival a week and proposed new booking terms.",
            shortDetail: "New date proposed · SMS sent",
            kind: "SMS sent",
            at: todayAt(now, "11:02"),
            unread: true,
            action: { label: "Open", href: routes.vendorArea.booking("req-f6") },
          },
        ]),
    {
      id: "pn-2",
      type: "bookings",
      title: "New booking request from Islander Events Lanka",
      shortTitle: "New booking request",
      detail: `Jazz on the Green · LKR ${vendor ? "48,000" : "60,000"}`,
      shortDetail: "Islander Events Lanka · Jazz on the Green",
      kind: "Booking",
      tab: "bookings",
      at: todayAt(now, "09:12"),
      unread: true,
      action: { label: "Review", href: routes.vendorArea.request(vendor ? "req-v1" : "req-f1") },
    },
    {
      id: "pn-3",
      type: "messages",
      title: "New message from Islander Events Lanka",
      shortTitle: "New message from Islander Events Lanka",
      detail: "Sent brief-v2.pdf",
      shortDetail: "Sent brief-v2.pdf",
      kind: "Message",
      tab: "messages",
      at: todayAt(now, "10:41"),
      unread: true,
      action: { label: "Reply", href: `${routes.vendorArea.messages}?c=conv-islander` },
    },
    ...(vendor
      ? [
          {
            id: "pn-4",
            type: "stalls" as const,
            title: "Stall approved · B-14",
            shortTitle: "Stall approved · B-14",
            detail: "Colombo Music Fest · fee LKR 15,000",
            shortDetail: "Colombo Music Fest",
            kind: "Stalls",
            tab: "stalls" as const,
            at: todayAt(now, "15:20", 6),
            unread: false,
            action: { label: "Open", href: routes.vendorArea.listingFor("evt-colombo-music-fest") },
          },
          {
            id: "pn-5",
            type: "bookings" as const,
            tab: "jobs" as const,
            title: "New job post for caterers",
            shortTitle: "New job post for caterers",
            detail: "Pulse Events · Colombo Night Market · crew meals for 60",
            shortDetail: "Pulse Events · Colombo Night Market",
            kind: "Job post",
            at: todayAt(now, "16:30", 7),
            unread: false,
            action: { label: "Open", href: routes.vendorArea.job("job-v1") },
          },
        ]
      : [
          {
            id: "pn-4",
            type: "bookings" as const,
            tab: "jobs" as const,
            title: "New job post for photographers",
            shortTitle: "New job post for photographers",
            detail: "TechLK · Tech Expo 2027 · launch night",
            shortDetail: "TechLK · Tech Expo 2027",
            kind: "Job post",
            at: todayAt(now, "15:20", 6),
            unread: false,
            action: { label: "Open", href: routes.vendorArea.job("job-f1") },
          },
          {
            id: "pn-5",
            type: "bookings" as const,
            tab: "bookings" as const,
            title: "Quote accepted by Hill Events",
            shortTitle: "Quote accepted",
            detail: "Kandy Food Carnival · booking confirmed",
            shortDetail: "Hill Events · Kandy Food Carnival",
            kind: "Booking",
            at: todayAt(now, "16:30", 7),
            unread: false,
            action: { label: "Open", href: routes.vendorArea.booking("req-f6") },
          },
          {
            id: "pn-6",
            type: "bookings" as const,
            tab: "bookings" as const,
            title: "Instalment due soon",
            shortTitle: "Instalment due soon",
            detail: "Highland Co · LKR 44,800 · Nuwara Eliya Christmas Fair",
            shortDetail: "Highland Co · LKR 44,800",
            kind: "Reminder",
            at: todayAt(now, "08:00", 7),
            unread: false,
            action: { label: "Open", href: routes.vendorArea.booking("req-f5") },
          },
        ]),
    {
      id: "pn-7",
      type: "account",
      title: "Verification approved",
      shortTitle: "Verification approved",
      detail: "You can now accept bookings",
      shortDetail: "You can now accept bookings",
      kind: "Account",
      tab: "account",
      at: todayAt(now, "12:00", 8),
      unread: false,
      action: { label: "Open", href: routes.vendorArea.verification },
    },
  ];

  return {
    kind,
    profile: {
      name: w.name,
      shortName: w.greeting,
      category: w.category,
      rankCategory: w.rankCategory,
      districts: ["Colombo", "Gampaha", "Kandy"],
      bio: w.bio,
      badge: "Rising",
      rating: w.rating,
      reviews: w.reviews,
      reviewSplit: w.reviewSplit,
      completedBookings: w.completedBookings,
      since: w.since,
      rank: 4,
      rankScore: w.rankScore,
      scores: vendor
        ? [["Quality", 4.8], ["Punctuality", 4.6], ["Communication", 4.7], ["Value for money", 4.5], ["Service (guests)", 4.6]]
        : [["Quality", 4.9], ["Punctuality", 4.8], ["Communication", 4.8], ["Value for money", 4.7]],
      lateCancellations: 0,
      services: w.services,
      portfolio: w.portfolio,
      phone: w.phone,
      email: w.email,
      website: w.website,
    },
    verification: {
      status: "approved",
      documents: vendor
        ? [
            { id: "doc-1", name: "Business registration certificate", kind: "PDF · 1.2 MB · uploaded 29 Oct", state: "ok" },
            { id: "doc-2", name: "Owner NIC, front and back", kind: "JPG · 2 files · uploaded 29 Oct", state: "ok" },
          ]
        : [{ id: "doc-1", name: "National identity card, front and back", kind: "JPG · 2 files · uploaded 29 Oct", state: "ok" }],
      submittedAt: at("2026-10-29", "14:14"),
      decidedAt: at("2026-10-30", "11:00"),
      reason: "",
    },
    organisers: structuredClone(ORGANISERS).map((o) =>
      vendor ? o : { ...o, upcoming: o.upcoming.map((u) => (u.note === "stalls open" ? { ...u, note: u.title === "New Year Countdown" ? "hiring a videographer" : "hiring a photographer" } : u)) },
    ),
    // the stall fees the vendor paid (V21 "Paid"); money from bookings comes from the shared
    // payment records (provider-shared.ts)
    money: vendor
      ? [{ id: "TZ-R-55011", kind: "stall-fee", party: "Islander Events Lanka", label: "Stall fee paid · Colombo Music Fest", amountLkr: 15_000, at: at("2026-11-03", "09:00"), method: "PayHere sandbox · card ending 4242", bookingId: null }]
      : [],
    payout: { bank: "PayHere merchant · sandbox", accountName: w.name, last4: "1221···48", connectedAt: at("2026-10-15", "10:00") },
    reviews: [
      {
        id: "rv-1",
        by: "Islander Events Lanka",
        from: "organiser",
        event: "Galle Beach Party",
        at: at("2026-10-20", "10:00"),
        tags: vendor ? ["Crew catering", "Music event"] : ["Event photography"],
        stars: 5,
        text: vendor
          ? "Food was hot and on time for 120 crew, and they handled a late headcount change without fuss."
          : "Photos from all three stages were ready the next morning, and a late set change was handled without fuss.",
        reply: vendor ? "Thank you! Happy to feed the crew again in December." : "Thank you! See you in the pit in December.",
        reported: null,
      },
      vendor
        ? {
            id: "rv-2",
            by: "Dilan W.",
            from: "guest",
            event: "Colombo Night Market",
            at: at("2026-09-21", "10:00"),
            tags: ["Food stall"],
            stars: 4,
            text: "Best kottu at the market. The queue was long around 8 PM though.",
            reply: null,
            reported: null,
          }
        : {
            id: "rv-2",
            by: "Pulse Events",
            from: "organiser",
            event: "Colombo Night Market",
            at: at("2026-09-21", "10:00"),
            tags: ["Event photography"],
            stars: 4,
            text: "Lovely candid shots of the stalls. The gallery came a day later than agreed though.",
            reply: null,
            reported: null,
          },
    ],
    reviewTasks: [
      { id: "rt-galle", organiserId: "org-islander", name: "Islander Events Lanka", eventTitle: "Galle Beach Party", closesOn: "2026-12-02", submitted: null },
      // a second window, so "Still to review" has something after the first is sent (V98, F98)
      vendor
        ? { id: "rt-hill", organiserId: "org-hill-events", name: "Hill Events", eventTitle: "Kandy stall", closesOn: dayAfter(now, 12), submitted: null }
        : { id: "rt-wave", organiserId: "org-wave-events", name: "Wave Events", eventTitle: "Unawatuna Sunset Gig", closesOn: dayAfter(now, 12), submitted: null },
    ],
    leaderboard: [
      { rank: 1, name: w.leaderboard[0], badge: "Top Rated", rating: 4.9, reviews: 64, you: false },
      { rank: 2, name: w.leaderboard[1], badge: "Top Rated", rating: vendor ? 4.8 : 4.9, reviews: 51, you: false },
      { rank: 3, name: w.leaderboard[2], badge: "Rising", rating: 4.8, reviews: 27, you: false },
      { rank: 4, name: w.leaderboard[3], badge: "Rising", rating: w.rating, reviews: w.reviews, you: true },
      { rank: 5, name: vendor ? "Isso Island" : "Dineth Silva", badge: "Rising", rating: 4.6, reviews: 18, you: false },
      { rank: 6, name: vendor ? "Ceylon Grill Co" : "Amaya Studio", badge: "New", rating: 4.8, reviews: 2, you: false },
    ],
    events: sampleEvents(vendor, w.name, now),
    posts: [
      {
        id: "post-kandy",
        organiserId: "org-hill-events",
        organiser: "Hill Events",
        kind: "event",
        tag: "Food",
        title: "Kandy Food Carnival",
        detail: "Sun 20 Dec · Kandy City Centre",
        side: vendor ? "6 food stalls open" : "Hiring",
        at: todayAt(now, "07:00"),
        liked: false,
        stallId: null,
        jobId: null,
        eventId: "evt-kandy-food-carnival",
        comments: [
          { id: "c-1", by: "Brew Bros · Vendor", text: "Any drinks slots left?", at: todayAt(now, "07:30") },
          { id: "c-2", by: "Hill Events · Organiser", text: "Two left! Apply by 13 Dec.", at: todayAt(now, "08:30") },
          { id: "c-3", by: "Dilan W.", text: "Is parking free?", at: todayAt(now, "06:40") },
        ],
      },
      {
        id: "post-cmf",
        organiserId: "org-islander",
        organiser: "Islander Events Lanka",
        kind: vendor ? "stalls" : "job",
        tag: vendor ? "Stalls open" : "Hiring",
        title: vendor ? "Colombo Music Fest · stall call" : "Colombo Music Fest · crew call",
        detail: vendor ? "Apply by Sat 5 Dec · food and drinks" : "Quotes by Sat 5 Dec · photo and video",
        side: "",
        at: todayAt(now, "08:00"),
        liked: false,
        stallId: null,
        jobId: vendor ? null : "job-1",
        eventId: "evt-colombo-music-fest",
        comments: [],
      },
      {
        id: "post-lineup",
        organiserId: "org-islander",
        organiser: "Islander Events Lanka",
        kind: "promo",
        tag: "Promo",
        title: "Line-up reveal · Music Fest",
        eventId: "evt-colombo-music-fest",
        detail: "Islander Events Lanka · 1.2k likes · 86 comments",
        side: "",
        at: todayAt(now, "18:00", 1),
        liked: false,
        stallId: null,
        jobId: null,
        comments: [],
        reach: { likes: 1_200, comments: 86 },
      },
      {
        id: "post-techexpo",
        organiserId: "org-techlk",
        organiser: "TechLK",
        kind: "job",
        tag: "Tech",
        title: "Tech Expo 2027",
        detail: "Thu 15 Jan · BMICH, Colombo",
        eventId: "evt-tech-expo-2027",
        side: "Job post open",
        at: todayAt(now, "12:00", 2),
        liked: false,
        stallId: null,
        // a photography post: vendors only see it as an event
        jobId: vendor ? null : "job-f1",
        comments: [],
      },
    ],
    following: ["org-islander", "org-hill-events", "org-techlk"],
    suggestions: [
      { id: "org-punchline", name: "Punchline LK", detail: "Comedy · 14 events" },
      { id: "org-glf", name: "GLF", detail: "Literature · Galle" },
    ],
    notifications,
    recentSearches: vendor ? ["kottu", "Islander", "Galle"] : ["photographer", "Islander", "Galle"],
    conversations: [
      {
        id: "conv-islander",
        name: "Islander Events Lanka",
        detail: "Organiser · Colombo Music Fest booking",
        organiserId: "org-islander",
        unread: 2,
        blocked: false,
        reported: null,
        messages: [
          { id: "m-1", mine: false, at: todayAt(now, "10:40"), text: "Hi! Sharing the updated brief. Dinner moves to 7:30 PM.", file: null, image: false },
          { id: "m-2", mine: false, at: todayAt(now, "10:41"), text: "", file: { name: "brief-v2.pdf", label: "240 KB · PDF" }, image: false },
          { id: "m-3", mine: true, at: todayAt(now, "10:50"), text: "Got it. Is the 15A power point next to the tent?", file: null, image: false },
          { id: "m-4", mine: false, at: todayAt(now, "11:02"), text: "Yes, behind the stage, 10 m from your tent.", file: null, image: false },
        ],
      },
      {
        id: "conv-hill",
        name: "Hill Events",
        detail: "Organiser · Kandy Food Carnival booking",
        organiserId: "org-hill-events",
        unread: 0,
        blocked: false,
        reported: null,
        messages: [{ id: "m-5", mine: false, at: todayAt(now, "17:00", 1), text: "See you at the carnival!", file: null, image: false }],
      },
      {
        id: "conv-techlk",
        name: "TechLK",
        detail: "Organiser · Tech Expo 2027 request",
        organiserId: "org-techlk",
        unread: 0,
        blocked: false,
        reported: null,
        messages: [{ id: "m-6", mine: false, at: todayAt(now, "12:00", 2), text: vendor ? "Can you do halal only?" : "Can you bring a second shooter?", file: null, image: false }],
      },
      {
        id: "conv-wave",
        name: "Wave Events",
        detail: "Organiser · Negombo Beach Night",
        organiserId: "org-wave-events",
        unread: 0,
        blocked: false,
        reported: null,
        messages: [{ id: "m-7", mine: false, at: todayAt(now, "09:00", 5), text: "Quote received, thanks", file: null, image: false }],
      },
    ],
    blocked: [{ id: "org-partyplanners", name: "Party Planners LK", at: at("2026-10-14", "10:00") }],
    communities: [
      { id: "com-food", name: vendor ? "Food Festivals" : "Event Photographers LK", about: "Topic community", members: 2_400, newPosts: 4, joined: true },
      { id: "com-music", name: "Colombo Music Scene", about: "City community", members: 5_100, newPosts: 2, joined: true },
      { id: "com-stalls", name: vendor ? "Stall Vendors LK" : "Wedding Pros", about: "Topic community", members: 880, newPosts: 0, joined: false },
      { id: "com-wedding", name: vendor ? "Wedding Pros" : "Stall Vendors LK", about: "Topic community", members: 1_300, newPosts: 0, joined: false },
      { id: "com-kandy", name: "Kandy Events", about: "City community", members: 1_900, newPosts: 0, joined: false },
      { id: "com-galle", name: "Galle Nights", about: "City community", members: 740, newPosts: 0, joined: false },
    ],
    threads: [
      {
        id: "th-night",
        eventId: null,
        communityId: "com-food",
        title: vendor ? "What sells best at night festivals?" : "Best settings for night stage shots?",
        body: vendor
          ? "Kottu sold out by 9 PM at Galle. Curious what other stalls see after dark."
          : "Shooting the pit at Galle was rough after dark. What do you all use for night stages?",
        author: w.name,
        authorRole: vendor ? "Vendor" : "Freelancer",
        verified: true,
        at: todayAt(now, "09:00"),
        upvotes: 48,
        replies: [
          { id: "r-1", author: "Brew Bros", authorRole: "Vendor", verified: true, at: todayAt(now, "10:00"), text: "Iced coffee doubles after 8. Bring twice the ice.", upvotes: 14 },
          { id: "r-2", author: w.name, authorRole: vendor ? "Vendor" : "Freelancer", verified: true, at: todayAt(now, "10:10"), text: "Noted, thanks!", upvotes: 0 },
          { id: "r-3", author: "Hill Events", authorRole: "Organiser", verified: true, at: todayAt(now, "10:20"), text: "At Kandy we will have a second ice truck for exactly this reason.", upvotes: 9 },
        ],
        replyCount: 12,
        pinned: false,
        linkedEventId: null,
        reported: false,
      },
      {
        id: "th-setup",
        eventId: "evt-colombo-music-fest",
        communityId: null,
        title: vendor ? "Vendor setup starts at 1 PM on the day" : "Media passes at the desk by Gate B",
        body: vendor ? "Gate C is the vendor entrance. Bring your stall number on your phone." : "Booked photographers and crew collect passes from 2 PM. Bring your booking ref on your phone.",
        author: "Islander Events Lanka",
        authorRole: "Organiser",
        verified: true,
        at: todayAt(now, "06:00"),
        upvotes: 31,
        replies: [],
        replyCount: 7,
        pinned: true,
        linkedEventId: null,
        reported: false,
      },
      {
        id: "th-meet",
        eventId: "evt-colombo-music-fest",
        communityId: null,
        title: "Who's going? Meet at Gate 2 at 6",
        body: "First time at Music Fest. Anyone want to meet up before the main stage?",
        author: "Dilan W.",
        authorRole: "Consumer",
        verified: false,
        at: todayAt(now, "08:00"),
        upvotes: 54,
        replies: [],
        replyCount: 22,
        pinned: false,
        linkedEventId: null,
        reported: false,
      },
      {
        id: "th-kottu",
        eventId: "evt-colombo-music-fest",
        communityId: null,
        title: vendor ? "Kottu at B-14 all night" : "Photo pit open from the first set",
        body: vendor ? "Come say hi at the food court." : "I'll be shooting all three stages. Wave if you see me!",
        author: w.name,
        authorRole: vendor ? "Vendor" : "Freelancer",
        verified: true,
        at: todayAt(now, "09:00", 1),
        upvotes: 18,
        replies: [],
        replyCount: 4,
        pinned: false,
        linkedEventId: null,
        reported: false,
      },
    ],
    settings: {
      email: w.email,
      passwordChangedAt: at("2026-11-02", "10:00"),
      pendingContact: null,
      notify: { bookings: true, messages: true, stalls: true, questions: true, likes: false },
      language: "en",
      theme: "light",
    },
    responseRate: 96,
  };
}

// ---------- Events (V07, V81, V88, V89) ----------

// The events the provider's stalls, bookings and job posts point at. Colombo Music Fest has
// everything V07 draws; the others have enough for their pages.
function sampleEvents(vendor: boolean, name: string, now: Date): ProviderState["events"] {
  const brief = (id: string, title: string, organiserId: string, date: string, venue: string, category: string, about: string) => ({
    id,
    title,
    organiserId,
    date,
    startTime: "10:00",
    endTime: "21:00",
    venue,
    status: "On time",
    statusUpdated: "2026-11-01",
    about,
    entry: "Free entry",
    category,
    lineup: [],
    vendors: [],
    zones: [],
    slots: [],
    questions: [],
    rules: [],
    boardPosts: 14,
    link: `tzra.lk/${id.replace("evt-", "")}`,
  });
  return [
    {
      id: "evt-colombo-music-fest",
      title: "Colombo Music Fest",
      organiserId: "org-islander",
      date: "2026-12-12",
      startTime: "16:00",
      endTime: "23:30",
      venue: "Viharamahadevi Park, Colombo",
      status: "On time",
      statusUpdated: "2026-11-01",
      about: "Colombo's biggest outdoor music night: three stages, 14 food and drinks stalls, and a merchandise market. All ages until 9 PM.",
      entry: "LKR 3,500 · tickets outside Tezera",
      category: "Concert, festival",
      lineup: [
        { stage: "Main stage", time: "19:00", act: "Bathiya and Santhush", ...(vendor ? {} : { shot: "From the pit" }) },
        { stage: "Main stage", time: "21:00", act: "Wasthi", ...(vendor ? {} : { shot: "From the pit" }) },
        { stage: "Zone C", time: "17:00", act: "DJ Shiraz", ...(vendor ? {} : { shot: "Crowd shots" }) },
      ],
      vendors: [
        ...(vendor
          ? [{ stall: "B-14", name, type: "Food", detail: "kottu, short eats", rating: 4.7, items: [{ name: "Chicken kottu", priceLkr: 1_200 }], mine: true }]
          : []),
        { stall: "B-09", name: "Kottu Kade", type: "Food", detail: "kottu", rating: 4.8, items: [{ name: "Cheese kottu", priceLkr: 1_300 }], mine: false },
        { stall: "B-12", name: "Isso Island", type: "Food", detail: "prawns, isso wade", rating: 4.6, items: [{ name: "Isso wade", priceLkr: 450 }], mine: false },
        { stall: "B-13", name: "Ceylon Grill Co", type: "Food", detail: "grills", rating: 4.8, items: [{ name: "Chicken skewers", priceLkr: 900 }], mine: false },
        { stall: "B-15", name: "Sweet Lanka", type: "Desserts", detail: "watalappan, ice cream", rating: 4.5, items: [{ name: "Watalappan", priceLkr: 350 }], mine: false },
        { stall: "C-02", name: "Brew Bros", type: "Drinks", detail: "iced coffee", rating: 4.5, items: [{ name: "Iced coffee", priceLkr: 600 }], mine: false },
        { stall: "A-07", name: "Lanka Threads", type: "Merchandise", detail: "festival tees", rating: 4.8, items: [{ name: "Festival tee", priceLkr: 2_500 }], mine: false },
      ],
      zones: [
        { name: "Zone A", label: "Main stage", stalls: [] },
        { name: "Zone C", label: "Drinks", stalls: ["C-01", "C-02", "C-03"] },
        { name: "Zone B", label: "Food court", stalls: ["B-01", "B-02", "B-03", "B-04", "B-05", "B-06", "B-07", "B-08", "B-09", "B-10", "B-11", "B-12", "B-13", "B-14", "B-15", "B-16"] },
        { name: "Zone D", label: "Merchandise", stalls: ["A-07"] },
      ],
      slots: [
        { type: "Food", left: 2, feeLkr: 15_000, applyBy: "2026-12-05" },
        { type: "Drinks", left: 1, feeLkr: 12_000, applyBy: "2026-12-05" },
      ],
      questions: vendor
        ? [
            { id: "q-1", text: "Is there power at each food stall?", answer: "Yes, one 15A socket per stall.", askedAt: todayAt(now, "10:00", 4), answeredAt: todayAt(now, "12:00", 3), mine: false },
            { id: "q-2", text: "What time can vendors set up?", answer: "From 1 PM through Gate C.", askedAt: todayAt(now, "10:00", 6), answeredAt: todayAt(now, "12:00", 5), mine: false },
          ]
        : [
            { id: "q-1", text: "Is there a media pit at the main stage?", answer: "Yes, for booked photographers and press.", askedAt: todayAt(now, "10:00", 4), answeredAt: todayAt(now, "12:00", 3), mine: false },
            { id: "q-2", text: "Where do photographers get passes?", answer: "At the media desk by Gate B, from 2 PM.", askedAt: todayAt(now, "10:00", 6), answeredAt: todayAt(now, "12:00", 5), mine: false },
          ],
      rules: ["No alcohol", "No glass bottles", "Gas cookers only"],
      boardPosts: 86,
      link: "tzra.lk/cmf26",
    },
    brief("evt-kandy-food-carnival", "Kandy Food Carnival", "org-hill-events", "2026-12-20", "Kandy City Centre", "Food festival", "A day of street food from across the hill country, with a kids' corner and live music."),
    brief("evt-negombo-beach-night", "Negombo Beach Night", "org-wave-events", "2027-01-09", "Negombo Beach", "Beach party", "Music, food and drinks on the beach from sunset to 1 AM."),
    brief("evt-tech-expo-2027", "Tech Expo 2027", "org-techlk", "2027-01-15", "BMICH, Colombo", "Conference", "Two days of talks and demos from Sri Lanka's tech companies, with a launch night."),
  ];
}
