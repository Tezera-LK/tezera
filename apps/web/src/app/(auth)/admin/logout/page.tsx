// ─────────────────────────────────────────────────────────────
// ADMIN LOG OUT PAGE: /admin/logout
// File: src/app/(auth)/admin/logout/page.tsx
//
// "Log out" in the admin's profile menu comes here. Logging out runs in
// the browser (it clears the Cognito cookies), so the page just shows
// AdminLogout, which does it and goes back to /admin/login.
// ─────────────────────────────────────────────────────────────

import AdminLogout from "@/components/auth/AdminLogout";

export const metadata = { title: "Logging out", robots: { index: false, follow: false } };

export default function AdminLogoutPage() {
  return <AdminLogout />;
}
