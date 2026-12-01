// The shapes of the attendee's records, like provider-types.ts for vendors and freelancers.
// STAND-IN until EN-03 (data): the real API's types replace these, keeping the field names where
// they match.
import type { KnowBeforeYouGo, PortalNotification } from "@/lib/data/portal-types";

// Going: the attendee will be there (joins the group chat, gets live updates, can review it).
// Interested: only a bookmark, seen by nobody else (C42's footnote).
export type MyEventStatus = "going" | "interested";

// What the organiser changed about an event (C09's chips). null on the event = on time.
export type EventChange =
  | { kind: "late"; newTime: string }
  | { kind: "postponed"; newDate: string }
  | { kind: "cancelled" };

// The four scores for the organiser and event, and three for each stall (C16). Each is 1–5;
// facilities is optional, and 0 means not rated.
export type EventScores = { organisation: number; value: number; overall: number; facilities: number };
export type StallScores = { quality: number; value: number; service: number };

// What the attendee filled in on C16, kept to show it again when they edit or come back to a draft.
export type ReviewInput = { scores: EventScores; text: string; stalls: Record<string, StallScores> };

// The attendee's own review of an event they went to (C43, C47). `stars` is the average of the
// scores they gave. input is missing on reviews written before C16 existed.
export type MyReview = {
  stars: number;
  at: string;
  text?: string;
  input?: ReviewInput;
  // the organiser's answer (C47's "Reply from TechLK")
  reply?: { from: string; text: string };
};

// A stall the attendee visited at an event, to rate on C16.
export type VisitedStall = { id: string; name: string; detail: string };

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
  // "Save for later" on C16: what was filled in, not posted yet
  draft: ReviewInput | null;
  // stalls they visited (C16's "Stall vendors you visited")
  stalls: VisitedStall[];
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
  // districts the feed shows as well as the home one (C29's "Also show")
  alsoDistricts: string[];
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

// ---------- Forums (C12, C48, C51) ----------

// How a post shows who wrote it (C48's Badges): their role, and Going if they share it.
export type ForumAuthor = { name: string; role: "Attendee" | "Organiser" | "Vendor"; verified: boolean; going: boolean };

export type ForumReply = { id: string; author: ForumAuthor; at: string; text: string; upvotes: number; voted: boolean };

// A thread on an event's board (C12, C48).
export type ForumThread = {
  id: string;
  eventId: string;
  title: string;
  body: string;
  author: ForumAuthor;
  at: string;
  upvotes: number;
  voted: boolean;
  replies: ForumReply[];
  // all replies, counting older ones the samples leave out
  replyCount: number;
  reported: boolean;
};

// An event's board (C48's heading): which event, and how many are going.
export type Board = { eventId: string; title: string; date: string; going: number };

// A question the attendee asked on an event's Q&A (C12's Event Q&A panel).
export type MyQuestion = { id: string; eventTitle: string; text: string; answered: boolean };

// ---------- Home feed (C05, C23–C26, C77, C81) ----------

// An event in the feed (C05's cards). Going and Interested come from the attendee's own events.
export type FeedEvent = {
  id: string;
  title: string;
  // the chip on the picture, e.g. "Music · concert", and the category filters match `category`
  label: string;
  category: string;
  organiser: string;
  verified: boolean;
  venue: string;
  district: string;
  date: string;
  startTime: string | null;
  priceLkr: number;
  friendsGoing: number;
  // the short link Share shows (C24)
  shortLink: string;
};

export type PromoComment = { id: string; author: string; at: string; text: string; likes: number; mine: boolean };

// One promo in the Promos view (C26 a video, C77 a set of photos).
export type Promo = {
  id: string;
  kind: "video" | "photos";
  // "0:24" for a video, how many photos for a set
  duration: string;
  photos: number;
  organiser: string;
  verified: boolean;
  following: boolean;
  at: string;
  // the short name the comments dialog uses (C25): "Line-up reveal"
  name: string;
  text: string;
  eventId: string;
  // under the event's name: "Tonight · Running late · 6:45 PM"
  eventLine: string;
  likes: number;
  liked: boolean;
  comments: PromoComment[];
  commentCount: number;
};

// ---------- Settings ----------

// Settings (C11) other than privacy.
export type AttendeeSettings = {
  email: string;
  passwordChangedAt: string;
  // the phone number to log in with, once one is added through the contact dialog (C71)
  phone?: string;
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

// ---------- Events, organisers and stalls (C06–C08, C22, C27, C30–C41) ----------

// Leaderboard tiers (C27).
export type Tier = "Top Rated" | "Rising" | "New";

// An organiser as attendees see them (C22).
export type AttendeeOrganiser = {
  id: string;
  name: string;
  verified: boolean;
  tier: Tier;
  // "Concerts and festivals"
  kind: string;
  district: string;
  about: string;
  rating: number;
  reviews: number;
  // place among organisers (C22's "#4")
  rank: number;
  followers: number;
  eventsRun: number;
  // C22's "Reviews from attendees"
  scores: { organisation: number; value: number };
  reviewList: { id: string; by: string; stars: number; event: string; text: string }[];
  // friends who follow them (C22's "Sanduni, Ravindu and 6 more"): Person ids, and how many more
  friendIds: string[];
  moreFriends: number;
};

// One stall at an event (C32, C35).
export type EventStall = {
  id: string;
  // "B-14"
  number: string;
  // "Food court"
  zone: string;
  name: string;
  type: "Food" | "Drinks" | "Merch";
  // "Kottu, rice and curry, juices"
  detail: string;
  minLkr: number;
  maxLkr: number;
  rating: number;
  ratings: number;
  verified: boolean;
  scores: { quality: number; value: number; service: number };
  menu: { item: string; priceLkr: number }[];
};

// What a venue map pin marks (C08's filter pills). Stalls are drawn in their zones instead.
export type MapPinKind = "stage" | "toilets" | "entrance" | "parking" | "firstAid" | "registration" | "water";

// One pin or zone on the venue map (C08). x and y are percent from the map's top left, as the
// organiser placed them; zones also have a width and height in percent.
export type MapPin = { id: string; kind: MapPinKind; label: string; detail: string; x: number; y: number };
export type MapZone = { name: string; stalls: string[]; x: number; y: number; w: number; h: number };

// A question on the event page (C07, C33, C36). by is null for the attendee's own.
export type EventQuestion = { id: string; text: string; by: string | null; at: string; answer: string | null };

// An event as attendees see it on its own page (C07, C30–C41) and in Explore (C06). The feed's
// cards (FeedEvent) are the short version; whether they're going is their MyEvent with the same id.
export type AttendeeEvent = {
  id: string;
  title: string;
  organiserId: string;
  // the feed's category (FEED_CATEGORIES) and C07's chip, "Music · concert"
  category: string;
  kind: string;
  // what an interest or a search can match
  tags: string[];
  district: string;
  venue: string;
  // "Viharamahadevi Park, Colombo 7", and how to get in
  address: string;
  venueNote: string;
  // the first day; a postponed event's new day is in `change`
  date: string;
  startTime: string;
  endTime: string;
  // 0 = free
  priceLkr: number;
  // where the organiser sells tickets; null = no ticket needed
  ticketUrl: string | null;
  // "All ages", "18+ after 9 PM"
  ageRating: string;
  about: string;
  change: EventChange | null;
  // the organiser's words about the change or the live update (C07's yellow banner)
  changeNote: string;
  // C39's "Tickets" row
  ticketsNote: string;
  know: KnowBeforeYouGo | null;
  // C30's Schedule; `was` is the time before it moved
  schedule: { time: string; what: string; was?: string }[];
  // C31's Line-up
  lineup: { time: string; act: string; stage: string; was?: string }[];
  stalls: EventStall[];
  pins: MapPin[];
  zones: MapZone[];
  mapUpdatedAt: string | null;
  questions: EventQuestion[];
  going: number;
  interested: number;
  // people in the event group chat (C07, C38)
  chatMembers: number;
  // the promo album's first tiles (C30) and how many there are
  album: { label: string; video: boolean }[];
  albumTotal: number;
  // the short share link (C80)
  link: string;
};

// One line of a leaderboard (C27).
export type BoardRow = { id: string; name: string; rating: number; reviews: number; tier: Tier; district: string; category: string };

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
  boards: Board[];
  threads: ForumThread[];
  questions: MyQuestion[];
  feed: FeedEvent[];
  promos: Promo[];
  // every published event with its full page (C06, C07), organisers and the leaderboards (C22, C27)
  catalogue: AttendeeEvent[];
  organisers: AttendeeOrganiser[];
  leaderboards: { organisers: BoardRow[]; vendors: BoardRow[] };
  // C29's "Suggested for you"
  suggestedInterests: string[];
};
