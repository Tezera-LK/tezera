"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { markAttendeeNotificationsRead, saveAttendeeSettings } from "@/lib/data/attendee";
import { routes } from "@/lib/routes";

// Writes for the attendee's notifications page (Figma C15), which lives at the shared /notifications.

// back to the notifications page, keeping its tab; anything else goes to the page itself
const back = (from: string) => (/^\/notifications(\?type=[a-z]+)?$/.test(from) ? from : routes.notifications);

// "Mark all read" (C15).
export async function markAllAttendeeNotificationsRead(from: string) {
  const session = await requireRole("attendee");
  await markAttendeeNotificationsRead(session);
  // the bell's red dot is in the portal layout, on every page
  revalidatePath("/", "layout");
  redirect(back(from));
}

// "How you get them" (C15): push and in the app, and SMS for urgent ones.
export async function saveHowYouGetThem(from: string, form: FormData) {
  const session = await requireRole("attendee");
  await saveAttendeeSettings(session, { channels: { push: form.get("push") === "on", sms: form.get("sms") === "on" } });
  revalidatePath(routes.notifications);
  redirect(back(from));
}
