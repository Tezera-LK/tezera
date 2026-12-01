import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import { daysFrom, formatShortDate } from "@/lib/format";
import { routes } from "@/lib/routes";
import { unblockFromSettings } from "../actions";

export const metadata: Metadata = { title: "Blocked accounts" };

const TEXT = {
  back: "‹ Back",
  title: "Blocked accounts",
  lede: "They can’t message you, see your profile or find you in search",
  unblock: "Unblock",
  unblockWho: (name: string) => `Unblock ${name}`,
  kind: { attendee: "Attendee", organiser: "Organiser" },
  blockedWhen: (kind: string, when: string) => `${kind} · blocked ${when}`,
  today: "today",
  none: "You haven't blocked anyone.",
  stillTitle: "Events still show",
  stillText: "Blocking an organiser hides their posts, but their events stay searchable.",
  emptyTitle: "Blocked accounts aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

// Blocked accounts (Figma C68): people and organisers the attendee blocked, newest first, with Unblock.
export default async function AttendeeBlockedPage() {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const now = new Date();
  const list = [...state.blocked].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return (
    <Columns
      aside={
        <Panel title={TEXT.stillTitle}>
          <p className={styles.foot}>{TEXT.stillText}</p>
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
      {list.length === 0 ? (
        <p className={ui.muted}>{TEXT.none}</p>
      ) : (
        <ul className={ui.rows}>
          {list.map((b) => (
            <li key={b.id} className={styles.bigRow}>
              <Thumb size={40} shape="round" />
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{b.name}</span>
                <span className={hiring.sub}>{TEXT.blockedWhen(TEXT.kind[b.kind], daysFrom(now, b.at) === 0 ? TEXT.today : formatShortDate(b.at))}</span>
              </span>
              <form action={unblockFromSettings.bind(null, b.id)}>
                <button type="submit" className={ui.rowButton} aria-label={TEXT.unblockWho(b.name)}>
                  {TEXT.unblock}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </Columns>
  );
}
