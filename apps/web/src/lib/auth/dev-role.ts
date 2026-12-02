// Development-only "view as" switch for the portal, used until real sign-in (EN-04) exists.
// Shared by the server (lib/auth/session.ts) and the switcher in the sidebar, so it must not import server-only code.
import type { PortalRole } from "@/lib/portal-roles";

export const DEV_ROLE_COOKIE = "tezera-dev-role";

// Who you are in preview mode, whatever role you pick: the owner of the stand-in organiser events
// (lib/data/portal-samples.ts) and the user the Going button saves for.
export const DEV_USER_ID = "dev-user";

// Which sample records are "you" when you view as a vendor or a freelancer. DEV_USER_ID stays the
// same for every role, so the vendor and freelancer pages (V07, V14, V74–V89, F07–F89) find
// "your" stalls and bookings by these ids instead, in the same records the organiser pages use:
// - vendor: Spice Route Catering, the stall vendor with B-14 at Colombo Music Fest (sampleStallVendors);
// - freelancer: Tharindu Jayawardena, the photographer whose booking at Colombo Music Fest is
//   confirmed (sampleHireProviders "prv-1", booking request "req-3").
// EN-04 replaces both with the signed-in account's own vendor or provider record.
export const DEV_VENDOR_ID = "ven-spice-route";
export const DEV_PROVIDER_ID = "prv-1";

// "none" = signed in but not in any group yet (what a failed sign-up trigger would look like)
export type DevRole = PortalRole | "none";

export const DEV_ROLE_DEFAULT: DevRole = "organiser";
