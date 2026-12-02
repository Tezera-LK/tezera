"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, type Session } from "@/lib/auth/session";
import { getStallsForVendor, saveStallsAsVendor } from "@/lib/data/portal";
import type { ApprovedStall, EventStalls, StallListing } from "@/lib/data/portal-types";
import { routes } from "@/lib/routes";
import { BLURB_MAX, ITEM_KINDS, parseKeywords, parseLkr } from "@/lib/vendor-stalls";

// The vendor's stall listing actions (V15, V77, V82). They change the listing on the vendor's
// approved stall, the SAME record the organiser checks on their Stalls tab (O13) and in "Check a
// stall listing" (O75), so each side sees the other's changes. Each reads the form, checks it,
// saves through lib/data/portal.ts, clears every page that shows the listing and goes back. When
// something's wrong it reopens the page or dialog with ?error=…, so the page can say what.
// What the organiser hid stays hidden until they show it again: editing an item keeps `hidden`.

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

// The listing page of one event, with a dialog or message when given.
const page = (eventId: string, query?: Record<string, string>) => routes.vendorArea.listingFor(eventId, query);

// Loads the event's stalls and the signed-in vendor's stall there, or goes back to the listing page.
async function load(eventId: string) {
  const session = await requireRole("vendor");
  const found = await getStallsForVendor(session, eventId);
  const stall = found?.stalls.approved.find((s) => s.vendor.id === found.vendor.id);
  if (!found || !stall) redirect(routes.vendorArea.listing);
  return { session, stalls: found.stalls, stall };
}

// The stall's listing, started empty the first time the vendor saves something.
function listingOf(stall: ApprovedStall): StallListing {
  stall.listing ??= { blurb: "", items: [] };
  return stall.listing;
}

// Saves, clears the vendor's and the organiser's pages that show the listing, and goes to `next`.
async function save(session: Session, eventId: string, stalls: EventStalls, next: string) {
  const result = await saveStallsAsVendor(session, eventId, stalls);
  if (!result.ok) redirect(page(eventId, { error: "save" }));
  revalidatePath(routes.vendorArea.listing);
  revalidatePath(routes.vendorArea.stalls);
  revalidatePath(routes.vendorArea.event(eventId));
  // the organiser's Stalls tab and its listing dialog (O13, O75), and the public event page
  revalidatePath(routes.eventStalls(eventId));
  revalidatePath(routes.event(eventId));
  redirect(next);
}

// "Save listing" (V15): the short description and the "Use prices from my profile" switch.
export async function saveListing(eventId: string, form: FormData) {
  const { session, stalls, stall } = await load(eventId);
  const blurb = field(form, "blurb").replace(/\s+/g, " ");
  if (blurb.length > BLURB_MAX) redirect(page(eventId, { error: "blurb" }));

  const listing = listingOf(stall);
  listing.blurb = blurb;
  // Kept as the vendor's choice for now. Their profile has hire packages (O18) but no item price
  // list yet; once the vendor profile (V16) keeps one, items take its prices while this is on.
  listing.useProfilePrices = form.get("profilePrices") === "on";
  await save(session, eventId, stalls, page(eventId, { saved: "1" }));
}

// "Save item" (V77): a new item, or changes to one (?dialog=edit&item=…). Name, type and a whole
// LKR price are needed; search words and "Sold out" are optional.
export async function saveListingItem(eventId: string, itemId: string | null, form: FormData) {
  const { session, stalls, stall } = await load(eventId);
  const name = field(form, "name").replace(/\s+/g, " ");
  const kind = field(form, "kind");
  const price = parseLkr(field(form, "price"));
  const again = (error: string) =>
    redirect(page(eventId, itemId ? { dialog: "edit", item: itemId, error } : { dialog: "add", error }));

  if (name.length < 1 || name.length > 60) again("name");
  if (!(ITEM_KINDS as readonly string[]).includes(kind)) again("kind");
  if (!Number.isSafeInteger(price) || price <= 0 || price > 10_000_000) again("price");

  const listing = listingOf(stall);
  const changes = { name, kind, priceLkr: price, keywords: parseKeywords(field(form, "keywords")), soldOut: form.get("soldOut") === "on" };
  if (itemId) {
    const item = listing.items.find((i) => i.id === itemId);
    if (!item) redirect(page(eventId));
    Object.assign(item, changes);
  } else {
    listing.items.push({ id: `it-${Date.now().toString(36)}`, hidden: false, ...changes });
  }
  await save(session, eventId, stalls, page(eventId));
}

// "Delete item" (V77) and "Remove" on a hidden item (V82).
export async function removeListingItem(eventId: string, itemId: string) {
  const { session, stalls, stall } = await load(eventId);
  if (stall.listing) stall.listing.items = stall.listing.items.filter((i) => i.id !== itemId);
  await save(session, eventId, stalls, page(eventId));
}

// "Save and ask to show it again" (V82): marks the hidden listing as waiting for the organiser,
// who sees the request in "Check a stall listing" (O75). Only the organiser can show it again.
export async function askToShowListing(eventId: string) {
  const { session, stalls, stall } = await load(eventId);
  if (stall.hidden) listingOf(stall).showAsked = new Date().toISOString();
  await save(session, eventId, stalls, page(eventId, { asked: "1" }));
}
