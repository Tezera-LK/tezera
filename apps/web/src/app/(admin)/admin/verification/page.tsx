import type { Metadata } from "next";
import Link from "next/link";
import Chip from "@/components/portal/Chip";
import PageHeader from "@/components/portal/PageHeader";
import Tabs from "@/components/portal/Tabs";
import styles from "@/components/portal/admin/Admin.module.css";
import { NoBackend, Toast, WriteError } from "@/components/portal/admin/AdminBits";
import { ROLE_NAME, dayDate, formatWaiting } from "@/components/portal/admin/adminText";
import { requireRole } from "@/lib/auth/session";
import type { VerificationStatus, VerifiedRole } from "@/lib/data/admin-types";
import {
  ORGANISER_REQUEST_ID,
  canUndo,
  filterVerifications,
  getAdminData,
  isOverdue,
  waitingDays,
} from "@/lib/data/admin";
import { formatWhen } from "@/lib/format";
import { routes } from "@/lib/routes";
import { undoDecision } from "../actions";

export const metadata: Metadata = { title: "Verification" };

const STATUSES: VerificationStatus[] = ["waiting", "approved", "rejected"];
const ROLES: VerifiedRole[] = ["organiser", "vendor", "freelancer"];

type Props = { searchParams: Promise<{ tab?: string; role?: string; done?: string; error?: string }> };

// The verification queue (wireframe A10; A14 is the same page with the toast after a decision).
// Oldest first. ?tab= picks waiting, approved or rejected; ?role= one role.
export default async function VerificationQueuePage({ searchParams }: Props) {
  const session = await requireRole("admin");
  const params = await searchParams;
  const data = await getAdminData(session);
  const now = new Date();

  const header = (
    <PageHeader
      title="Verification"
      description="Check documents, then approve or reject with a reason. The user is told by notification and email."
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

  const tab = STATUSES.find((s) => s === params.tab) ?? "waiting";
  const role = ROLES.find((r) => r === params.role);
  const list = filterVerifications(data.verifications, tab, role);
  const waitingCount = filterVerifications(data.verifications, "waiting").length;
  // the toast and its Undo only right after this admin's own decision: an old ?done= link from the
  // browser history, or someone else's decision, shows nothing (undoVerification checks this too)
  const done = params.done
    ? data.verifications.find(
        (v) =>
          v.id === params.done &&
          v.status !== "waiting" &&
          (v.decidedBy === "You" || v.id === ORGANISER_REQUEST_ID) &&
          canUndo(v.decidedAt),
      )
    : undefined;

  // keeps the other filter when one changes
  const href = (next: { tab?: string; role?: string }) => {
    const query = new URLSearchParams();
    const t = next.tab ?? tab;
    const r = "role" in next ? next.role : role;
    if (t !== "waiting") query.set("tab", t);
    if (r) query.set("role", r);
    const qs = query.toString();
    return qs ? `${routes.adminVerification}?${qs}` : routes.adminVerification;
  };

  return (
    <>
      {header}
      <WriteError error={params.error} />

      {done && (
        <Toast
          title={`${done.name} is done`}
          text={`${done.status === "approved" ? "Approved" : "Rejected"}. They've been told by notification and email.`}
        >
          <form action={undoDecision}>
            <input type="hidden" name="id" value={done.id} />
            <button type="submit" className={styles.button}>
              Undo
            </button>
          </form>
        </Toast>
      )}

      <div className={styles.filters}>
        <Tabs
          label="Verification status"
          current={tab}
          tabs={[
            { key: "waiting", label: `Waiting · ${waitingCount}`, href: href({ tab: "waiting" }) },
            { key: "approved", label: "Approved", href: href({ tab: "approved" }) },
            { key: "rejected", label: "Rejected", href: href({ tab: "rejected" }) },
          ]}
        />
        <nav className={styles.pills} aria-label="Role">
          <Link href={href({ role: undefined })} className={styles.pill} aria-current={!role ? "page" : undefined} scroll={false}>
            All roles
          </Link>
          {ROLES.map((r) => (
            <Link key={r} href={href({ role: r })} className={styles.pill} aria-current={role === r ? "page" : undefined} scroll={false}>
              {`${ROLE_NAME[r]}s`}
            </Link>
          ))}
        </nav>
      </div>

      <section className={styles.card} aria-label="Requests">
        <div className={`${styles.columnHeads} ${styles.verifyRow}`} aria-hidden="true">
          <span>Who</span>
          <span>Document</span>
          <span>Sent</span>
          <span>{tab === "waiting" ? "Waiting" : "Decided"}</span>
          <span />
        </div>
        <div className={styles.tiles}>
          {list.map((v) => {
            const days = waitingDays(v, now);
            const overdue = isOverdue(v, now);
            return (
              <div key={v.id} className={`${styles.tile} ${styles.verifyRow}`}>
                <span>
                  <Link href={routes.adminVerificationRequest(v.id)} className={styles.name}>
                    {v.name}
                  </Link>
                  <span className={styles.sub}>{`${ROLE_NAME[v.role]} · ${v.kind}`}</span>
                </span>
                <span>{v.document}</span>
                <span>{dayDate(v.sentAt)}</span>
                <span>
                  {tab === "waiting" ? (
                    overdue ? (
                      <Chip tone="warn">{`${formatWaiting(days)} · overdue`}</Chip>
                    ) : (
                      formatWaiting(days)
                    )
                  ) : (
                    <span className={styles.sub}>{`${v.decidedBy ?? ""} · ${v.decidedAt ? formatWhen(v.decidedAt, now) : ""}`}</span>
                  )}
                </span>
                <Link href={routes.adminVerificationRequest(v.id)} className={`${styles.button} ${tab === "waiting" ? styles.primary : ""}`}>
                  {tab === "waiting" ? "Review" : "Open"}
                </Link>
              </div>
            );
          })}
          {list.length === 0 && <p className={styles.cardText}>Nothing here.</p>}
        </div>
      </section>

      <p className={styles.footnote}>
        Oldest first. Organisers are told &ldquo;usually 1 to 2 working days&rdquo;, vendors and freelancers &ldquo;3 working days&rdquo;.
      </p>
    </>
  );
}
