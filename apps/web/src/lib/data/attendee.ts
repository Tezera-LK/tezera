import "server-only";
import { cache } from "react";
import type { Session } from "@/lib/auth/session";
import { readAttendeeState, writeAttendeeState } from "@/lib/data/attendee-store";
import type {
  AttendeeEvent,
  AttendeeNotification,
  AttendeeProfile,
  AttendeeSettings,
  AttendeeState,
  Audience,
  BlockedAccount,
  ChatMessage,
  Conversation,
  Followed,
  ForumAuthor,
  ForumThread,
  MyEvent,
  MyEventStatus,
  MyReport,
  Person,
  Privacy,
  Promo,
  ReviewInput,
} from "@/lib/data/attendee-types";
import { newestFirst } from "@/lib/format";
import { previewMode } from "@/lib/preview";

// The only way the attendee pages read and write data, like lib/data/provider.ts for vendors and
// freelancers. Pages call these functions and never talk to the backend directly.
//
// STAND-IN until EN-03 (data) and EN-04 (sign-in) are wired in: sample records from
// attendee-samples.ts in preview mode (`next dev` and dev.tezera.lk, lib/preview.ts), kept in
// attendee-store.ts; nothing in other builds, so the live site never shows made-up events.
// Every function takes the session, because the real versions will read as that user.

const useSamples = previewMode;

// Everything the signed-in attendee's pages read, as one copy. null outside preview mode or for
// other roles. React cache(): the layout and the page share one read per request.
export const getAttendeeState = cache(async (session: Session): Promise<AttendeeState | null> => {
  if (!useSamples || session.role !== "attendee") return null;
  return readAttendeeState();
});

// What a write returns: the saved record, or why it couldn't be saved.
export type AttendeeWrite<T> = { ok: true; value: T } | { ok: false; error: string };

const NO_BACKEND =
  "Saving needs the backend (EN-03), which isn't connected yet. In next dev, changes are kept until the dev server restarts.";
const GONE = "That event isn't on your list any more.";

// Runs one change on the signed-in attendee's records. `change` returns the saved record, or null
// when what it should change isn't there.
async function write<T>(session: Session, change: (draft: AttendeeState) => T | null): Promise<AttendeeWrite<T>> {
  if (!useSamples || session.role !== "attendee") return { ok: false, error: NO_BACKEND };
  const value = writeAttendeeState(change);
  return value === null ? { ok: false, error: GONE } : { ok: true, value };
}

// ---------- My events (C09, C42, C43) ----------

// "Going" on an Interested event (C42): it moves to Upcoming.
export async function markGoing(session: Session, eventId: string): Promise<AttendeeWrite<MyEvent>> {
  return write(session, (s) => {
    const event = s.events.find((e) => e.id === eventId && e.status === "interested");
    if (!event) return null;
    followStatus(s, eventId, "interested", "going");
    event.status = "going";
    return event;
  });
}

// "Remove" on an Interested event (C42): it leaves My events. Going events aren't removed here.
export async function removeInterest(session: Session, eventId: string): Promise<AttendeeWrite<MyEvent>> {
  return write(session, (s) => {
    const index = s.events.findIndex((e) => e.id === eventId && e.status === "interested");
    if (index === -1) return null;
    followStatus(s, eventId, "interested", null);
    return s.events.splice(index, 1)[0];
  });
}

// ---------- Profile (C10, C63, C74) ----------

// "Save changes" (C63), or removing one interest with its × (C10).
export async function saveProfile(session: Session, patch: Partial<AttendeeProfile>): Promise<AttendeeWrite<AttendeeProfile>> {
  return write(session, (s) => Object.assign(s.profile, patch));
}

// "Who can see what" (C10's panel and C11's Privacy).
export async function savePrivacy(session: Session, patch: Partial<Privacy>): Promise<AttendeeWrite<Privacy>> {
  return write(session, (s) => Object.assign(s.privacy, patch));
}

// "Following" pressed again (C74): stop following.
export async function unfollow(session: Session, id: string): Promise<AttendeeWrite<Followed>> {
  return write(session, (s) => {
    const index = s.following.findIndex((f) => f.id === id);
    return index === -1 ? null : s.following.splice(index, 1)[0];
  });
}

// ---------- Settings (C11, C65–C68, C71, C72) ----------

export async function saveAttendeeSettings(session: Session, patch: Partial<AttendeeSettings>): Promise<AttendeeWrite<AttendeeSettings>> {
  return write(session, (s) => Object.assign(s.settings, patch));
}

// "Unblock" (C68).
export async function unblockAccount(session: Session, id: string): Promise<AttendeeWrite<BlockedAccount>> {
  return write(session, (s) => {
    const index = s.blocked.findIndex((b) => b.id === id);
    return index === -1 ? null : s.blocked.splice(index, 1)[0];
  });
}

// ---------- Notifications (C15, C61) ----------

// Newest first; [] outside preview mode. The bell in the top bar reads these too (lib/data/portal.ts).
export async function getAttendeeNotifications(session: Session): Promise<AttendeeNotification[]> {
  const state = await getAttendeeState(session);
  // a copy: the cached state must not be reordered in place
  return [...(state?.notifications ?? [])].sort((a, b) => newestFirst(a.at, b.at));
}

// "Mark all read" (C15, C61).
export async function markAttendeeNotificationsRead(session: Session): Promise<AttendeeWrite<number>> {
  return write(session, (s) => {
    for (const n of s.notifications) n.unread = false;
    return s.notifications.length;
  });
}

// ---------- Friends (C13, C56, C59) ----------

// "Accept" or "Decline" on a friend request (C13). Declining removes the request; they aren't told.
export async function answerFriendRequest(session: Session, id: string, accept: boolean): Promise<AttendeeWrite<Person>> {
  return write(session, (s) => {
    const index = s.people.findIndex((p) => p.id === id && p.relation === "request");
    if (index === -1) return null;
    if (!accept) return s.people.splice(index, 1)[0];
    s.people[index].relation = "friend";
    s.profile.friendsCount += 1;
    return s.people[index];
  });
}

// "Add" (C13's People you may know, or a search result): sends a friend request.
export async function sendFriendRequest(session: Session, id: string): Promise<AttendeeWrite<Person>> {
  return write(session, (s) => {
    const p = s.people.find((x) => x.id === id && (x.relation === "suggested" || x.relation === "none"));
    if (!p) return null;
    p.relation = "sent";
    return p;
  });
}

// "Block" (C59): they leave the friends list and their chat closes. Settings lists them (C68).
export async function blockPerson(session: Session, id: string, now: Date): Promise<AttendeeWrite<BlockedAccount>> {
  return write(session, (s) => {
    const p = s.people.find((x) => x.id === id);
    if (!p || s.blocked.some((b) => b.id === id)) return null;
    if (p.relation === "friend") s.profile.friendsCount -= 1;
    p.relation = "none";
    const blocked: BlockedAccount = { id, name: p.name, kind: "attendee", at: now.toISOString() };
    s.blocked.unshift(blocked);
    return blocked;
  });
}

// "Send report" (C58): it joins My reports (C69) as open.
export async function addReport(session: Session, report: Omit<MyReport, "id" | "status">): Promise<AttendeeWrite<MyReport>> {
  return write(session, (s) => {
    const saved: MyReport = { ...report, id: `rp-${Date.now().toString(36)}`, status: "open" };
    s.reports.unshift(saved);
    return saved;
  });
}

// ---------- Messages (C14, C52–C55) ----------

// One chat by id; null when it isn't there.
async function changeConversation(session: Session, id: string, change: (c: Conversation, s: AttendeeState) => void) {
  return write(session, (s) => {
    const c = s.conversations.find((x) => x.id === id);
    if (!c) return null;
    change(c, s);
    return c;
  });
}

// Opening a chat reads it.
export const markConversationRead = (session: Session, id: string) => changeConversation(session, id, (c) => void (c.unread = 0));

// "Send" or a file (C14, C52, C53). `key` is a chat's id, or "new:<friend id>" for the first message
// to a friend, which starts the chat.
export async function sendChatMessage(session: Session, key: string, message: Omit<ChatMessage, "id" | "from">): Promise<AttendeeWrite<Conversation>> {
  return write(session, (s) => {
    let c = s.conversations.find((x) => x.id === key);
    if (!c && key.startsWith("new:")) {
      const friend = s.people.find((p) => p.id === key.slice(4) && p.relation === "friend");
      if (!friend) return null;
      c = s.conversations.find((x) => x.kind === "friend" && x.withId === friend.id);
      if (!c) {
        c = { id: `cv-${friend.id}`, kind: "friend", name: friend.name, verified: false, withId: friend.id, detail: "", unread: 0, messages: [] };
        s.conversations.push(c);
      }
    }
    if (!c) return null;
    c.messages.push({ ...message, id: `m-${Date.now().toString(36)}`, from: null });
    return c;
  });
}

// "Send invites" (C54): friends get a link to the event.
export const inviteToGroup = (session: Session, id: string, friendIds: string[]) =>
  changeConversation(session, id, (c) => void (c.invited = [...new Set([...(c.invited ?? []), ...friendIds])]));

// "Mute for 8 hours" (C55), or null to unmute.
export const muteGroup = (session: Session, id: string, until: string | null) => changeConversation(session, id, (c) => void (c.mutedUntil = until));

// Reported (C58), so the chat says so and the Report button goes.
export const markConversationReported = (session: Session, id: string) => changeConversation(session, id, (c) => void (c.reported = true));

// ---------- Reviews (C16, C44, C47) ----------

// "Submit review" (C16): posts it, or saves the edit while the window is open. Only for an event
// they marked Going whose review window is open; the page checks the window, this checks Going.
export async function postReview(session: Session, eventId: string, input: ReviewInput, stars: number, now: Date): Promise<AttendeeWrite<MyEvent>> {
  return write(session, (s) => {
    const e = s.events.find((x) => x.id === eventId && x.status === "going");
    if (!e) return null;
    e.review = { ...e.review, stars, at: now.toISOString(), text: input.text, input };
    e.draft = null;
    return e;
  });
}

// "Save for later" (C16): keeps what's filled in without posting it.
export async function saveReviewDraft(session: Session, eventId: string, input: ReviewInput): Promise<AttendeeWrite<MyEvent>> {
  return write(session, (s) => {
    const e = s.events.find((x) => x.id === eventId && x.status === "going");
    if (!e) return null;
    e.draft = input;
    return e;
  });
}

// ---------- Forums (C12, C48, C51) ----------

// How the attendee's own posts are signed (C48's Badges): Going shows if they share it.
function me(s: AttendeeState, eventId: string): ForumAuthor {
  const going = s.privacy.going !== "only-me" && s.events.some((e) => e.id === eventId && e.status === "going");
  return { name: s.profile.name, role: "Attendee", verified: false, going };
}

// ▲ on a thread or reply: upvotes it, or takes the upvote back (▼).
export async function voteForum(session: Session, threadId: string, replyId: string | null, up: boolean): Promise<AttendeeWrite<ForumThread>> {
  return write(session, (s) => {
    const t = s.threads.find((x) => x.id === threadId);
    const target = replyId ? t?.replies.find((r) => r.id === replyId) : t;
    if (!t || !target || target.voted === up) return t ?? null;
    target.voted = up;
    target.upvotes += up ? 1 : -1;
    return t;
  });
}

// "Reply" under a thread (C48).
export async function addForumReply(session: Session, threadId: string, text: string, now: Date): Promise<AttendeeWrite<ForumThread>> {
  return write(session, (s) => {
    const t = s.threads.find((x) => x.id === threadId);
    if (!t) return null;
    t.replies.push({ id: `r-${Date.now().toString(36)}`, author: me(s, t.eventId), at: now.toISOString(), text, upvotes: 0, voted: false });
    t.replyCount += 1;
    return t;
  });
}

// "Post" in New post (C51): a thread on one of the attendee's event boards.
export async function addForumThread(session: Session, eventId: string, title: string, body: string, now: Date): Promise<AttendeeWrite<ForumThread>> {
  return write(session, (s) => {
    if (!s.boards.some((b) => b.eventId === eventId)) return null;
    const t: ForumThread = { id: `th-${Date.now().toString(36)}`, eventId, title, body, author: me(s, eventId), at: now.toISOString(), upvotes: 0, voted: false, replies: [], replyCount: 0, reported: false };
    s.threads.unshift(t);
    return t;
  });
}

export async function markThreadReported(session: Session, threadId: string) {
  return write(session, (s) => {
    const t = s.threads.find((x) => x.id === threadId);
    if (!t) return null;
    t.reported = true;
    return t;
  });
}

// ---------- Home feed (C05, C25, C26) ----------

// "Going" or "Interested" on a feed card (C05), or pressing it again to take it back (null). An
// event the attendee hadn't marked yet joins My events.
export async function setFeedStatus(session: Session, eventId: string, status: "going" | "interested" | null): Promise<AttendeeWrite<MyEvent | null>> {
  return write(session, (s) => {
    const card = s.feed.find((f) => f.id === eventId);
    const index = s.events.findIndex((e) => e.id === eventId);
    if (!card && index === -1) return null;
    // the same counts and group-chat rule as the event page (setEventStatus)
    followStatus(s, eventId, index === -1 ? null : s.events[index].status, status);
    if (status === null) return index === -1 ? null : s.events.splice(index, 1)[0];
    if (index !== -1) {
      s.events[index].status = status;
      return s.events[index];
    }
    const added: MyEvent = {
      id: eventId,
      title: card!.title,
      organiser: card!.organiser,
      venue: card!.venue,
      date: card!.date,
      startTime: card!.startTime,
      priceLkr: card!.priceLkr,
      status,
      change: null,
      friendsGoing: card!.friendsGoing,
      friendName: null,
      knowBeforeYouGo: "",
      review: null,
      draft: null,
      stalls: [],
      visibility: s.privacy.going,
    };
    s.events.push(added);
    return added;
  });
}

// ♡ on a promo (C26): likes it, or takes the like back.
export async function likePromo(session: Session, promoId: string): Promise<AttendeeWrite<Promo>> {
  return write(session, (s) => {
    const p = s.promos.find((x) => x.id === promoId);
    if (!p) return null;
    p.liked = !p.liked;
    p.likes += p.liked ? 1 : -1;
    return p;
  });
}

// "Post" in a promo's comments (C25).
export async function commentOnPromo(session: Session, promoId: string, text: string, now: Date): Promise<AttendeeWrite<Promo>> {
  return write(session, (s) => {
    const p = s.promos.find((x) => x.id === promoId);
    if (!p) return null;
    p.comments.push({ id: `c-${Date.now().toString(36)}`, author: s.profile.name, at: now.toISOString(), text, likes: 0, mine: true });
    p.commentCount += 1;
    return p;
  });
}

// "Leave group chat" (C55): it leaves the list. They stay marked Going.
export async function leaveGroup(session: Session, id: string): Promise<AttendeeWrite<Conversation>> {
  return write(session, (s) => {
    const index = s.conversations.findIndex((c) => c.id === id && c.kind === "group");
    return index === -1 ? null : s.conversations.splice(index, 1)[0];
  });
}

// ---------- Event pages (C06, C07, C36, C38, C39) ----------

// A catalogue event as a My events row, for when the attendee first marks it (C09, C42).
function asMyEvent(s: AttendeeState, e: AttendeeEvent, status: MyEventStatus, visibility: Audience): MyEvent {
  const friends = s.people.filter((p) => p.relation === "friend" && p.going.some((g) => g.eventId === e.id));
  const know = e.know;
  return {
    id: e.id,
    title: e.title,
    organiser: s.organisers.find((o) => o.id === e.organiserId)?.name ?? "",
    venue: e.venue,
    date: e.date,
    startTime: e.startTime,
    priceLkr: status === "going" ? null : e.priceLkr,
    status,
    change: e.change,
    friendsGoing: friends.length,
    friendName: friends.length === 1 ? friends[0].name.split(" ")[0] : null,
    knowBeforeYouGo: know ? [know.dressCode, know.parking, know.rules, know.bring].filter(Boolean).join(" · ") : "",
    review: null,
    visibility,
    draft: null,
    stalls: [],
  };
}

// What every Going or Interested change does besides moving the My events row, wherever it's made
// (event page, feed, My events): the event's going and interested counts follow, and anyone no
// longer Going leaves the event's group chat (only people marked Going stay in it).
function followStatus(s: AttendeeState, eventId: string, before: MyEventStatus | null, after: MyEventStatus | null) {
  if (before === after) return;
  const e = s.catalogue.find((x) => x.id === eventId);
  if (e) {
    if (before === "going") e.going -= 1;
    if (before === "interested") e.interested -= 1;
    if (after === "going") e.going += 1;
    if (after === "interested") e.interested += 1;
  }
  if (after !== "going") {
    const chat = s.conversations.findIndex((c) => c.kind === "group" && c.withId === eventId);
    if (chat !== -1) s.conversations.splice(chat, 1);
  }
}

// "Going" (C38's Done), "Interested", or neither (C06, C07, C39's "Can't make it"). The event
// joins My events, moves between its tabs, or leaves it. Going can also join the event's group
// chat (C38); only people marked Going stay in it.
export async function setEventStatus(
  session: Session,
  eventId: string,
  status: MyEventStatus | null,
  going: { visibility: Audience; joinChat: boolean } = { visibility: "friends", joinChat: false },
): Promise<AttendeeWrite<AttendeeEvent>> {
  return write(session, (s) => {
    const e = s.catalogue.find((x) => x.id === eventId);
    if (!e) return null;
    const index = s.events.findIndex((x) => x.id === eventId);
    followStatus(s, eventId, index === -1 ? null : s.events[index].status, status);

    if (status === null) {
      if (index !== -1) s.events.splice(index, 1);
    } else if (index === -1) {
      s.events.push(asMyEvent(s, e, status, going.visibility));
    } else {
      s.events[index].status = status;
      if (status === "going") s.events[index].visibility = going.visibility;
    }

    const chat = s.conversations.findIndex((c) => c.kind === "group" && c.withId === eventId);
    if (status === "going" && going.joinChat && chat === -1) {
      e.chatMembers += 1;
      s.conversations.push({
        id: `cv-${eventId}`,
        kind: "group",
        name: e.title,
        verified: false,
        withId: eventId,
        detail: "only people marked Going",
        members: e.chatMembers,
        invited: [],
        mutedUntil: null,
        unread: 0,
        messages: [],
      });
    }
    return e;
  });
}

// "Ask a question" (C36): it shows on the event page as the attendee's, waiting for the organiser,
// and on Forums' Event Q&A panel (C12).
export async function askQuestion(session: Session, eventId: string, text: string, now: Date): Promise<AttendeeWrite<AttendeeEvent>> {
  return write(session, (s) => {
    const e = s.catalogue.find((x) => x.id === eventId);
    if (!e) return null;
    const id = `q-${now.getTime().toString(36)}`;
    e.questions.push({ id, text, by: null, at: now.toISOString(), answer: null });
    s.questions.unshift({ id, eventTitle: e.title, text, answered: false });
    return e;
  });
}

// ---------- Organisers (C22, C27, C74) ----------

// "Follow" or "Following ✓" pressed again (C06, C07, C22). Following lists them on C74.
export async function followOrganiser(session: Session, organiserId: string, follow: boolean): Promise<AttendeeWrite<Followed>> {
  return write(session, (s) => {
    const o = s.organisers.find((x) => x.id === organiserId);
    if (!o) return null;
    const index = s.following.findIndex((f) => f.id === organiserId);
    if (!follow) {
      if (index === -1) return null;
      o.followers -= 1;
      return s.following.splice(index, 1)[0];
    }
    if (index !== -1) return s.following[index];
    o.followers += 1;
    const followed: Followed = { id: o.id, name: o.name, kind: "organiser", verified: o.verified, detail: `${o.kind} · ${o.district}`, rating: o.rating };
    s.following.push(followed);
    return followed;
  });
}
