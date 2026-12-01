// ─────────────────────────────────────────────────────────────
// SETUP PAGE: /<role>/setup, the step after verifying
// File: src/app/(auth)/[role]/setup/page.tsx
//
// Each role sets up something different, so this page picks the form:
//   attendee            -> interests, district, organisers to follow
//   organiser           -> organiser profile
//   vendor / freelancer -> business or personal profile and services
// Only for someone logged in with this role (<RequireUser>).
// ─────────────────────────────────────────────────────────────

import RequireUser from "@/components/auth/RequireUser";
import AttendeeSetupForm from "@/components/auth/setup/AttendeeSetupForm";
import OrganiserSetupForm from "@/components/auth/setup/OrganiserSetupForm";
import ProviderSetupForm from "@/components/auth/setup/ProviderSetupForm";
import type { Role } from "@/lib/roles";

export const metadata = { title: "Set up your account" };

type Props = { params: Promise<{ role: string }> };

export default async function SetupPage({ params }: Props) {
  const role = (await params).role as Role;

  // data-wide asks the layout for the wider form column (see
  // AuthLayout.module.css). Organiser and attendee setup keep the 460px
  // column of their frames (O04, C04); vendor and freelancer setup have
  // more side-by-side fields. The conditions below pick one form per role.
  const wide = role === "vendor" || role === "freelancer";
  return (
    <div data-wide={wide || undefined}>
      <RequireUser role={role}>
        {role === "attendee" && <AttendeeSetupForm />}
        {role === "organiser" && <OrganiserSetupForm />}
        {(role === "vendor" || role === "freelancer") && <ProviderSetupForm role={role} />}
      </RequireUser>
    </div>
  );
}
