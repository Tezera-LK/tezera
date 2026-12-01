import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readVerifiedToken } from "@/lib/auth/amplify-server";
import { DEV_ROLE_COOKIE, DEV_ROLE_DEFAULT, DEV_USER_ID } from "@/lib/auth/dev-role";
import { previewMode } from "@/lib/preview";
import { isPortalRole, type PortalRole } from "@/lib/portal-roles";
import { routes } from "@/lib/routes";

export type Session = {
  userId: string;
  // null = signed in, but not in any role group yet (each account should be in exactly one)
  role: PortalRole | null;
};

// Who is signed in, or null for a visitor. React cache(): many calls during one request = one lookup.
//
// - preview mode (`next dev`, or a build with PORTAL_PREVIEW=1: lib/preview.ts): you are signed in as the
//   role picked in the "View as" box, bottom-right (organiser by default). No Cognito involved.
// - every other build: the Cognito login cookies are read and verified (lib/auth/amplify-server.ts). The
//   role is the account's Cognito group. No valid login = null, so portal pages send you to the login page.
export const getSession = cache(async (): Promise<Session | null> => {
  // read cookies in every mode so portal pages always render per request
  const cookieStore = await cookies();

  if (previewMode) {
    const picked = cookieStore.get(DEV_ROLE_COOKIE)?.value ?? DEV_ROLE_DEFAULT;
    return { userId: DEV_USER_ID, role: isPortalRole(picked) ? picked : null };
  }

  const token = await readVerifiedToken();
  if (!token) return null;
  // admin wins when an account is in more than one role group: the admin log in only checks for
  // the admin group, so taking the first group could make an admin an organiser and lock them out
  const role = token.groups.includes("admin") ? "admin" : (token.groups.find(isPortalRole) ?? null);
  return { userId: token.sub, role };
});

// Signed in, any role: the portal shell, /dashboard and pages every role shares.
// logIn = where a visitor goes to log in; the admin panel passes its own page (/admin/login).
export async function requireSession(logIn: string = routes.logIn): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(logIn);
  return session;
}

// Signed in with one of these roles: the role-only tools folders.
// Call it in the folder's layout.tsx AND in every page inside it. Layouts don't re-run when you move
// between the pages below them, so a layout check alone is not a security boundary.
export async function requireRole(...allowed: PortalRole[]): Promise<Session & { role: PortalRole }> {
  // admin-only pages send visitors to the admin log in, not the attendee one
  const adminOnly = allowed.length === 1 && allowed[0] === "admin";
  const session = await requireSession(adminOnly ? routes.adminLogIn : routes.logIn);
  const { role } = session;
  if (!role || !allowed.includes(role)) redirect(routes.dashboard);
  return { ...session, role };
}
