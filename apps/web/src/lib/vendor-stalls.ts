import type { ApprovedStall, EventStalls, ListingItem, ManagedEvent, StallSlot, StallZone } from "@/lib/data/portal-types";
import { colomboDay } from "@/lib/format";

// Helpers the vendor's Stalls page (V14, V74–V76, V83), the vendor event page (V07) and their
// actions share. The organiser's side is lib/stalls.ts.

// Stalls of a type still free: slots offered minus stalls given out.
export const slotsLeft = (slot: StallSlot) => Math.max(0, slot.slots - slot.approved);

// A slot vendors can still apply for today: applications close at the end of `closesOn`
// (Sri Lanka time) and there's a stall left.
export function isOpen(slot: StallSlot, now = new Date()): boolean {
  return slot.closesOn >= colomboDay(now) && slotsLeft(slot) > 0;
}

// The open slot of a type, or null (an unknown type, closed or full).
export function openSlot(stalls: Pick<EventStalls, "slots">, type: string, now = new Date()): StallSlot | null {
  const slot = stalls.slots.find((s) => s.type === type);
  return slot && isOpen(slot, now) ? slot : null;
}

// Whether the event takes applications at all today: it's on (published or postponed, not over)
// and one of its slots is open.
export function applicationsOpen(event: ManagedEvent, slots: StallSlot[], now = new Date()): boolean {
  const on = event.status === "published" || event.status === "postponed";
  const ended = Date.parse(event.endsAt ?? event.startsAt ?? "") < now.getTime();
  return on && !ended && slots.some((s) => isOpen(s, now));
}

// Whether a vendor may send an application for this event (V74): applications are open and they
// have no stall, application or invitation there already. One record per vendor per event, as
// the organiser's invite checks (O73).
export function canApply(event: ManagedEvent, stalls: EventStalls, vendorId: string, now = new Date()): boolean {
  const busy =
    stalls.applications.some((a) => a.vendor.id === vendorId) || stalls.approved.some((s) => s.vendor.id === vendorId);
  return !busy && applicationsOpen(event, stalls.slots, now);
}

// ---------- The vendor's stall listing (V15, V77, V82) ----------

// What an item can be (V77's Type pills), in Figma's order.
export const ITEM_KINDS = ["Main", "Short eat", "Drink", "Dessert", "Other"] as const;

// The short description's limit: "120 characters max" (V15).
export const BLURB_MAX = 120;

// The zone letter in a stall number: "B-14" → "B"; "" when the number has none.
export const zoneLetter = (number: string | null) => /^([A-Za-z]+)-/.exec(number ?? "")?.[1]?.toUpperCase() ?? "";

const byNumber = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });

// The area of the venue map a stall stands in: the zone that lists its number, else its type's.
export function zoneOf(stalls: Pick<EventStalls, "zones">, stall: Pick<ApprovedStall, "number" | "type">): StallZone {
  const zones = Object.values(stalls.zones);
  return zones.find((z) => stall.number !== null && z.numbers.includes(stall.number)) ?? stalls.zones[stall.type];
}

// The stall's row on V15's mini map: up to `count` numbers of its zone around its own, in order.
export function neighbours(zone: StallZone, number: string, count = 5): string[] {
  const row = [...new Set([...zone.numbers, number])].sort(byNumber);
  const at = row.indexOf(number);
  const start = Math.max(0, Math.min(at - Math.floor(count / 2), row.length - count));
  return row.slice(start, start + count);
}

// The venue map's other areas for V15's mini map ("Zone A · Stage", "Zone C · Drinks"): one per
// zone letter, not the stall's own, at most `count`.
export function otherZones(stalls: Pick<EventStalls, "zones">, letter: string, count = 2): { letter: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const zone of Object.values(stalls.zones)) {
    const own = zoneLetter(zone.numbers[0] ?? null);
    if (own && own !== letter && !seen.has(own)) seen.set(own, zone.name);
  }
  return [...seen].sort(([a], [b]) => a.localeCompare(b)).slice(0, count).map(([l, name]) => ({ letter: l, name }));
}

// A slot's rules as a list (V82's Event rules): "No alcohol · gas cookers only" → two rules,
// each starting with a capital.
export const ruleList = (rules: string) =>
  rules
    .split("·")
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => r.charAt(0).toUpperCase() + r.slice(1));

// The words guests' item search would find the stall by (V15's "Found by item search"): each
// listed item's first search word, or its name when it has none. Hidden and sold-out items
// aren't searchable. No real search exists yet (US-C01), so this is a preview of how it matches.
export function searchWords(items: ListingItem[]): string[] {
  const words = items.filter((i) => !i.hidden && !i.soldOut).map((i) => (i.keywords?.[0] ?? i.name).toLowerCase());
  return [...new Set(words)];
}

// "1,400", "LKR 1400" → 1400; NaN unless it's a whole number of rupees.
export function parseLkr(value: string): number {
  const plain = value.replace(/^\s*(lkr|rs\.?)\s*/i, "").replace(/[,\s]/g, "");
  return /^\d+$/.test(plain) ? Number(plain) : NaN;
}

// "kottu, Cheese,kottu" → ["kottu", "cheese"]: lower case, no repeats, at most 10 words of 30 letters.
export const parseKeywords = (value: string) =>
  [...new Set(value.split(",").map((w) => w.trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 10);
