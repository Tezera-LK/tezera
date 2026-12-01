import "server-only";
import { cache } from "react";
import type { Session } from "@/lib/auth/session";
import { readAttendeeState, writeAttendeeState } from "@/lib/data/attendee-store";
import type {
  AttendeeNotification,
  AttendeeProfile,
  AttendeeSettings,
  AttendeeState,
  BlockedAccount,
  ChatMessage,
  Conversation,
  Followed,
  MyEvent,
  MyReport,
  Person,
  Privacy,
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
    event.status = "going";
    return event;
  });
}

// "Remove" on an Interested event (C42): it leaves My events. Going events aren't removed here.
export async function removeInterest(session: Session, eventId: string): Promise<AttendeeWrite<MyEvent>> {
  return write(session, (s) => {
    const index = s.events.findIndex((e) => e.id === eventId && e.status === "interested");
    if (index === -1) return null;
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

// "Leave group chat" (C55): it leaves the list. They stay marked Going.
export async function leaveGroup(session: Session, id: string): Promise<AttendeeWrite<Conversation>> {
  return write(session, (s) => {
    const index = s.conversations.findIndex((c) => c.id === id && c.kind === "group");
    return index === -1 ? null : s.conversations.splice(index, 1)[0];
  });
}
