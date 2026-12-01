"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { answerFriendRequest, blockPerson, sendFriendRequest } from "@/lib/data/attendee";
import { routes } from "@/lib/routes";

// Writes for Friends (Figma C13) and a person's profile (C56, C59).

const r = routes.attendeeArea;

// back to the attendee page the button was on; anything else goes to Friends
const back = (from: string) => (from.startsWith("/attendee/") && !from.includes("//") ? from : r.friends);

// "Accept" or "Decline" on a friend request (C13).
export async function answerRequest(id: string, accept: boolean, from: string) {
  const session = await requireRole("attendee");
  await answerFriendRequest(session, id, accept);
  revalidatePath(r.friends);
  // a new friend also changes the count on the profile (C10)
  revalidatePath(r.profile);
  redirect(back(from));
}

// "Add" (C13's People you may know, a search result or a profile).
export async function addFriend(id: string, from: string) {
  const session = await requireRole("attendee");
  await sendFriendRequest(session, id);
  revalidatePath(r.friends);
  redirect(back(from));
}

// "Block" in the confirm dialog (C59): back to Friends, which says it's done.
export async function blockFriend(id: string) {
  const session = await requireRole("attendee");
  const result = await blockPerson(session, id, new Date());
  revalidatePath(r.friends);
  revalidatePath(r.blocked);
  revalidatePath(r.messages);
  redirect(result.ok ? `${r.friends}?blocked=${encodeURIComponent(id)}` : r.friend(id));
}
