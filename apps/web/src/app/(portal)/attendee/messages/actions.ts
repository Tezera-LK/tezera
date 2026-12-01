"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { MUTE_HOURS } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { blockPerson, getAttendeeState, inviteToGroup, leaveGroup, muteGroup, sendChatMessage } from "@/lib/data/attendee";
import { routes } from "@/lib/routes";

// Writes for the attendee's Messages (Figma C14, C52–C55). Delivery to the other side is EP-09;
// messages are only recorded here. Files stay in the browser until storage exists (EN-03): only
// their names come here.

const r = routes.attendeeArea;

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

// the Messages page with one chat open, plus anything else for the address
const open = (id: string, extra = "") => `${r.messages}?c=${encodeURIComponent(id)}${extra}`;

// "Send" (C14, C52, C53) and sending a file with "+". `key` is a chat's id, or "new:<friend id>"
// for the first message to a friend.
export async function sendAttendeeMessage(key: string, form: FormData) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const blocked = new Set(state?.blocked.map((b) => b.id));
  const existing = state?.conversations.find((c) => c.id === key);
  // nothing goes to someone you blocked
  if (existing?.kind === "friend" && blocked.has(existing.withId)) redirect(open(key));
  if (key.startsWith("new:") && blocked.has(key.slice(4))) redirect(r.messages);

  const text = field(form, "text").slice(0, 2000);
  const fileName = field(form, "fileName").slice(0, 200);
  if (!text && !fileName) redirect(existing ? open(key, form.has("fileName") ? "&dialog=attach&error=file" : "") : r.messages);
  const extension = fileName.split(".").pop()?.toUpperCase() ?? "";
  const result = await sendChatMessage(session, key, {
    text,
    at: new Date().toISOString(),
    ...(fileName ? { file: { name: fileName, label: extension ? `File · ${extension}` : "File" } } : {}),
  });
  revalidatePath(r.messages);
  redirect(result.ok ? open(result.value.id) : r.messages);
}

// "Send invites" (C54): only the attendee's friends can be invited.
export async function inviteFriends(id: string, form: FormData) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const friends = new Set(state?.people.filter((p) => p.relation === "friend").map((p) => p.id));
  const picked = form.getAll("friend").filter((v): v is string => typeof v === "string" && friends.has(v));
  if (picked.length === 0) redirect(open(id, "&dialog=invite&error=pick"));
  await inviteToGroup(session, id, picked);
  revalidatePath(r.messages);
  redirect(open(id, `&invited=${picked.length}`));
}

// "Mute for 8 hours" (C55), and "Unmute".
export async function muteChat(id: string, mute: boolean) {
  const session = await requireRole("attendee");
  await muteGroup(session, id, mute ? new Date(Date.now() + MUTE_HOURS * 3_600_000).toISOString() : null);
  revalidatePath(r.messages);
  redirect(open(id));
}

// "Leave group chat" (C55): the chat goes; they stay marked Going.
export async function leaveChat(id: string) {
  const session = await requireRole("attendee");
  const result = await leaveGroup(session, id);
  revalidatePath(r.messages);
  redirect(result.ok ? `${r.messages}?left=1` : r.messages);
}

// "Block" from a friend's chat (C52, C59). The chat stays, saying they're blocked.
export async function blockFromChat(personId: string, id: string) {
  const session = await requireRole("attendee");
  await blockPerson(session, personId, new Date());
  revalidatePath(r.messages);
  revalidatePath(r.friends);
  revalidatePath(r.blocked);
  redirect(open(id));
}
