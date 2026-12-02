import "server-only";
import { cache } from "react";
import type { Session } from "@/lib/auth/session";
import { getStallsForVendor, saveStallsAsVendor } from "@/lib/data/portal";
import type { AccountSettings, Community, CommunityThread, Verification } from "@/lib/data/portal-types";
import { withSharedRecords } from "@/lib/data/provider-shared";
import { newProviderId, readProviderState, writeProviderState } from "@/lib/data/provider-store";
import type {
  OrganiserCard,
  OrganiserReviewTask,
  ProviderConversation,
  ProviderKind,
  ProviderMoney,
  ProviderNotification,
  ProviderProfile,
  ProviderReview,
  ProviderState,
  StallCall,
  StoredProviderState,
} from "@/lib/data/provider-types";
import { newestFirst } from "@/lib/format";
import { previewMode } from "@/lib/preview";

// The only way the vendor and freelancer pages read and write data, like lib/data/portal.ts for the
// organiser's. Pages call these functions and never talk to the backend directly.
//
// STAND-IN until EN-03 (data) and EN-04 (sign-in) are wired in, in preview mode only (`next dev`
// and dev.tezera.lk, lib/preview.ts); nothing in other builds, so the live site never shows
// made-up bookings. Requests, job posts, bookings, stalls, the listing, the calendar and booking
// payments come from the shared stores the organiser pages use (provider-shared.ts); the profile,
// messages, reviews, feed and settings come from provider-samples.ts, kept in provider-store.ts.
// Every function takes the session, because the real versions will read as that user.

const useSamples = previewMode;

// "vendor" or "freelancer" for a provider's session, otherwise null
export function providerKind(session: Session): ProviderKind | null {
  return session.role === "vendor" || session.role === "freelancer" ? session.role : null;
}

// Everything the signed-in provider's pages read, as one copy. null outside preview mode or for
// other roles. React cache(): the layout and the page share one read per request.
export const getProviderState = cache(async (session: Session): Promise<ProviderState | null> => {
  const kind = providerKind(session);
  if (!useSamples || !kind) return null;
  return withSharedRecords(session, kind, readProviderState(kind));
});

// What a write returns: the saved record, or why it couldn't be saved.
export type ProviderWrite<T> = { ok: true; value: T } | { ok: false; error: string };

const NO_BACKEND =
  "Saving needs the backend (EN-03), which isn't connected yet. In next dev, changes are kept until the dev server restarts.";
const GONE = "That record doesn't exist any more.";

// Runs one change on the signed-in provider's own records. `change` returns the saved record, or
// null when what it should change isn't there.
async function write<T>(session: Session, change: (draft: StoredProviderState) => T | null): Promise<ProviderWrite<T>> {
  const kind = providerKind(session);
  if (!useSamples || !kind) return { ok: false, error: NO_BACKEND };
  const value = writeProviderState(kind, change);
  return value === null ? { ok: false, error: GONE } : { ok: true, value };
}

// Merges `patch` into the record with this id, in place.
function patchIn<T extends { id: string }>(list: T[], id: string, patch: Partial<T>): T | null {
  const found = list.find((item) => item.id === id);
  if (!found) return null;
  Object.assign(found, patch);
  return found;
}

// ---------- Organisers (V08's panel, V54) ----------

export async function getOrganiser(session: Session, id: string): Promise<OrganiserCard | null> {
  return (await getProviderState(session))?.organisers.find((o) => o.id === id) ?? null;
}

// ---------- Stall fees (V78–V80; vendors only) ----------

// A stall call has its event's id (provider-shared.ts).
export async function getStall(session: Session, id: string): Promise<StallCall | null> {
  return (await getProviderState(session))?.stalls.find((c) => c.id === id) ?? null;
}

// Paying a stall fee (V78, V79) marks the vendor's stall paid in the shared stall record, so the
// organiser's Stalls tab (O13) shows it paid, and keeps the receipt under Payments (V21).
export async function payStallFee(session: Session, eventId: string, method: string): Promise<ProviderWrite<ProviderMoney>> {
  const found = await getStallsForVendor(session, eventId);
  const stall = found?.stalls.approved.find((s) => s.vendor.id === found.vendor.id);
  if (!found || !stall || stall.fee !== "due") return { ok: false, error: GONE };
  const amountLkr = found.stalls.slots.find((s) => s.type === stall.type)?.feeLkr ?? 0;
  stall.fee = "paid";
  found.stalls.collected = { paid: found.stalls.collected.paid + 1, amountLkr: found.stalls.collected.amountLkr + amountLkr };
  const saved = await saveStallsAsVendor(session, eventId, found.stalls);
  if (!saved.ok) return saved;
  const organiser = (await getProviderState(session))?.stalls.find((c) => c.id === eventId)?.organiserId;
  return write(session, (s) => {
    const receipt: ProviderMoney = {
      id: `TZ-R-${55_190 + s.money.length}`,
      kind: "stall-fee",
      party: s.organisers.find((o) => o.id === organiser)?.name ?? "",
      // provider-shared.ts finds the receipt for a stall by this label's event title
      label: `Stall fee paid · ${found.event.title}`,
      amountLkr,
      at: new Date().toISOString(),
      method,
      bookingId: null,
    };
    s.money.unshift(receipt);
    return receipt;
  });
}

// ---------- Payments (V21, V70, V71) ----------

export async function getMoney(session: Session, id: string): Promise<ProviderMoney | null> {
  return (await getProviderState(session))?.money.find((m) => m.id === id) ?? null;
}

export async function savePayout(session: Session, payout: ProviderState["payout"]) {
  return write(session, (s) => {
    s.payout = payout;
    return true;
  });
}

// ---------- Profile and verification (V16, V35–V39, V18, V43–V45) ----------

export async function saveProfile(session: Session, patch: Partial<ProviderProfile>) {
  return write(session, (s) => Object.assign(s.profile, patch));
}

export async function saveVerification(session: Session, next: Verification) {
  return write(session, (s) => {
    s.verification = next;
    return next;
  });
}

// Accepting bookings needs the verified badge (V46).
export function isVerified(state: ProviderState): boolean {
  return state.verification.status === "approved";
}

// ---------- Reviews and rank (V19, V20, V40, V41, V98–V100) ----------

export async function updateReview(session: Session, id: string, patch: Partial<ProviderReview>) {
  return write(session, (s) => patchIn(s.reviews, id, patch));
}

export async function updateReviewTask(session: Session, id: string, patch: Partial<OrganiserReviewTask>) {
  return write(session, (s) => patchIn(s.reviewTasks, id, patch));
}

// ---------- Messages, community and notifications (V22–V24, V90–V97) ----------

// Conversations, the latest message first.
export function byLatestMessage(a: ProviderConversation, b: ProviderConversation) {
  return newestFirst(a.messages.at(-1)?.at, b.messages.at(-1)?.at);
}

// The open conversation: by its id, or "new:<organiserId>" for the one with that organiser (a new,
// empty one when there's none yet), from a Message button on a request, booking or profile.
export function findConversation(state: ProviderState, key: string): ProviderConversation | null {
  if (!key.startsWith("new:")) return state.conversations.find((c) => c.id === key) ?? null;
  const organiserId = key.slice(4);
  const existing = [...state.conversations].sort(byLatestMessage).find((c) => c.organiserId === organiserId);
  if (existing) return existing;
  const organiser = state.organisers.find((o) => o.id === organiserId);
  if (!organiser) return null;
  return { id: newProviderId("conv"), name: organiser.name, detail: "Organiser", organiserId, unread: 0, blocked: false, reported: null, messages: [] };
}

export async function saveConversation(session: Session, conversation: ProviderConversation) {
  return write(session, (s) => {
    const index = s.conversations.findIndex((c) => c.id === conversation.id);
    if (index === -1) s.conversations.push(conversation);
    else s.conversations[index] = conversation;
    return conversation;
  });
}

export async function setBlocked(session: Session, blocked: ProviderState["blocked"]) {
  return write(session, (s) => {
    s.blocked = blocked;
    return blocked;
  });
}

export async function saveCommunity(session: Session, community: Community) {
  return write(session, (s) => patchIn(s.communities, community.id, community));
}

export async function saveThread(session: Session, thread: CommunityThread) {
  return write(session, (s) => {
    const index = s.threads.findIndex((t) => t.id === thread.id);
    if (index === -1) s.threads.unshift(thread);
    else s.threads[index] = thread;
    return thread;
  });
}

// The provider's notifications, newest first (V23); the bell shows the top three (V93).
export async function getProviderNotifications(session: Session): Promise<ProviderNotification[]> {
  const state = await getProviderState(session);
  // a copy: the cached state must not be reordered in place
  return [...(state?.notifications ?? [])].sort((a, b) => newestFirst(a.at, b.at));
}

export async function markNotificationsRead(session: Session) {
  return write(session, (s) => {
    for (const n of s.notifications) n.unread = false;
    return true;
  });
}

// ---------- Home feed (V06, V85, V86) ----------

export async function updatePost(session: Session, id: string, patch: Partial<ProviderState["posts"][number]>) {
  return write(session, (s) => patchIn(s.posts, id, patch));
}

export async function setFollowing(session: Session, organiserId: string, follow: boolean) {
  return write(session, (s) => {
    s.following = follow ? [...new Set([...s.following, organiserId])] : s.following.filter((id) => id !== organiserId);
    if (follow) s.suggestions = s.suggestions.filter((o) => o.id !== organiserId);
    return s.following;
  });
}

// ---------- Settings (V25, V101–V104) ----------

export async function saveSettings(session: Session, patch: Partial<AccountSettings>) {
  return write(session, (s) => Object.assign(s.settings, patch));
}
