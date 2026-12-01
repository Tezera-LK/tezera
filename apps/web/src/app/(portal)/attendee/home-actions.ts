"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { commentOnPromo, getAttendeeState, likePromo, saveProfile, setFeedStatus } from "@/lib/data/attendee";
import { routes } from "@/lib/routes";
import { isEventStatusOrNull } from "@/lib/attendee";

// Writes for the attendee's home feed (Figma C05, C25, C26), which lives at the shared /dashboard.

const r = routes.attendeeArea;

// back to the feed as it was (its view, promo and filters); anything else goes to the feed
const back = (from: string) => (/^\/dashboard(\?|$)/.test(from) && !from.includes("//") ? from : routes.dashboard);

// "Going" or "Interested" on a card (C05), or the same button again to take it back (null).
export async function markFromFeed(eventId: string, status: "going" | "interested" | null, from: string) {
  const session = await requireRole("attendee");
  if (isEventStatusOrNull(status)) await setFeedStatus(session, eventId, status);
  revalidatePath(routes.dashboard);
  revalidatePath(r.myEvents);
  redirect(back(from));
}

// × on one of "Your interests" (C05).
export async function removeHomeInterest(tag: string, from: string) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (state) await saveProfile(session, { interests: state.profile.interests.filter((i) => i !== tag) });
  revalidatePath(routes.dashboard);
  revalidatePath(r.profile);
  redirect(back(from));
}

// ♡ on a promo (C26, C77).
export async function likeFromFeed(promoId: string, from: string) {
  const session = await requireRole("attendee");
  await likePromo(session, promoId);
  revalidatePath(routes.dashboard);
  redirect(back(from));
}

// "Post" in a promo's comments (C25).
export async function commentFromFeed(promoId: string, from: string, form: FormData) {
  const session = await requireRole("attendee");
  const text = String(form.get("text") ?? "").trim().slice(0, 500);
  if (text) await commentOnPromo(session, promoId, text, new Date());
  revalidatePath(routes.dashboard);
  redirect(back(from));
}
