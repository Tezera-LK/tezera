"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { markGoing, removeInterest } from "@/lib/data/attendee";
import { routes } from "@/lib/routes";

// My events actions: mark an Interested event Going, or remove it (C42).

const interested = `${routes.attendeeArea.myEvents}?tab=interested`;

// "Going" (C42): the event moves to Upcoming, where the group chat and live updates are.
export async function goToEvent(eventId: string) {
  const session = await requireRole("attendee");
  const saved = await markGoing(session, eventId);
  revalidatePath(routes.attendeeArea.myEvents);
  redirect(saved.ok ? interested : `${interested}&error=gone`);
}

// "Remove" (C42): the event leaves My events. It's only a bookmark, so nobody else is told.
export async function removeEvent(eventId: string) {
  const session = await requireRole("attendee");
  const saved = await removeInterest(session, eventId);
  revalidatePath(routes.attendeeArea.myEvents);
  redirect(saved.ok ? interested : `${interested}&error=gone`);
}
