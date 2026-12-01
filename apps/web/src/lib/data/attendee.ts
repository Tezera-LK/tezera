import "server-only";
import { cache } from "react";
import type { Session } from "@/lib/auth/session";
import { readAttendeeState, writeAttendeeState } from "@/lib/data/attendee-store";
import type { AttendeeState, MyEvent } from "@/lib/data/attendee-types";
import { previewMode } from "@/lib/preview";

// The only way the attendee pages read and write data, like lib/data/provider.ts for vendors and
// freelancers. Pages call these functions and never talk to the backend directly.
//
// STAND-IN until EN-03 (data) and EN-04 (sign-in) are wired in: sample records from
// attendee-samples.ts in preview mode (`next dev` and dev.tezera.lk, lib/preview.ts), kept in
// attendee-store.ts; nothing in other builds, so the live site never shows made-up events.
// Every function takes the session, because the real versions will read as that user.

const useSamples = previewMode;

// Everything the signed-in attendee's pages read, as one copy. null outside preview mode or for
// other roles. React cache(): the layout and the page share one read per request.
export const getAttendeeState = cache(async (session: Session): Promise<AttendeeState | null> => {
  if (!useSamples || session.role !== "attendee") return null;
  return readAttendeeState();
});

// What a write returns: the saved record, or why it couldn't be saved.
export type AttendeeWrite<T> = { ok: true; value: T } | { ok: false; error: string };

const NO_BACKEND =
  "Saving needs the backend (EN-03), which isn't connected yet. In next dev, changes are kept until the dev server restarts.";
const GONE = "That event isn't on your list any more.";

// Runs one change on the signed-in attendee's records. `change` returns the saved record, or null
// when what it should change isn't there.
async function write<T>(session: Session, change: (draft: AttendeeState) => T | null): Promise<AttendeeWrite<T>> {
  if (!useSamples || session.role !== "attendee") return { ok: false, error: NO_BACKEND };
  const value = writeAttendeeState(change);
  return value === null ? { ok: false, error: GONE } : { ok: true, value };
}

// ---------- My events (C09, C42, C43) ----------

// "Going" on an Interested event (C42): it moves to Upcoming.
export async function markGoing(session: Session, eventId: string): Promise<AttendeeWrite<MyEvent>> {
  return write(session, (s) => {
    const event = s.events.find((e) => e.id === eventId && e.status === "interested");
    if (!event) return null;
    event.status = "going";
    return event;
  });
}

// "Remove" on an Interested event (C42): it leaves My events. Going events aren't removed here.
export async function removeInterest(session: Session, eventId: string): Promise<AttendeeWrite<MyEvent>> {
  return write(session, (s) => {
    const index = s.events.findIndex((e) => e.id === eventId && e.status === "interested");
    if (index === -1) return null;
    return s.events.splice(index, 1)[0];
  });
}
