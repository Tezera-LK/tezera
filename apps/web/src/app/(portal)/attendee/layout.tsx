import { requireRole } from "@/lib/auth/session";

// Gate for everything under /attendee: only attendees get in, everyone else goes to /dashboard.
// Pages inside check again with requireRole(), because layouts don't re-run between pages.
export default async function AttendeeLayout({ children }: { children: React.ReactNode }) {
  await requireRole("attendee");
  return <>{children}</>;
}
