import type { Metadata } from "next";
import Link from "next/link";
import Chip, { type ChipTone } from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { MyReport } from "@/lib/data/attendee-types";
import { daysFrom, formatShortDate } from "@/lib/format";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "My reports" };

const TEXT = {
  back: "‹ Back",
  title: "My reports",
  lede: "What you reported and what happened",
  sentTitle: "Report sent",
  sentText: "Thanks. An admin usually looks within 2 days.",
  reported: "Reported",
  why: "Why",
  sent: "Sent",
  status: "Status",
  today: "Today",
  statuses: { open: "Open", removed: "Removed", blocked: "Account blocked" } satisfies Record<MyReport["status"], string>,
  none: "You haven't reported anything.",
  helpTitle: "Need more help?",
  helpText: "If you feel unsafe, contact local emergency services first.",
  help: "Help and support",
  emptyTitle: "Your reports aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

const TONE: Record<MyReport["status"], ChipTone> = { open: "warn", removed: "good", blocked: "neutral" };

type Props = { searchParams: Promise<{ sent?: string }> };

// My reports (Figma C69): what the attendee reported, why, when and what an admin did. ?sent=1
// shows the "Report sent" banner, for when a report (C58, a later slice) has just gone.
export default async function MyReportsPage({ searchParams }: Props) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const { sent } = await searchParams;
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const now = new Date();
  const list = [...state.reports].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return (
    <Columns
      aside={
        <Panel title={TEXT.helpTitle}>
          <p className={styles.foot}>{TEXT.helpText}</p>
          <Link href={routes.attendeeArea.help} className={ui.wideButton}>
            {TEXT.help}
          </Link>
        </Panel>
      }
    >
      <Link href={routes.attendeeArea.settings} className={ui.textLink}>
        {TEXT.back}
      </Link>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.lede}</p>
      </header>
      {sent && (
        <div className={styles.banner} role="status">
          <span className={styles.dot} aria-hidden="true" />
          <span className={styles.bannerText}>
            <span className={ui.rowTitle}>{TEXT.sentTitle}</span>
            <span className={hiring.sub}>{TEXT.sentText}</span>
          </span>
        </div>
      )}
      {list.length === 0 ? (
        <p className={ui.muted}>{TEXT.none}</p>
      ) : (
        <div className={tables.tableCard}>
          <table className={tables.table}>
            <thead>
              <tr>
                <th scope="col">{TEXT.reported}</th>
                <th scope="col">{TEXT.why}</th>
                <th scope="col">{TEXT.sent}</th>
                <th scope="col">{TEXT.status}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id}>
                  <th scope="row">
                    <span className={tables.strong}>{x.what}</span>
                    {x.quote && <span className={tables.small}>{x.quote}</span>}
                  </th>
                  <td>{x.why}</td>
                  <td>{daysFrom(now, x.at) === 0 ? TEXT.today : formatShortDate(x.at)}</td>
                  <td>
                    <Chip tone={TONE[x.status]}>{TEXT.statuses[x.status]}</Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Columns>
  );
}
