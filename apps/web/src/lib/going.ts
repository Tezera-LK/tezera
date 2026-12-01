// "Going" on an event (SP-53): whether the signed-in user said they're going, and changing it.
// Browser-only: the event page is cached and the same for everyone, so the button asks after it loads.
//
// With EVENTS_API=1 this calls Damian's SP-51 endpoints through apiFetch (the user's own token).
// ASSUMED CONTRACT until SP-51 is merged; check the paths and the body against it:
//   GET    /events/:id/going  → 200 { going: boolean }
//   PUT    /events/:id/going  → 204 (or 200)   mark going
//   DELETE /events/:id/going  → 204 (or 200)   unmark
//
// STAND-IN until then: kept in this browser's localStorage, per user, so the button can be built
// and tried, and it survives a reload. Nothing leaves the browser.
import { apiFetch } from "@/lib/api";
import { previewMode } from "@/lib/preview";

// Preview mode has no real login: everyone there is the dev user, with no access token, so the API
// would answer 401. Preview mode always uses the stand-in, even with EVENTS_API=1.
const useApi = process.env.EVENTS_API === "1" && !previewMode;

const path = (eventId: string) => `/events/${encodeURIComponent(eventId)}/going`;

export async function readGoing(eventId: string, userId: string): Promise<boolean> {
  if (useApi) {
    const response = await apiFetch(path(eventId));
    if (!response.ok) throw new Error(`GET going failed: ${response.status}`);
    const body = (await response.json()) as { going?: unknown };
    return body.going === true;
  }
  return standIn(userId).has(eventId);
}

export async function saveGoing(eventId: string, userId: string, going: boolean): Promise<void> {
  if (useApi) {
    const response = await apiFetch(path(eventId), { method: going ? "PUT" : "DELETE" });
    if (!response.ok) throw new Error(`${going ? "PUT" : "DELETE"} going failed: ${response.status}`);
    return;
  }
  const ids = standIn(userId);
  if (going) ids.add(eventId);
  else ids.delete(eventId);
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify([...ids]));
  } catch {
    throw new Error("This browser isn't letting us save it.");
  }
}

// ---------- the localStorage stand-in ----------

const storageKey = (userId: string) => `tezera-going:${userId}`;

function standIn(userId: string): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.map(String) : []);
  } catch {
    return new Set();
  }
}
