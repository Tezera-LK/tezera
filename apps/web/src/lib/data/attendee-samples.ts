import "server-only";
import type {
  AttendeeNotification,
  AttendeeState,
  ChatMessage,
  FeedEvent,
  ForumAuthor,
  ForumReply,
  MyEvent,
  Person,
  Promo,
  PromoComment,
} from "@/lib/data/attendee-types";
import { day } from "@/lib/provider";
import { routes } from "@/lib/routes";

// Made-up records for the attendee pages in preview mode, so every screen in the Figma attendee
// file (C…) has something to show. Never used in production builds (lib/data/attendee.ts checks
// lib/preview.ts). Real data comes from EN-03.
//
// The events, people and settings are the file's own (December 2026 and January 2027). Events that
// must stay "tonight" or "recently ended" to look right follow the clock instead.

// Bump when the samples change shape, so a running next dev drops the old copy (attendee-store.ts).
export const SAMPLE_VERSION = 5;

// "YYYY-MM-DD", some days after today in Sri Lanka (negative = before)
function dayAfter(now: Date, days: number): string {
  return new Date(now.getTime() + days * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });
}

// an ISO time some minutes before now, so "today" rows stay today and in the past
const minutesAgo = (now: Date, minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
const daysAgo = (now: Date, days: number, hours = 0) => minutesAgo(now, days * 1440 + hours * 60);

// the fields most people share, so each sample lists only what's different
const person = {
  district: "Colombo",
  bio: "",
  relation: "friend",
  mutualFriends: 0,
  interests: [],
  counts: { attended: 0, friends: 0, following: 0 },
  going: [],
  past: [],
  interested: [],
  reason: "",
} satisfies Omit<Person, "id" | "name" | "handle">;

// C15's rows and C61's dropdown, newest first. Event pages (C07, C39, C40), the map (C08) and
// reviews (C16) are later slices, so those buttons have no href yet.
function sampleNotifications(now: Date): AttendeeNotification[] {
  const note = (n: Omit<AttendeeNotification, "type" | "shortTitle" | "shortDetail" | "urgent" | "sms" | "unread"> & Partial<AttendeeNotification>): AttendeeNotification => ({
    // attendees sort by `tab`; `type` is the organiser's tab list, which the bell doesn't read
    type: "account",
    shortTitle: n.title,
    shortDetail: n.detail,
    urgent: false,
    sms: false,
    unread: false,
    ...n,
  });
  return [
    note({
      id: "nt-late",
      tab: "changes",
      title: "Colombo Music Fest is running late",
      detail: "Gates now open at 5:30 PM · from Agastra Events",
      shortDetail: "Gates now 5:30 PM",
      kind: "Event change",
      at: minutesAgo(now, 25),
      urgent: true,
      unread: true,
      action: { label: "View" },
    }),
    note({
      id: "nt-cancelled",
      tab: "changes",
      title: "Sunset Acoustic Night is cancelled",
      detail: "From the organiser · refunds via the ticket seller",
      kind: "Event change",
      at: minutesAgo(now, 190),
      urgent: true,
      sms: true,
      unread: true,
      action: { label: "View" },
    }),
    note({
      id: "nt-nic",
      tab: "changes",
      title: "Announcement: bring your NIC",
      detail: "Colombo Music Fest · 18+ after 9 PM",
      kind: "Announcement",
      at: minutesAgo(now, 310),
      unread: true,
      action: { label: "View" },
    }),
    note({
      id: "nt-dilan",
      tab: "friends",
      title: "Dilan Perera sent a friend request",
      detail: "3 mutual friends",
      kind: "Friends",
      at: minutesAgo(now, 350),
      action: { label: "View", href: routes.attendeeArea.friends },
    }),
    note({
      id: "nt-tonight",
      tab: "reminders",
      title: "Reminder: Colombo Music Fest is tonight",
      detail: "6:00 PM · Viharamahadevi Park",
      kind: "Reminder",
      at: minutesAgo(now, 440),
      action: { label: "Map" },
    }),
    note({
      id: "nt-moved",
      tab: "changes",
      title: `Indie Night Vol. 4 moved to ${day("2027-01-08")}`,
      detail: "Barefoot Live · you stay marked Going",
      kind: "Event change",
      at: daysAgo(now, 1),
      urgent: true,
      sms: true,
      action: { label: "View" },
    }),
    note({
      id: "nt-hill",
      tab: "reminders",
      title: "Hill Events posted a new event",
      detail: `Kandy Food Carnival · ${day("2026-12-20")}`,
      kind: "New event",
      at: daysAgo(now, 2),
      action: { label: "View" },
    }),
    note({
      id: "nt-sanduni",
      tab: "friends",
      title: "Sanduni is going to Galle Literary Festival",
      detail: "Friend activity",
      kind: "Friends",
      at: daysAgo(now, 3),
      action: { label: "View", href: routes.attendeeArea.friend("att-sanduni") },
    }),
    note({
      id: "nt-hot",
      tab: "reminders",
      title: "Hot near you: Jazz on the Green",
      detail: `642 going · ${day("2026-12-13")}`,
      kind: "Near you",
      at: daysAgo(now, 4),
      action: { label: "View" },
    }),
    note({
      id: "nt-review",
      tab: "reminders",
      title: "Review Laugh Out Loud Comedy",
      // it ended 8 days ago and reviews stay open 14 days (lib/attendee.ts REVIEW_DAYS)
      detail: `The review window is open until ${day(dayAfter(now, 6))}`,
      kind: "Reminder",
      at: daysAgo(now, 5),
      action: { label: "Review", href: routes.attendeeArea.writeReview("ev-laugh-out-loud") },
    }),
  ];
}

// C13's people and C56's profile, plus friends for C54's invite list.
function samplePeople(now: Date): Person[] {
  const musicFest = { eventId: "ev-colombo-music-fest", title: "Colombo Music Fest", date: dayAfter(now, 0) };
  return [
    { ...person, id: "att-dilan", name: "Dilan Perera", handle: "dilan.p", relation: "request", mutualFriends: 3, interests: ["Music", "Tech"] },
    { ...person, id: "att-nethmi", name: "Nethmi Silva", handle: "nethmi", district: "Gampaha", relation: "request", mutualFriends: 1, interests: ["Comedy"] },
    {
      ...person,
      id: "att-sanduni",
      name: "Sanduni Fernando",
      handle: "sanduni",
      bio: "Gigs, food and the occasional 5K.",
      mutualFriends: 12,
      interests: ["Music", "Food festivals", "Colombo", "Running"],
      counts: { attended: 31, friends: 204, following: 22 },
      going: [musicFest, { eventId: "ev-art-market", title: "Art Market Colombo", date: "2027-01-09" }],
      past: [
        { eventId: "ev-laugh-out-loud", title: "Laugh Out Loud Comedy", date: dayAfter(now, -8) },
        { eventId: "ev-rooftop-1", title: "Rooftop Sessions Vol. 1", date: "2026-10-24" },
      ],
    },
    {
      ...person,
      id: "att-ravindu",
      name: "Ravindu Jayasuriya",
      handle: "ravindu.j",
      mutualFriends: 8,
      interests: ["Music", "Tech"],
      counts: { attended: 18, friends: 96, following: 9 },
      going: [musicFest],
      interested: ["ev-jazz-green"],
    },
    {
      ...person,
      id: "att-ayesha",
      name: "Ayesha Rahman",
      handle: "ayesha.r",
      district: "Galle",
      mutualFriends: 5,
      interests: ["Books", "Food festivals"],
      counts: { attended: 24, friends: 151, following: 30 },
      going: [{ eventId: "ev-galle-literary", title: "Galle Literary Festival", date: "2027-01-23" }],
    },
    { ...person, id: "att-malith", name: "Malith Jayawardena", handle: "malith", mutualFriends: 6, interested: ["ev-colombo-music-fest"] },
    { ...person, id: "att-hiruni", name: "Hiruni Perera", handle: "hiruni.p", district: "Kandy", mutualFriends: 2 },
    {
      ...person,
      id: "att-kasun-w",
      name: "Kasun Wijesinghe",
      handle: "kasunw",
      relation: "suggested",
      mutualFriends: 2,
      reason: "Going to Kandy Food Carnival",
    },
    { ...person, id: "att-ishara", name: "Ishara Gunawardena", handle: "ishara.g", relation: "suggested", mutualFriends: 5 },
  ];
}

// C12's and C48's event boards: one for each event the attendee is going to that has posts.
function sampleForums(now: Date): Pick<AttendeeState, "boards" | "threads" | "questions"> {
  const who = (name: string, role: ForumAuthor["role"] = "Attendee", going = false, verified = false): ForumAuthor => ({ name, role, verified, going });
  const reply = (id: string, author: ForumAuthor, text: string, upvotes: number, at: string): ForumReply => ({ id, author, text, upvotes, at, voted: false });
  return {
    boards: [
      { eventId: "ev-colombo-music-fest", title: "Colombo Music Fest", date: dayAfter(now, 0), going: 1_284 },
      { eventId: "ev-galle-literary", title: "Galle Literary Festival", date: "2027-01-23", going: 342 },
    ],
    threads: [
      {
        id: "th-meet-gate-2",
        eventId: "ev-colombo-music-fest",
        title: "Who’s going? Meet at Gate 2 at 5:30",
        body: "First time going solo. Anyone want to meet up before the first act? I’ll be by the PickMe drop-off.",
        author: who("Sanduni Fernando", "Attendee", true),
        at: daysAgo(now, 1),
        upvotes: 52,
        voted: false,
        replyCount: 34,
        reported: false,
        replies: [
          reply("r1", who("Ravindu Jayasuriya", "Attendee", true), "I’m in! Red cap, can’t miss me.", 14, daysAgo(now, 0, 20)),
          reply("r2", who("Agastra Events", "Organiser", false, true), "Gates now open at 5:30 PM since we’re running late. See you there!", 22, minutesAgo(now, 30)),
          reply("r3", who("Ayesha Rahman"), "Coming from Fort by train, will be there by 5:45.", 6, minutesAgo(now, 15)),
        ],
      },
      {
        id: "th-carpool-nugegoda",
        eventId: "ev-colombo-music-fest",
        title: "Carpool from Nugegoda, 2 seats left",
        body: "Leaving Nugegoda at 4:30. Two seats free, happy to split fuel.",
        author: who("Ravindu Jayasuriya", "Attendee", true),
        at: daysAgo(now, 2),
        upvotes: 17,
        voted: false,
        replyCount: 8,
        reported: false,
        replies: [reply("r1", who("Malith Jayawardena"), "One seat for me please!", 3, daysAgo(now, 1, 5))],
      },
      {
        id: "th-stalls-worth-it",
        eventId: "ev-colombo-music-fest",
        title: "Which stalls are worth it?",
        body: "We’re at C-04 with kottu and lamprais. What else is everyone looking forward to?",
        author: who("Spice Route Catering", "Vendor"),
        at: daysAgo(now, 3),
        upvotes: 30,
        voted: false,
        replyCount: 21,
        reported: false,
        replies: [reply("r1", who("Nethmi Silva"), "The cold brew place from last year, if they’re back.", 7, daysAgo(now, 2))],
      },
      {
        id: "th-glf-talks",
        eventId: "ev-galle-literary",
        title: "Which talks are you going to?",
        body: "Making a list for Saturday. The poetry session at the Fort looks great.",
        author: who("Ayesha Rahman", "Attendee", true),
        at: daysAgo(now, 5),
        upvotes: 9,
        voted: false,
        replyCount: 3,
        reported: false,
        replies: [],
      },
    ],
    questions: [{ id: "q1", eventTitle: "Colombo Music Fest", text: "What time do gates open?", answered: false }],
  };
}

// C05's cards. Their ids match My events, so Going and Interested show on the cards.
function sampleFeed(now: Date): FeedEvent[] {
  const card = (e: Omit<FeedEvent, "verified" | "startTime"> & Partial<FeedEvent>): FeedEvent => ({ verified: true, startTime: null, ...e });
  return [
    card({ id: "ev-colombo-music-fest", title: "Colombo Music Fest", label: "Music · concert", category: "Music", organiser: "Agastra Events", venue: "Viharamahadevi Park", district: "Colombo", date: dayAfter(now, 0), startTime: "18:00", priceLkr: 3_500, friendsGoing: 4, shortLink: "tzra.lk/cmf26" }),
    card({ id: "ev-kandy-food-carnival", title: "Kandy Food Carnival", label: "Food", category: "Food", organiser: "Hill Events", venue: "Kandy City Centre", district: "Kandy", date: "2026-12-20", startTime: "10:00", priceLkr: 0, friendsGoing: 2, shortLink: "tzra.lk/kfc26" }),
    card({ id: "ev-tech-expo-2027", title: "Tech Expo 2027", label: "Tech", category: "Tech", organiser: "TechLK", venue: "BMICH, Colombo", district: "Colombo", date: "2027-01-15", priceLkr: 1_000, friendsGoing: 1, shortLink: "tzra.lk/tx27" }),
    card({ id: "ev-jazz-green", title: "Jazz on the Green", label: "Music", category: "Music", organiser: "Agastra Events", venue: "Race Course Grounds", district: "Colombo", date: "2026-12-13", startTime: "16:00", priceLkr: 0, friendsGoing: 1, shortLink: "tzra.lk/jotg" }),
    card({ id: "ev-galle-literary", title: "Galle Literary Festival", label: "Culture", category: "Culture", organiser: "GLF", venue: "Galle Fort", district: "Galle", date: "2027-01-23", priceLkr: 1_500, friendsGoing: 3, shortLink: "tzra.lk/glf27" }),
    card({ id: "ev-art-market", title: "Art Market Colombo", label: "Art", category: "Culture", organiser: "Colombo Art Collective", venue: "Park Street Mews", district: "Colombo", date: "2027-01-09", priceLkr: 0, friendsGoing: 2, shortLink: "tzra.lk/amc" }),
    card({ id: "ev-sunset-run", title: "Sunset Run 5K", label: "Sports", category: "Sports", organiser: "Run Colombo", venue: "Galle Face", district: "Colombo", date: "2027-01-17", priceLkr: 2_000, friendsGoing: 0, shortLink: "tzra.lk/run5k" }),
    card({ id: "ev-tempest", title: "The Tempest", label: "Theatre", category: "Theatre", organiser: "Stage Lanka", venue: "Lionel Wendt", district: "Colombo", date: "2026-12-27", startTime: "19:30", priceLkr: 2_500, friendsGoing: 0, verified: false, shortLink: "tzra.lk/tempest" }),
  ];
}

// C26's video, C77's photos and one more, newest first.
function samplePromos(now: Date): Promo[] {
  const comment = (id: string, author: string, text: string, likes: number, at: string): PromoComment => ({ id, author, text, likes, at, mine: false });
  return [
    {
      id: "pr-lineup",
      kind: "video",
      duration: "0:24",
      photos: 0,
      organiser: "Agastra Events",
      verified: true,
      following: true,
      at: minutesAgo(now, 120),
      name: "Line-up reveal",
      text: "Line-up reveal! Who are you most excited to see? Full line-up on the event page.",
      eventId: "ev-colombo-music-fest",
      eventLine: "Tonight · Running late · 6:45 PM",
      likes: 1_200,
      liked: false,
      commentCount: 86,
      comments: [
        comment("c1", "Ravindu Jayasuriya", "Can’t wait! Is there parking near Gate 2?", 12, minutesAgo(now, 100)),
        comment("c2", "Ayesha Rahman", "Coming with the whole office", 4, minutesAgo(now, 80)),
        comment("c3", "Kasun Wijesinghe", "Will there be vegan food stalls?", 0, minutesAgo(now, 60)),
      ],
    },
    {
      id: "pr-jazz-photos",
      kind: "photos",
      duration: "",
      photos: 5,
      organiser: "Agastra Events",
      verified: true,
      following: true,
      at: daysAgo(now, 4),
      name: "Last year on the lawn",
      text: "Last year on the lawn. Jazz on the Green is back this Sunday, free entry. Swipe for more.",
      eventId: "ev-jazz-green",
      eventLine: `${day("2026-12-13")} · 4:00 PM · Free`,
      likes: 410,
      liked: false,
      commentCount: 22,
      comments: [comment("c1", "Sanduni Fernando", "Best Sunday of last December.", 3, daysAgo(now, 3))],
    },
    {
      id: "pr-kandy-food",
      kind: "video",
      duration: "0:15",
      photos: 0,
      organiser: "Hill Events",
      verified: true,
      following: true,
      at: daysAgo(now, 5),
      name: "Fifty stalls",
      text: "Fifty stalls, one weekend. Here’s a taste of what’s coming to Kandy.",
      eventId: "ev-kandy-food-carnival",
      eventLine: `${day("2026-12-20")} · 10:00 AM · Free`,
      likes: 230,
      liked: false,
      commentCount: 9,
      comments: [],
    },
  ];
}

// C14's list and chats: the event group chat, an organiser and two friends.
function sampleConversations(now: Date): AttendeeState["conversations"] {
  const msg = (id: string, from: string | null, text: string, at: string, more: Partial<ChatMessage> = {}): ChatMessage => ({ id, from, text, at, ...more });
  return [
    {
      id: "cv-music-fest",
      kind: "group",
      name: "Colombo Music Fest",
      verified: false,
      withId: "ev-colombo-music-fest",
      detail: "only people marked Going",
      members: 86,
      invited: [],
      mutedUntil: null,
      unread: 2,
      messages: [
        msg("m1", "Ravindu", "Anyone taking the train from Fort?", minutesAgo(now, 140)),
        msg("m2", null, "Yes! Leaving at 4:45, meet at the ticket counter", minutesAgo(now, 130)),
        msg("m3", "Sanduni", "Count me in. Gates open 5 PM right?", minutesAgo(now, 120)),
        msg("m4", "Agastra Events", "Gates now open at 5:30 PM (running late)", minutesAgo(now, 25), { announcement: true }),
        msg("m5", null, "Thanks, see you at Gate 2", minutesAgo(now, 20)),
      ],
    },
    {
      id: "cv-agastra",
      kind: "organiser",
      name: "Agastra Events",
      verified: true,
      withId: "org-agastra",
      detail: "usually replies within a day",
      unread: 0,
      messages: [
        msg("m1", null, "Hi, is there a coat check at Colombo Music Fest?", daysAgo(now, 1, 3)),
        msg("m2", "Agastra Events", "Yes, coat check at Gate 1, LKR 200.", daysAgo(now, 1, 1)),
      ],
    },
    {
      id: "cv-sanduni",
      kind: "friend",
      name: "Sanduni Fernando",
      verified: false,
      withId: "att-sanduni",
      detail: "",
      unread: 1,
      messages: [
        msg("m1", "Sanduni Fernando", "Are you going tonight?", minutesAgo(now, 300)),
        msg("m2", null, "Yes! Running late though, 6:45 now", minutesAgo(now, 290)),
        msg("m3", null, "", minutesAgo(now, 289), { event: { eventId: "ev-colombo-music-fest", title: "Colombo Music Fest", date: dayAfter(now, 0) } }),
        msg("m4", "Sanduni Fernando", "See you there!", minutesAgo(now, 280)),
      ],
    },
    {
      id: "cv-ravindu",
      kind: "friend",
      name: "Ravindu Jayasuriya",
      verified: false,
      withId: "att-ravindu",
      detail: "",
      unread: 0,
      messages: [
        msg("m1", null, "How was the queue at the last one?", daysAgo(now, 4, 2)),
        msg("m2", "Ravindu Jayasuriya", "", daysAgo(now, 4), { file: { name: "queue-at-gate.jpg", label: "Photo" } }),
      ],
    },
  ];
}

// the fields most events share, so each sample lists only what's different
const base = {
  startTime: null,
  priceLkr: null,
  status: "going",
  change: null,
  friendsGoing: 0,
  friendName: null,
  knowBeforeYouGo: "",
  review: null,
  draft: null,
  stalls: [],
  visibility: "friends",
} satisfies Omit<MyEvent, "id" | "title" | "organiser" | "venue" | "date">;

export function sampleAttendeeState(now: Date): AttendeeState {
  return {
    events: [
      // ---------- Going, still to come (C09, C10) ----------
      {
        ...base,
        id: "ev-colombo-music-fest",
        title: "Colombo Music Fest",
        organiser: "Agastra Events",
        venue: "Viharamahadevi Park",
        date: dayAfter(now, 0),
        startTime: "18:00",
        change: { kind: "late", newTime: "18:45" },
        knowBeforeYouGo: "Casual dress · paid parking at Town Hall · 18+ after 9 PM · bring a rain jacket.",
      },
      {
        ...base,
        id: "ev-kandy-food-carnival",
        title: "Kandy Food Carnival",
        organiser: "Hill Events",
        venue: "Kandy City Centre",
        date: "2026-12-20",
        startTime: "10:00",
        visibility: "only-me",
      },
      {
        ...base,
        id: "ev-indie-night-4",
        title: "Indie Night Vol. 4",
        organiser: "Barefoot Live",
        venue: "Barefoot Garden",
        date: "2026-12-18",
        startTime: "19:00",
        change: { kind: "postponed", newDate: "2027-01-08" },
      },
      {
        ...base,
        id: "ev-sunset-acoustic",
        title: "Sunset Acoustic Night",
        organiser: "Lavinia Live",
        venue: "Mount Lavinia Beach",
        date: "2026-12-13",
        startTime: "17:30",
        change: { kind: "cancelled" },
      },
      {
        ...base,
        id: "ev-galle-literary",
        title: "Galle Literary Festival",
        organiser: "GLF",
        venue: "Galle Fort",
        date: "2027-01-23",
        startTime: "09:00",
        visibility: "everyone",
      },

      // ---------- Interested (C42) ----------
      {
        ...base,
        id: "ev-jazz-green",
        title: "Jazz on the Green",
        organiser: "Agastra Events",
        venue: "Race Course Grounds",
        date: "2026-12-13",
        priceLkr: 0,
        status: "interested",
        friendsGoing: 1,
        friendName: "Ravindu",
      },
      {
        ...base,
        id: "ev-tech-expo-2027",
        title: "Tech Expo 2027",
        organiser: "TechLK",
        venue: "BMICH",
        date: "2027-01-15",
        priceLkr: 1_000,
        status: "interested",
        friendsGoing: 1,
      },
      { ...base, id: "ev-carols", title: "Carols by Candlelight", organiser: "Colombo Choral Society", venue: "Galle Face", date: "2026-12-24", priceLkr: 0, status: "interested" },
      {
        ...base,
        id: "ev-art-market",
        title: "Art Market Colombo",
        organiser: "Colombo Art Collective",
        venue: "Park Street Mews",
        date: "2027-01-09",
        priceLkr: 0,
        status: "interested",
        friendsGoing: 2,
      },
      { ...base, id: "ev-sunset-run", title: "Sunset Run 5K", organiser: "Run Colombo", venue: "Galle Face", date: "2027-01-17", priceLkr: 2_000, status: "interested" },

      // ---------- Going, already happened (C43, C73) ----------
      // ended 8 days ago, so its review has 6 of its 14 days left
      {
        ...base,
        id: "ev-laugh-out-loud",
        title: "Laugh Out Loud Comedy",
        organiser: "Punchline LK",
        venue: "Lionel Wendt",
        date: dayAfter(now, -8),
        stalls: [{ id: "st-wendt-cafe", name: "Wendt Café", detail: "Food and drink · in the foyer" }],
      },
      {
        ...base,
        id: "ev-tech-talks",
        title: "Tech Talks Colombo",
        organiser: "TechLK",
        venue: "BMICH",
        // ended 16 days ago: just past the 14-day window, so its review is closed
        date: dayAfter(now, -16),
        review: {
          stars: 4,
          at: `${dayAfter(now, -14)}T20:10:00+05:30`,
          text: "Good speakers. The hall got very warm.",
          reply: { from: "TechLK", text: "Thanks! We’ve booked a bigger hall for next time." },
        },
      },
      { ...base, id: "ev-rooftop-1", title: "Rooftop Sessions Vol. 1", organiser: "Agastra Events", venue: "Cinnamon Life rooftop", date: "2026-10-24" },
      {
        ...base,
        id: "ev-colombo-music-fest-2025",
        title: "Colombo Music Fest 2025",
        organiser: "Agastra Events",
        venue: "Viharamahadevi Park",
        date: "2025-12-13",
        review: { stars: 5, at: "2025-12-15T09:30:00+05:30", text: "Best night of the year. The map made finding food easy." },
      },
    ],

    // ---------- Profile (C10, C63) ----------
    profile: {
      name: "Reshan Tennekoon",
      handle: "reshan",
      district: "Colombo",
      bio: "Live music, food festivals and anything tech. Usually near the front row.",
      interests: ["Music", "Food festivals", "Tech", "Colombo", "Comedy"],
      friendsCount: 132,
    },
    privacy: { profile: "everyone", going: "friends", friendsList: "friends", eventsAttended: "friends", messages: "friends" },
    following: [
      { id: "org-agastra", name: "Agastra Events", kind: "organiser", verified: true, detail: "Concerts · Colombo", rating: 4.6 },
      { id: "org-hill", name: "Hill Events", kind: "organiser", verified: true, detail: "Food festivals · Kandy", rating: 4.3 },
      { id: "org-techlk", name: "TechLK", kind: "organiser", verified: true, detail: "Tech · Colombo", rating: 4.7 },
      { id: "org-punchline", name: "Punchline LK", kind: "organiser", verified: true, detail: "Comedy · Colombo", rating: 4.4 },
      { id: "att-sanduni", name: "Sanduni Fernando", kind: "attendee", verified: false, detail: "also your friend", rating: null },
    ],

    // ---------- Settings (C11, C68, C69) ----------
    settings: {
      email: "reshan@example.com",
      passwordChangedAt: "2026-10-02T09:00:00+05:30",
      pendingContact: null,
      notify: { reminders: true, newEvents: true, friends: false, nearby: true },
      channels: { push: true, sms: true },
      language: "en",
      theme: "light",
      dataRequest: null,
      deletionRequestedAt: null,
    },
    blocked: [
      { id: "att-kasun", name: "Kasun Perera", kind: "attendee", at: `${dayAfter(now, -3)}T18:20:00+05:30` },
      { id: "org-quick-promo", name: "Quick Promo LK", kind: "organiser", at: "2026-10-14T11:00:00+05:30" },
    ],
    reports: [
      {
        id: "rp-1",
        what: "Post in Colombo Music Scene",
        quote: "“Cheap tickets, DM me”",
        why: "Scam",
        at: `${dayAfter(now, 0)}T08:40:00+05:30`,
        status: "open",
      },
      { id: "rp-2", what: "Review on Hill Events", quote: "Not about the event", why: "Off-topic", at: "2026-11-02T10:00:00+05:30", status: "removed" },
      { id: "rp-3", what: "User @promo_lk", quote: "", why: "Spam", at: "2026-10-14T10:30:00+05:30", status: "blocked" },
    ],

    // ---------- Notifications, friends and messages (C13–C15, C52–C56, C61) ----------
    notifications: sampleNotifications(now),
    people: samplePeople(now),
    conversations: sampleConversations(now),

    // ---------- Forums and the home feed (C05, C12, C26, C48, C77) ----------
    ...sampleForums(now),
    feed: sampleFeed(now),
    promos: samplePromos(now),
  };
}
