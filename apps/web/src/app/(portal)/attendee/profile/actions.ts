"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAudience, PRIVACY_KEYS } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState, saveProfile, savePrivacy, unfollow } from "@/lib/data/attendee";
import type { Privacy } from "@/lib/data/attendee-types";
import { DISTRICTS } from "@/lib/districts";
import { routes } from "@/lib/routes";

// Profile actions: edit the profile (C63), remove an interest (C10), change who sees what (C10's
// panel, also used by Settings) and stop following someone (C74).

const r = routes.attendeeArea;

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

// Where to go back to. Bound values travel in the page's form, so only attendee pages are allowed,
// never another site.
const back = (from: string) => (from.startsWith("/attendee/") && !from.includes("//") ? from : r.profile);

// "Save changes" (C63). The name is required; the handle is 3–20 letters, numbers, dots or
// underscores; the bio fits in 160 characters. Errors come back with what was typed.
export async function saveMyProfile(form: FormData) {
  const session = await requireRole("attendee");
  const name = field(form, "name");
  const handle = field(form, "handle").replace(/^@/, "").toLowerCase();
  const bio = field(form, "bio");
  const district = field(form, "district");
  const interests = form.getAll("interests").filter((x): x is string => typeof x === "string");

  const typed = new URLSearchParams({ name, handle, bio, district });
  const fail = (error: string) => redirect(`${r.editProfile}?error=${error}&${typed.toString()}`);
  if (!name || name.length > 60) fail("name");
  if (!/^[a-z0-9._]{3,20}$/.test(handle)) fail("handle");
  if (bio.length > 160) fail("bio");
  if (!DISTRICTS.some((d) => d === district)) fail("district");

  await saveProfile(session, { name, handle, bio, district, interests });
  revalidatePath(r.profile);
  redirect(`${r.profile}?saved=1`);
}

// The × on one interest (C10). Back to the page it was pressed on.
export async function removeInterest(tag: string, from: string) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (state) await saveProfile(session, { interests: state.profile.interests.filter((i) => i !== tag) });
  revalidatePath(r.profile);
  redirect(back(from));
}

// The "Who can see" dropdowns (C10's panel, C11's Privacy). Each one saves as it changes.
export async function saveWhoCanSee(from: string, form: FormData) {
  const session = await requireRole("attendee");
  const patch: Partial<Privacy> = {};
  for (const key of PRIVACY_KEYS) {
    const value = form.get(key);
    if (isAudience(value)) patch[key] = value;
  }
  await savePrivacy(session, patch);
  revalidatePath(r.profile);
  revalidatePath(r.settings);
  redirect(back(from));
}

// "Following" pressed (C74): stop following them.
export async function stopFollowing(id: string) {
  const session = await requireRole("attendee");
  await unfollow(session, id);
  revalidatePath(r.following);
  redirect(r.following);
}
