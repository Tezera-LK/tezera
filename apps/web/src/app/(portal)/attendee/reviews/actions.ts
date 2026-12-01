"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { EVENT_PARTS, STALL_PARTS, reviewStars, reviewWindow } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState, postReview, saveReviewDraft } from "@/lib/data/attendee";
import type { EventScores, MyEvent, ReviewInput, StallScores } from "@/lib/data/attendee-types";
import { routes } from "@/lib/routes";

// Writes for Write a review (Figma C16).

const r = routes.attendeeArea;

// A whole number from min to 5, or null when it's missing or out of range.
function score(form: FormData, name: string, min: number): number | null {
  const n = Number(form.get(name));
  return Number.isInteger(n) && n >= min && n <= 5 ? n : null;
}

// What C16's form holds, checked: null when a required score is missing.
function readInput(form: FormData, e: MyEvent): ReviewInput | null {
  const scores: Partial<EventScores> = {};
  for (const part of EVENT_PARTS) {
    const n = score(form, part.key, part.optional ? 0 : 1);
    if (n === null) return null;
    scores[part.key] = n;
  }
  const stalls: Record<string, StallScores> = {};
  for (const stall of e.stalls) {
    const s: Partial<StallScores> = {};
    for (const part of STALL_PARTS) {
      const n = score(form, `stall-${stall.id}-${part.key}`, 1);
      if (n === null) return null;
      s[part.key] = n;
    }
    stalls[stall.id] = s as StallScores;
  }
  const text = String(form.get("text") ?? "").trim().slice(0, 1000);
  return { scores: scores as EventScores, text, stalls };
}

// The event, if it can be reviewed now: marked Going and its window open.
async function reviewable(eventId: string) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const e = state?.events.find((x) => x.id === eventId && x.status === "going");
  if (!e || !reviewWindow(e, new Date()).open) redirect(r.reviews);
  return { session, e };
}

// "Submit review" (C16): posts it and shows the thank-you (C44).
export async function submitReview(eventId: string, form: FormData) {
  const { session, e } = await reviewable(eventId);
  const input = readInput(form, e);
  if (!input) redirect(`${r.writeReview(eventId)}?error=scores`);
  await postReview(session, eventId, input, reviewStars(input.scores), new Date());
  revalidatePath(r.reviews);
  revalidatePath(r.myEvents);
  revalidatePath(r.profile);
  redirect(r.reviewPosted(eventId));
}

// "Save for later" (C16): keeps the draft and goes back to past events (C43).
export async function saveReviewForLater(eventId: string, form: FormData) {
  const { session, e } = await reviewable(eventId);
  const input = readInput(form, e);
  if (!input) redirect(`${r.writeReview(eventId)}?error=scores`);
  await saveReviewDraft(session, eventId, input);
  revalidatePath(r.reviews);
  redirect(`${r.myEvents}?tab=past`);
}
