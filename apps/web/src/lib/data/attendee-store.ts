import "server-only";
import { SAMPLE_VERSION, sampleAttendeeState } from "@/lib/data/attendee-samples";
import type { AttendeeState } from "@/lib/data/attendee-types";

// STAND-IN for the attendee's records (EN-03) while there's no backend, kept in the dev server's
// memory like provider-store.ts. One copy, since "View as" has one attendee. Only
// lib/data/attendee.ts uses it, and only in preview mode.
// Resets when the dev server restarts. Phase B deletes this file.

const globalStore = globalThis as typeof globalThis & {
  __tezeraDevAttendee?: AttendeeState;
  __tezeraDevAttendeeVersion?: number;
};

function state(): AttendeeState {
  // samples changed since the store was filled (an edit during next dev): start again from them
  if (globalStore.__tezeraDevAttendeeVersion !== SAMPLE_VERSION) {
    globalStore.__tezeraDevAttendee = undefined;
    globalStore.__tezeraDevAttendeeVersion = SAMPLE_VERSION;
  }
  globalStore.__tezeraDevAttendee ??= sampleAttendeeState(new Date());
  return globalStore.__tezeraDevAttendee;
}

// A copy of everything, so a caller can't change the store by accident.
export function readAttendeeState(): AttendeeState {
  return structuredClone(state());
}

// Changes the store in place and returns what `change` returns, as a copy.
export function writeAttendeeState<T>(change: (draft: AttendeeState) => T): T {
  return structuredClone(change(state()));
}
