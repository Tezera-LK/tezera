"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { LEAVING_REASONS } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState, saveAttendeeSettings, unblockAccount } from "@/lib/data/attendee";
import { routes } from "@/lib/routes";
import { contactPatch } from "@/lib/validation";

// Settings actions for attendees (C11, C65, C66, C68, C71, C72), like the vendors'
// (vendor/settings/actions.ts). Email, phone and password belong to sign-in (EN-04, Cognito):
// until it's connected these check the form and record the change; no password is kept anywhere.

const r = routes.attendeeArea;

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

const dialog = (name: string, extra = "") => `${r.settings}?dialog=${name}${extra}`;

// The notification switches (C11). Event changes and announcements are always on.
export async function saveAttendeeNotifications(form: FormData) {
  const session = await requireRole("attendee");
  const on = (key: string) => form.get(key) === "on";
  await saveAttendeeSettings(session, { notify: { reminders: on("reminders"), newEvents: on("newEvents"), friends: on("friends"), nearby: on("nearby") } });
  revalidatePath(r.settings);
  redirect(`${r.settings}?saved=notifications`);
}

// Language and theme (C11). Only English and the light theme exist so far.
export async function saveAttendeePreferences(form: FormData) {
  const session = await requireRole("attendee");
  const language = field(form, "language");
  const theme = field(form, "theme");
  await saveAttendeeSettings(session, {
    ...(language === "en" || language === "si" || language === "ta" ? { language } : {}),
    ...(theme === "light" || theme === "dark" || theme === "system" ? { theme } : {}),
  });
  revalidatePath(r.settings);
  redirect(r.settings);
}

// "Send code" (C71): a code goes to the new email or phone (EN-04).
export async function startAttendeeContactChange(form: FormData) {
  const session = await requireRole("attendee");
  const next = field(form, "contact");
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next);
  const isPhone = /^\+?[\d\s-]{9,15}$/.test(next);
  if (!isEmail && !isPhone) redirect(dialog("contact", "&error=contact"));
  if (!field(form, "password")) redirect(dialog("contact", "&error=password"));
  await saveAttendeeSettings(session, { pendingContact: next });
  revalidatePath(r.settings);
  redirect(dialog("contact", "&step=code"));
}

// "Verify and save" (C71's code step). In preview any six digits do, as no code is really sent.
export async function confirmAttendeeContactChange(form: FormData) {
  const session = await requireRole("attendee");
  const settings = (await getAttendeeState(session))?.settings;
  if (!settings?.pendingContact) redirect(dialog("contact"));
  if (!/^\d{6}$/.test(field(form, "code"))) redirect(dialog("contact", "&step=code&error=code"));
  await saveAttendeeSettings(session, { ...contactPatch(settings.pendingContact), pendingContact: null });
  revalidatePath(r.settings);
  redirect(`${r.settings}?saved=contact`);
}

// "Save password" (C72): 8 or more characters with a number, as at sign-up (EN-04). Only the
// date of the change is recorded. "Log out on other devices" needs real sessions (EN-04).
export async function changeAttendeePassword(form: FormData) {
  const session = await requireRole("attendee");
  const current = field(form, "current");
  const next = String(form.get("next") ?? "");
  const again = String(form.get("again") ?? "");
  if (!current) redirect(dialog("password", "&error=current"));
  if (next.length < 8 || !/\d/.test(next)) redirect(dialog("password", "&error=rules"));
  if (next !== again) redirect(dialog("password", "&error=match"));
  if (next === current) redirect(dialog("password", "&error=same"));
  await saveAttendeeSettings(session, { passwordChangedAt: new Date().toISOString() });
  revalidatePath(r.settings);
  redirect(`${r.settings}?saved=password`);
}

// "Request my data" (C65). The file itself needs the backend (EN-03); this records the request.
export async function requestMyData(form: FormData) {
  const session = await requireRole("attendee");
  const to = field(form, "to");
  const format = field(form, "format") === "pdf" ? "pdf" : "json";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) redirect(dialog("data", "&error=to"));
  await saveAttendeeSettings(session, { dataRequest: { at: new Date().toISOString(), format, to } });
  revalidatePath(r.settings);
  redirect(`${r.settings}?saved=data`);
}

// "Delete account" (C66): needs DELETE typed exactly. The account goes after 30 days unless they
// log back in. Removing it for real needs the backend (EN-03, EN-04); this records the request.
export async function deleteMyAccount(form: FormData) {
  const session = await requireRole("attendee");
  const reason = field(form, "reason");
  if (reason && !LEAVING_REASONS.some((x) => x === reason)) redirect(dialog("delete", "&error=reason"));
  if (field(form, "confirm") !== "DELETE") redirect(dialog("delete", "&error=confirm"));
  const settings = (await getAttendeeState(session))?.settings;
  await saveAttendeeSettings(session, {
    deletionRequestedAt: new Date().toISOString(),
    // "Email me a copy of my data first"
    ...(form.get("copy") === "on" && settings ? { dataRequest: { at: new Date().toISOString(), format: "json", to: settings.email } } : {}),
  });
  revalidatePath(r.settings);
  redirect(`${r.settings}?saved=delete`);
}

// Logging back in cancels a deletion; in preview there's no log-in, so Settings offers this instead.
export async function keepMyAccount() {
  const session = await requireRole("attendee");
  await saveAttendeeSettings(session, { deletionRequestedAt: null });
  revalidatePath(r.settings);
  redirect(r.settings);
}

// "Unblock" (C68): they can message, see and find you again.
export async function unblockFromSettings(id: string) {
  const session = await requireRole("attendee");
  await unblockAccount(session, id);
  revalidatePath(r.blocked);
  revalidatePath(r.settings);
  redirect(r.blocked);
}
