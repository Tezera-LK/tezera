import type { Metadata } from "next";
import Link from "next/link";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import PageHeader from "@/components/portal/PageHeader";
import styles from "@/components/portal/admin/Admin.module.css";
import { NoBackend } from "@/components/portal/admin/AdminBits";
import { ROLE_NAME, formatAgo, greeting, longDate } from "@/components/portal/admin/adminText";
import { requireRole } from "@/lib/auth/session";
import { getAccount } from "@/lib/data/portal";
import { ADMIN_LATER_COUNTS, ADMIN_TEAM } from "@/lib/data/admin-samples";
import { filterChats, filterReports, filterVerifications, getAdminData, isOverdue } from "@/lib/data/admin";
import { formatWhen } from "@/lib/format";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Admin overview" };

// The admin home (wireframe A01): what's waiting in each queue and what to start on. Platform
// numbers have their own page (A03).
export default async function AdminOverviewPage() {
  // this page's own check: the layout's check doesn't re-run when you move between pages inside it
  const session = await requireRole("admin");
  const [data, account] = await Promise.all([getAdminData(session), getAccount(session)]);
  const now = new Date();

  if (!data) {
    return (
      <>
        <PageHeader title="Admin overview" description="Verification requests, reports and the support inbox." />
        <NoBackend />
      </>
    );
  }

  const waiting = filterVerifications(data.verifications, "waiting");
  const overdue = waiting.filter((v) => isOverdue(v, now));
  const openReports = filterReports(data.reports, "open");
  const eventReports = openReports.filter((r) => r.kind === "event");
  const openChats = filterChats(data.chats, "open");
  const unanswered = openChats.filter((c) => !c.assignee);
  const total = waiting.length + openReports.length + openChats.length + ADMIN_LATER_COUNTS.appeals + ADMIN_LATER_COUNTS.disputes;

  const queues = [
    { label: "VERIFICATION", value: waiting.length, note: overdue.length ? `${overdue.length} past the promise` : "None overdue", href: routes.adminVerification },
    { label: "REPORTS", value: openReports.length, note: `${eventReports.length} about events`, href: routes.adminReports },
    { label: "SUPPORT", value: openChats.length, note: `${unanswered.length} not answered yet`, href: routes.adminSupport },
    // appeals and disputes are designed in the wireframe's next pass
    { label: "APPEALS", value: ADMIN_LATER_COUNTS.appeals, note: "Oldest 1 day" },
    { label: "DISPUTES", value: ADMIN_LATER_COUNTS.disputes, note: "Stall fee paid, no stall" },
  ];

  // "Start here": the most urgent item from each queue
  const urgent = eventReports[0] ?? openReports[0];
  const oldest = overdue[0] ?? waiting[0];
  const newChat = unanswered[0] ?? openChats[0];
  const firstName = account?.name.split(" ")[0] ?? "admin";

  const aside = (
    <>
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Team today</h2>
        <p className={styles.cardText}>
          All five admins can do everything. Picking up an item shows your name on it so two people don&apos;t work on the
          same thing.
        </p>
        <div className={styles.tiles}>
          <div className={styles.person}>
            <span className={`${styles.dot} ${styles.online}`} aria-hidden="true" />
            <span>
              <span className={styles.name}>{`${account?.name ?? "You"} (you)`}</span>
              <span className={styles.sub}>Online</span>
            </span>
          </div>
          {ADMIN_TEAM.map((person) => (
            <div key={person.name} className={styles.person}>
              <span className={`${styles.dot} ${person.online ? styles.online : ""}`} aria-hidden="true" />
              <span>
                <span className={styles.name}>{person.name}</span>
                <span className={styles.sub}>{person.online ? `${person.doing} · Online` : person.doing}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHead}>
          <h2 className={styles.cardTitle}>Recent admin actions</h2>
          <span className={styles.sub}>Audit log comes in the next pass</span>
        </div>
        <div className={styles.tiles}>
          {data.actions.slice(0, 5).map((a) => (
            <div key={a.id} className={styles.tile}>
              <span>
                <span className={styles.name}>{`${a.who} ${a.what}`}</span>
                <span className={styles.sub}>{`${a.detail} · ${formatWhen(a.at, now)}`}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </>
  );

  return (
    <>
      <PageHeader
        title={`${greeting(now)}, ${firstName}`}
        description={`${longDate(now)} · ${total} items are waiting across the team`}
        actions={
          <Link href={routes.adminNumbers} className={`${styles.button} ${styles.big}`}>
            Platform numbers
          </Link>
        }
      />

      <div className={styles.queueGrid}>
        {queues.map((q) =>
          q.href ? (
            <Link key={q.label} href={q.href} className={styles.queueTile}>
              <span className={styles.queueLabel}>{q.label}</span>
              <span className={styles.queueValue}>{q.value}</span>
              <span className={styles.queueNote}>{q.note}</span>
            </Link>
          ) : (
            <div key={q.label} className={styles.queueTile} title="Designed in the next pass">
              <span className={styles.queueLabel}>{q.label}</span>
              <span className={styles.queueValue}>{q.value}</span>
              <span className={styles.queueNote}>{q.note}</span>
            </div>
          ),
        )}
      </div>

      <Columns aside={aside}>
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>Start here</h2>
            <Link href={routes.adminReports} className={styles.link}>
              See all reports
            </Link>
          </div>
          <div className={styles.tiles}>
            {urgent && (
              <div className={`${styles.tile} ${styles.startRow}`}>
                <Chip tone="danger">Urgent</Chip>
                <span>
                  <span className={styles.name}>{`${urgent.title} reported as ${urgent.mainReason.toLowerCase()}`}</span>
                  <span className={styles.sub}>
                    {urgent.event
                      ? `Event · ${urgent.count} reports · organiser ${urgent.event.organiserVerified ? "verified" : "not verified"} · ${urgent.event.affects[0]?.[0] ?? ""} open`
                      : `${urgent.count} reports · ${urgent.byline}`}
                  </span>
                </span>
                <Link href={routes.adminReport(urgent.id)} className={`${styles.button} ${styles.primary}`}>
                  Open
                </Link>
              </div>
            )}
            {oldest && (
              <div className={`${styles.tile} ${styles.startRow}`}>
                <Chip tone={isOverdue(oldest, now) ? "warn" : "neutral"}>{isOverdue(oldest, now) ? "Overdue" : "Oldest"}</Chip>
                <span>
                  <span className={styles.name}>{`${oldest.name} is waiting for verification`}</span>
                  <span className={styles.sub}>{`${ROLE_NAME[oldest.role]} · ${oldest.document.toLowerCase()} · sent ${formatAgo(oldest.sentAt, now)}`}</span>
                </span>
                <Link href={routes.adminVerificationRequest(oldest.id)} className={styles.button}>
                  Review
                </Link>
              </div>
            )}
            {newChat && (
              <div className={`${styles.tile} ${styles.startRow}`}>
                <Chip tone="neutral">New</Chip>
                <span>
                  <span className={styles.name}>{`${newChat.name} needs an answer`}</span>
                  <span className={styles.sub}>{`Support chat · ${newChat.meta.toLowerCase()} · ${formatAgo(newChat.messages[newChat.messages.length - 1]?.at ?? now.toISOString(), now)}`}</span>
                </span>
                <Link href={routes.adminSupportChat(newChat.id)} className={styles.button}>
                  Reply
                </Link>
              </div>
            )}
            {!urgent && !oldest && !newChat && <p className={styles.cardText}>Nothing is waiting. Nice work.</p>}
          </div>
        </section>
      </Columns>
    </>
  );
}
