"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAudience, isEventStatusOrNull } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { askQuestion, followOrganiser, setEventStatus } from "@/lib/data/attendee";
import type { MyEventStatus } from "@/lib/data/attendee-types";
import { routes } from "@/lib/routes";

// Writes from the event page (Figma C07, C36, C38, C39), Explore (C06) and organiser pages (C22):
// Going and Interested, following the organiser, and asking a question.

const r = routes.attendeeArea;

// back to the page the button was on: an attendee page, Home or Explore; anything else goes Home
const back = (from: string) => (/^\/(attendee\/|dashboard|search)/.test(from) && !from.includes("//") ? from : routes.dashboard);

// the same page with ?error= added
const withError = (from: string, error: string) => `${from}${from.includes("?") ? "&" : "?"}error=${error}`;

// every page that shows whether the attendee is going
function refresh(eventId: string) {
  revalidatePath(r.event(eventId));
  revalidatePath(r.myEvents);
  revalidatePath(routes.dashboard);
  revalidatePath(routes.search);
}

// "Interested", or the same button again to take it back (C05, C06, C07); "Can't make it" (C39)
// passes null.
export async function markEvent(eventId: string, status: MyEventStatus | null, from: string) {
  const session = await requireRole("attendee");
  if (!isEventStatusOrNull(status)) redirect(back(from));
  const saved = await setEventStatus(session, eventId, status);
  refresh(eventId);
  redirect(saved.ok ? back(from) : withError(back(from), "gone"));
}

// "Done" in Mark Going (C38): who sees it, and whether to join the group chat.
export async function markGoing(eventId: string, from: string, form: FormData) {
  const session = await requireRole("attendee");
  const audience = form.get("audience");
  const saved = await setEventStatus(session, eventId, "going", {
    visibility: isAudience(audience) ? audience : "friends",
    joinChat: form.get("chat") === "yes",
  });
  refresh(eventId);
  revalidatePath(r.messages);
  redirect(saved.ok ? back(from) : withError(back(from), "gone"));
}

// "Follow" or "Following ✓" (C06, C07, C22).
export async function setFollowing(organiserId: string, follow: boolean, from: string) {
  const session = await requireRole("attendee");
  await followOrganiser(session, organiserId, follow);
  revalidatePath(r.organiser(organiserId));
  revalidatePath(r.following);
  redirect(back(from));
}

// "Post question" (C36): back on the Q&A tab, where it shows as the attendee's.
export async function postQuestion(eventId: string, form: FormData) {
  const session = await requireRole("attendee");
  const text = String(form.get("question") ?? "").trim();
  const qa = `${r.event(eventId)}?tab=qa`;
  if (!text || text.length > 300) redirect(`${qa}&dialog=ask&error=question`);
  await askQuestion(session, eventId, text, new Date());
  revalidatePath(r.event(eventId));
  revalidatePath(r.community);
  redirect(qa);
}
