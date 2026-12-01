import type { Metadata } from "next";
import PortalShell from "@/components/portal/PortalShell";
import { requireRole } from "@/lib/auth/session";
import { getAdminCounts } from "@/lib/data/admin";
import { getAccount, getNotificationSummary } from "@/lib/data/portal";
import { formatWhen } from "@/lib/format";

// private pages: keep them out of search results
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// The frame around every admin page: the same shell as the (portal) pages, in the admin's Graphite
// colours with the admin sidebar. The admin panel has its own route group, (admin), so that a
// visitor who isn't logged in goes to the admin log in (/admin/login) instead of the attendee one,
// which the (portal) layout would pick. Pages inside check again with requireRole(): layouts
// don't re-run when you move between the pages below them.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole("admin");
  const [summary, account, adminCounts] = await Promise.all([
    getNotificationSummary(session),
    getAccount(session),
    getAdminCounts(session),
  ]);

  const now = new Date();
  const notifications = {
    unread: summary.unread,
    latest: summary.latest.map((n) => ({
      id: n.id,
      title: n.shortTitle,
      detail: n.shortDetail,
      when: formatWhen(n.at, now, true),
    })),
  };

  return (
    <PortalShell role={session.role} notifications={notifications} account={account} adminCounts={adminCounts ?? undefined}>
      {children}
    </PortalShell>
  );
}
