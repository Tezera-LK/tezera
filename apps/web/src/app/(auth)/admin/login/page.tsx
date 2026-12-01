// ─────────────────────────────────────────────────────────────
// ADMIN LOG IN PAGE: /admin/login
// File: src/app/(auth)/admin/login/page.tsx
//
// Email and password only. There's no sign-up: admins are added by
// hand in the AWS console (Cognito group "admin").
// ─────────────────────────────────────────────────────────────

import AdminLoginForm from "@/components/auth/AdminLoginForm";

export const metadata = { title: "Admin log in", robots: { index: false, follow: false } };

export default function AdminLoginPage() {
  return <AdminLoginForm />;
}
