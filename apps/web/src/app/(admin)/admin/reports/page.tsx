import type { Metadata } from "next";
import Link from "next/link";
import Chip from "@/components/portal/Chip";
import PageHeader from "@/components/portal/PageHeader";
import Tabs from "@/components/portal/Tabs";
import styles from "@/components/portal/admin/Admin.module.css";
import { NoBackend, Toast, WriteError } from "@/components/portal/admin/AdminBits";
import { REPORT_KIND, REPORT_KIND_PLURAL, formatAge } from "@/components/portal/admin/adminText";
import { requireRole } from "@/lib/auth/session";
import type { ReportKind } from "@/lib/data/admin-types";
import { filterReports, getAdminData } from "@/lib/data/admin";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Reports" };

const TABS = ["open", "mine", "closed"] as const;
const KINDS: ReportKind[] = ["event", "review", "user", "message", "thread", "comment", "stall"];

type Props = { searchParams: Promise<{ tab?: string; type?: string; done?: string; error?: string }> };

// The reports queue (wireframe A20; A26 is the same page with the toast after an action). One item
// per thing reported: several reports of the same thing are grouped. ?tab= open, mine or closed;
// ?type= one kind.
export default async function ReportsQueuePage({ searchParams }: Props) {
  const session = await requireRole("admin");
  const params = await searchParams;
  const data = await getAdminData(session);
  const now = new Date();

  const header = (
    <PageHeader
      title="Reports"
      description="Reports from every account, one item per thing reported. Several reports on the same thing are grouped."
    />
  );
  if (!data) {
    return (
      <>
        {header}
        <NoBackend />
      </>
    );
  }

  const tab = TABS.find((t) => t === params.tab) ?? "open";
  const kind = KINDS.find((k) => k === params.type);
  const list = filterReports(data.reports, tab, kind);
  const openCount = filterReports(data.reports, "open").length;
  const mineCount = filterReports(data.reports, "mine").length;
  const done = params.done ? data.reports.find((r) => r.id === params.done && r.status === "closed") : undefined;

  const href = (next: { tab?: string; type?: string }) => {
    const query = new URLSearchParams();
    const t = next.tab ?? tab;
    const k = "type" in next ? next.type : kind;
    if (t !== "open") query.set("tab", t);
    if (k) query.set("type", k);
    const qs = query.toString();
    return qs ? `${routes.adminReports}?${qs}` : routes.adminReports;
  };

  return (
    <>
      {header}
      <WriteError error={params.error} />

      {done && (
        <Toast
          title={done.outcome?.endsWith("banned") ? `${done.outcome} and the report is closed` : `${done.outcome ?? "Closed"}: ${done.title}`}
          text="The people who reported it were told an admin took action. They're never told what action."
        />
      )}

      <div className={styles.filters}>
        <Tabs
          label="Report status"
          current={tab}
          tabs={[
            { key: "open", label: `Open · ${openCount}`, href: href({ tab: "open" }) },
            { key: "mine", label: `Picked up by me · ${mineCount}`, href: href({ tab: "mine" }) },
            { key: "closed", label: "Closed", href: href({ tab: "closed" }) },
          ]}
        />
        <nav className={styles.pills} aria-label="What was reported">
          <Link href={href({ type: undefined })} className={styles.pill} aria-current={!kind ? "page" : undefined} scroll={false}>
            All
          </Link>
          {KINDS.map((k) => (
            <Link key={k} href={href({ type: k })} className={styles.pill} aria-current={kind === k ? "page" : undefined} scroll={false}>
              {REPORT_KIND_PLURAL[k]}
            </Link>
          ))}
        </nav>
      </div>

      <section className={styles.card} aria-label="Reports">
        <div className={`${styles.columnHeads} ${styles.reportRow}`} aria-hidden="true">
          <span>Type</span>
          <span>What was reported</span>
          <span>Main reason</span>
          <span>Reports</span>
          <span>{tab === "closed" ? "Outcome" : "Oldest"}</span>
          <span />
        </div>
        <div className={styles.tiles}>
          {list.map((r) => (
            <div key={r.id} className={`${styles.tile} ${styles.reportRow}`}>
              <span>
                <Chip tone={r.kind === "event" ? "danger" : "neutral"}>{REPORT_KIND[r.kind]}</Chip>
              </span>
              <span>
                <Link href={routes.adminReport(r.id)} className={styles.name}>
                  {r.title}
                </Link>
                <span className={styles.sub}>
                  {r.byline}
                  {r.pickedBy && r.status === "open" ? ` · picked up by ${r.pickedBy === "me" ? "you" : r.pickedBy}` : ""}
                </span>
              </span>
              <span>{r.mainReason}</span>
              <span>{r.count}</span>
              <span>{tab === "closed" ? (r.outcome ?? "Closed") : formatAge(r.oldestAt, now)}</span>
              <Link href={routes.adminReport(r.id)} className={`${styles.button} ${r.status === "open" ? styles.primary : ""}`}>
                {r.status === "open" ? "Review" : "Open"}
              </Link>
            </div>
          ))}
          {list.length === 0 && <p className={styles.cardText}>Nothing here.</p>}
        </div>
      </section>

      <p className={styles.footnote}>
        {`Showing ${list.length} of ${tab === "closed" ? list.length : openCount}. Events and harassment go to the top. The person reported is never told who reported them.`}
      </p>
    </>
  );
}
