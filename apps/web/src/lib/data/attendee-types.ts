// The shapes of the attendee's records, like provider-types.ts for vendors and freelancers.
// STAND-IN until EN-03 (data): the real API's types replace these, keeping the field names where
// they match.
import type { PortalNotification } from "@/lib/data/portal-types";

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

// Who can see something (C10's "Who can see what", C11's Privacy).
export type Audience = "everyone" | "friends" | "only-me";

// One event on My events (C09, C42, C43).
export type MyEvent = {
  id: string;
  title: string;
  // who runs it, as C73's table shows under the title
  organiser: string;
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
  // who can see that they're going (C10's rows: "friends can see", "only me", "everyone")
  visibility: Audience;
};

// The attendee's own profile (C10, C63).
export type AttendeeProfile = {
  name: string;
  // without the @
  handle: string;
  district: string;
  bio: string;
  interests: string[];
  // until the Friends slice (C13) keeps a real list
  friendsCount: number;
};

// The five "Who can see what" choices (C10's panel, C11's Privacy).
export type Privacy = {
  profile: Audience;
  going: Audience;
  friendsList: Audience;
  eventsAttended: Audience;
  messages: Audience;
};

// An organiser or person the attendee follows (C74).
export type Followed = {
  id: string;
  name: string;
  kind: "organiser" | "attendee";
  verified: boolean;
  // "Concerts · Colombo" for organisers, "also your friend" for people
  detail: string;
  rating: number | null;
};

// Someone the attendee blocked (C68).
export type BlockedAccount = { id: string; name: string; kind: "attendee" | "organiser"; at: string };

// Something the attendee reported, and what happened (C69).
export type MyReport = {
  id: string;
  // "Post in Colombo Music Scene", and the words reported
  what: string;
  quote: string;
  why: string;
  at: string;
  status: "open" | "removed" | "blocked";
};

// ---------- Notifications (C15, C61) ----------

// C15's tabs other than All.
export type AttendeeNotificationTab = "changes" | "reminders" | "friends";

// One notification. The shared fields (title, short wording for the bell, time, unread, button)
// are the organiser's, so the bell in the top bar (C61) reads attendee ones the same way.
export type AttendeeNotification = PortalNotification & {
  tab: AttendeeNotificationTab;
  // an event you're going to changed (late, moved, cancelled): drawn highlighted
  urgent: boolean;
  // "SMS sent": it also went out by text message
  sms: boolean;
};

// ---------- Friends (C13, C56) ----------

// How someone stands with the attendee: a friend, asking to be one, suggested (C13's "People you may
// know"), asked by the attendee and waiting, or nobody yet (found by search).
export type Relation = "friend" | "request" | "suggested" | "sent" | "none";

// An event on a person's profile (C56's Going and Past events tabs).
export type PersonEvent = { eventId: string; title: string; date: string };

// Another attendee (C13, C56). Only what they share with the attendee is filled in (C56's note).
export type Person = {
  id: string;
  name: string;
  handle: string;
  district: string;
  bio: string;
  relation: Relation;
  mutualFriends: number;
  interests: string[];
  counts: { attended: number; friends: number; following: number };
  going: PersonEvent[];
  past: PersonEvent[];
  // events they marked Interested, by id (C54 shows "Interested" next to their name)
  interested: string[];
  // why they're suggested (C13): "Going to Kandy Food Carnival"; empty to show mutual friends
  reason: string;
};

// ---------- Messages (C14, C52–C55) ----------

// One message. from is null for the attendee's own; a group's messages name who sent them.
export type ChatMessage = {
  id: string;
  from: string | null;
  text: string;
  at: string;
  // a photo or file, by name only until storage exists (EN-03)
  file?: { name: string; label: string };
  // an event card shared into the chat (C52)
  event?: PersonEvent;
  // the organiser's announcement in a group chat, drawn as a yellow bar (C14)
  announcement?: boolean;
};

// A chat with a friend (C52), an event's group chat (C14) or an organiser (C53).
export type Conversation = {
  id: string;
  kind: "friend" | "group" | "organiser";
  name: string;
  verified: boolean;
  // the friend (Person id), the event, or the organiser it's with
  withId: string;
  // under the name: "86 members · only people marked Going"
  detail: string;
  unread: number;
  messages: ChatMessage[];
  // group chats only: members, friends invited (C54), muted until when (C55)
  members?: number;
  invited?: string[];
  mutedUntil?: string | null;
  // reported (C58)
  reported?: boolean;
};

// ---------- Settings ----------

// Settings (C11) other than privacy.
export type AttendeeSettings = {
  email: string;
  passwordChangedAt: string;
  // a new email or phone waiting for its code (C71)
  pendingContact: string | null;
  // the switches; event changes are always on
  notify: Record<"reminders" | "newEvents" | "friends" | "nearby", boolean>;
  // C15's "How you get them": push and in-app, and SMS for urgent changes
  channels: Record<"push" | "sms", boolean>;
  language: "en" | "si" | "ta";
  theme: "light" | "dark" | "system";
  // "Request my data" (C65): when, in which format and where the link goes
  dataRequest: { at: string; format: "json" | "pdf"; to: string } | null;
  // "Delete account" (C66): it's deleted 30 days after this, unless they log back in
  deletionRequestedAt: string | null;
};

// Everything the attendee's pages read, as one copy (lib/data/attendee.ts).
export type AttendeeState = {
  events: MyEvent[];
  profile: AttendeeProfile;
  privacy: Privacy;
  following: Followed[];
  settings: AttendeeSettings;
  blocked: BlockedAccount[];
  reports: MyReport[];
  notifications: AttendeeNotification[];
  people: Person[];
  conversations: Conversation[];
};
