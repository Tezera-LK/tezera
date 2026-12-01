import "server-only";
import { sampleAdminData } from "@/lib/data/admin-samples";
import type { AdminData } from "@/lib/data/admin-types";

// STAND-IN for the admin panel's records while there's no backend (EN-03, SP-31), kept in the
// dev server's memory like event-store.ts. Only lib/data/admin.ts uses it, and only in preview mode.
// Bump SAMPLE_VERSION when admin-samples.ts changes, so a running dev server picks up the new data.

const SAMPLE_VERSION = 1;

const globalStore = globalThis as typeof globalThis & {
  __tezeraDevAdmin?: { version: number; data: AdminData };
};

function current(): AdminData {
  if (globalStore.__tezeraDevAdmin?.version !== SAMPLE_VERSION) {
    globalStore.__tezeraDevAdmin = { version: SAMPLE_VERSION, data: sampleAdminData(new Date()) };
  }
  return globalStore.__tezeraDevAdmin.data;
}

export function storedAdminData(): AdminData {
  return structuredClone(current());
}

// change applies to a copy; the result replaces what's stored
export function updateStoredAdminData(change: (data: AdminData) => void): AdminData {
  const next = structuredClone(current());
  change(next);
  globalStore.__tezeraDevAdmin = { version: SAMPLE_VERSION, data: next };
  return structuredClone(next);
}
