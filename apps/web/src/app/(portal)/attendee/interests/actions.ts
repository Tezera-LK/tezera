"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState, saveProfile } from "@/lib/data/attendee";
import { DISTRICTS } from "@/lib/districts";
import { routes } from "@/lib/routes";

// Interests (Figma C29) and the interest chips on the home feed (C05): add or remove a tag, and
// the districts the feed shows.

const r = routes.attendeeArea;

// back to the attendee page or Home the chip was on
const back = (from: string) => (/^\/(attendee\/|dashboard)/.test(from) && !from.includes("//") ? from : r.interests);

// a tag as typed: trimmed, single spaces, at most 30 characters
const tidy = (tag: string) => tag.trim().replace(/\s+/g, " ").slice(0, 30);

function refresh() {
  revalidatePath(r.interests);
  revalidatePath(r.profile);
  revalidatePath(routes.dashboard);
}

// "+ Nightlife" (C29's suggestions) or a searched tag.
export async function addInterest(tag: string, from: string) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const clean = tidy(tag);
  if (state && clean && !state.profile.interests.some((i) => i.toLowerCase() === clean.toLowerCase())) {
    await saveProfile(session, { interests: [...state.profile.interests, clean] });
  }
  refresh();
  redirect(back(from));
}

// The search box's own tag (C29): what was typed becomes an interest.
export async function addTypedInterest(form: FormData) {
  await addInterest(String(form.get("tag") ?? ""), r.interests);
}

// "Music ×" (C05, C29).
export async function dropInterest(tag: string, from: string) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (state) await saveProfile(session, { interests: state.profile.interests.filter((i) => i !== tag) });
  refresh();
  redirect(back(from));
}

// "Save" under Your district (C29): the home district, and the others to show as well.
export async function saveDistricts(form: FormData) {
  const session = await requireRole("attendee");
  const known = (d: unknown): d is string => typeof d === "string" && DISTRICTS.includes(d);
  const home = form.get("district");
  if (!known(home)) redirect(`${r.interests}?error=district`);
  const also = form.getAll("also").filter(known).filter((d) => d !== home);
  await saveProfile(session, { district: home, alsoDistricts: also });
  refresh();
  redirect(`${r.interests}?saved=1`);
}
