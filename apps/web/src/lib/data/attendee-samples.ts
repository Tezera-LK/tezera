import "server-only";
import type { AttendeeState, MyEvent } from "@/lib/data/attendee-types";

// Made-up records for the attendee pages in preview mode, so every screen in the Figma attendee
// file (C…) has something to show. Never used in production builds (lib/data/attendee.ts checks
// lib/preview.ts). Real data comes from EN-03.
//
// The events, people and settings are the file's own (December 2026 and January 2027). Events that
// must stay "tonight" or "recently ended" to look right follow the clock instead.

// Bump when the samples change shape, so a running next dev drops the old copy (attendee-store.ts).
export const SAMPLE_VERSION = 3;

// "YYYY-MM-DD", some days after today in Sri Lanka (negative = before)
function dayAfter(now: Date, days: number): string {
  return new Date(now.getTime() + days * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });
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
      { ...base, id: "ev-laugh-out-loud", title: "Laugh Out Loud Comedy", organiser: "Punchline LK", venue: "Lionel Wendt", date: dayAfter(now, -8) },
      {
        ...base,
        id: "ev-tech-talks",
        title: "Tech Talks Colombo",
        organiser: "TechLK",
        venue: "BMICH",
        // ended 16 days ago: just past the 14-day window, so its review is closed
        date: dayAfter(now, -16),
        review: { stars: 4, at: `${dayAfter(now, -14)}T20:10:00+05:30` },
      },
      { ...base, id: "ev-rooftop-1", title: "Rooftop Sessions Vol. 1", organiser: "Agastra Events", venue: "Cinnamon Life rooftop", date: "2026-10-24" },
      {
        ...base,
        id: "ev-colombo-music-fest-2025",
        title: "Colombo Music Fest 2025",
        organiser: "Agastra Events",
        venue: "Viharamahadevi Park",
        date: "2025-12-13",
        review: { stars: 5, at: "2025-12-15T09:30:00+05:30" },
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
  };
}
