// The shapes of the attendee's records, like provider-types.ts for vendors and freelancers.
// STAND-IN until EN-03 (data): the real API's types replace these, keeping the field names where
// they match.

// Going: the attendee will be there (joins the group chat, gets live updates, can review it).
// Interested: only a bookmark, seen by nobody else (C42's footnote).
export type MyEventStatus = "going" | "interested";

// What the organiser changed about an event (C09's chips). null on the event = on time.
export type EventChange =
  | { kind: "late"; newTime: string }
  | { kind: "postponed"; newDate: string }
  | { kind: "cancelled" };

// The attendee's own review of an event they went to (C43).
export type MyReview = { stars: number; at: string };

// One event on My events (C09, C42, C43).
export type MyEvent = {
  id: string;
  title: string;
  venue: string;
  // "2026-12-20", the day in Sri Lanka
  date: string;
  // "18:00", or null when the organiser gave no time
  startTime: string | null;
  // 0 = free; null = not shown (Going rows leave the price out)
  priceLkr: number | null;
  status: MyEventStatus;
  change: EventChange | null;
  // friends who marked Going, and the name to show when it's just one ("Ravindu is going")
  friendsGoing: number;
  friendName: string | null;
  // the organiser's "Know before you go" note (C09's Tonight panel)
  knowBeforeYouGo: string;
  review: MyReview | null;
};

// Everything the attendee's pages read, as one copy (lib/data/attendee.ts).
export type AttendeeState = {
  events: MyEvent[];
};
