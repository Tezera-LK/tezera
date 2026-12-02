"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, type Session } from "@/lib/auth/session";
import { askEventQuestion, getStallsForVendor, saveStallsAsVendor } from "@/lib/data/portal";
import type { EventStalls } from "@/lib/data/portal-types";
import { routes } from "@/lib/routes";
import { canApply, openSlot } from "@/lib/vendor-stalls";

// The vendor's and freelancer's actions (V74, V75, V76, V83, V89, F89). Each reads the form,
// checks it, saves through lib/data/portal.ts into the same records the organiser pages read,
// clears every page that shows them, and goes back. When something's wrong it reopens the
// dialog or tab with ?error=…, so the page can say what.

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

// The Stalls page's address with a tab or dialog.
function stallsPage(query?: Record<string, string>): string {
  return query ? `${routes.vendorArea.stalls}?${new URLSearchParams(query)}` : routes.vendorArea.stalls;
}

// Loads one event's stalls for the signed-in vendor, or goes back to the Stalls page.
async function load(eventId: string) {
  const session = await requireRole("vendor");
  const found = await getStallsForVendor(session, eventId);
  if (!found) redirect(stallsPage());
  return { session, ...found };
}

// Saves, clears the vendor's and the organiser's pages that show these stalls, and goes to `next`.
async function save(session: Session, eventId: string, stalls: EventStalls, next: string) {
  const result = await saveStallsAsVendor(session, eventId, stalls);
  if (!result.ok) redirect(stallsPage({ error: "save" }));
  revalidatePath(routes.vendorArea.stalls);
  revalidatePath(routes.vendorArea.event(eventId));
  revalidatePath(routes.eventStalls(eventId));
  revalidatePath(routes.manageEvent(eventId));
  revalidatePath(routes.dashboard);
  redirect(next);
}

// "Send application" (V74): the stall type, what they'll sell and "I have read the event rules".
// It shows up on the organiser's Stalls tab (O13) as Applied.
export async function applyForStall(eventId: string, form: FormData) {
  const { session, vendor, event, stalls } = await load(eventId);
  const type = field(form, "type");
  const sell = field(form, "sell");
  const again = (error: string) => redirect(stallsPage({ dialog: "apply", event: eventId, error }));

  if (!canApply(event, stalls, vendor.id)) again("closed");
  const slot = openSlot(stalls, type);
  if (!slot) again("type");
  if (sell.length < 3 || sell.length > 500) again("sell");
  if (slot?.rules && form.get("rules") !== "on") again("rules");

  stalls.applications.push({
    id: `app-${Date.now().toString(36)}`,
    vendor,
    type: slot!.type,
    receivedAt: new Date().toISOString(),
    status: "applied",
    message: sell,
  });
  // `applied` counts every application ever made for the type (O13)
  slot!.applied += 1;
  await save(session, eventId, stalls, stallsPage({ tab: "applications" }));
}

// "Withdraw" (V75): a pending application leaves the organiser's tab.
export async function withdrawApplication(eventId: string, applicationId: string) {
  const { session, vendor, stalls } = await load(eventId);
  stalls.applications = stalls.applications.filter((a) => !(a.id === applicationId && a.vendor.id === vendor.id && a.status === "applied"));
  await save(session, eventId, stalls, stallsPage({ tab: "applications" }));
}

// "Accept invitation" (V76): accepting counts as approval, so the vendor gets a stall at once
// (the organiser gives it a number on O13) and the fee is due by the slot's date.
export async function acceptInvitation(eventId: string, applicationId: string) {
  const { session, vendor, stalls } = await load(eventId);
  const invitation = stalls.applications.find((a) => a.id === applicationId && a.vendor.id === vendor.id && a.status === "invited");
  if (!invitation) redirect(stallsPage({ tab: "invitations" }));
  const slot = stalls.slots.find((s) => s.type === invitation.type);
  if (slot && slot.approved >= slot.slots) redirect(stallsPage({ tab: "invitations", invitation: applicationId, error: "full" }));

  stalls.applications = stalls.applications.filter((a) => a.id !== applicationId);
  stalls.approved.push({
    id: `stall-${Date.now().toString(36)}`,
    vendor,
    type: invitation.type,
    number: null,
    fee: "due",
    feeDue: slot?.feeDue ?? "",
    listing: null,
    hidden: false,
  });
  if (slot) slot.approved += 1;
  await save(session, eventId, stalls, stallsPage({ tab: "applications" }));
}

// "Decline" (V14's banner, V76): the invitation leaves the organiser's tab.
export async function declineInvitation(eventId: string, applicationId: string) {
  const { session, vendor, stalls } = await load(eventId);
  stalls.applications = stalls.applications.filter((a) => !(a.id === applicationId && a.vendor.id === vendor.id && a.status === "invited"));
  await save(session, eventId, stalls, stallsPage());
}

// "Send to an admin" (V83): a fee paid on an application that was then rejected. The report is
// kept with the event's stall records for an admin (EN-09 routes it to one).
export async function reportPaidNoStall(form: FormData) {
  const [eventId, rejectedId] = field(form, "record").split("|");
  const text = field(form, "text");
  const { session, vendor, stalls } = await load(eventId ?? "");
  const record = stalls.rejected?.find((r) => r.id === rejectedId && r.vendor.id === vendor.id && r.feePaid);
  if (!record) redirect(stallsPage({ dialog: "report", error: "record" }));
  if (text.length < 10 || text.length > 1000) redirect(stallsPage({ dialog: "report", error: "text" }));

  stalls.disputes = [
    ...(stalls.disputes ?? []),
    { id: `dsp-${Date.now().toString(36)}`, vendorId: vendor.id, text, receipt: record.feePaid?.receipt ?? null, at: new Date().toISOString() },
  ];
  await save(session, eventId, stalls, stallsPage({ reported: "1" }));
}

// "Post question" (V89, F89): the question waits on the organiser's Q&A tab (O15) and shows on
// the event page as "You asked · Waiting" until it's answered.
export async function askQuestion(eventId: string, form: FormData) {
  const session = await requireRole("vendor", "freelancer");
  const text = field(form, "question");
  const page = `${routes.vendorArea.event(eventId)}?tab=qa`;
  if (text.length < 3 || text.length > 300) redirect(`${page}&error=question`);

  const result = await askEventQuestion(session, eventId, text);
  if (!result.ok) redirect(`${page}&error=save`);
  revalidatePath(routes.vendorArea.event(eventId));
  revalidatePath(routes.eventQa(eventId));
  revalidatePath(routes.manageEvent(eventId));
  redirect(page);
}
