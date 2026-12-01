import type { Metadata } from "next";
import Link from "next/link";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import PageHeader from "@/components/portal/PageHeader";
import Dialog from "@/components/portal/events/Dialog";
import styles from "@/components/portal/admin/Admin.module.css";
import { Facts, Mark, NoBackend, SoonButton, WriteError } from "@/components/portal/admin/AdminBits";
import ReasonPicker from "@/components/portal/admin/ReasonPicker";
import { ROLE_NAME, dayDate, formatAgo } from "@/components/portal/admin/adminText";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import type { VerifiedRole } from "@/lib/data/admin-types";
import { getAdminData, getVerificationRequest, isOverdue, promiseDays } from "@/lib/data/admin";
import { routes } from "@/lib/routes";
import { approveRequest, rejectRequest } from "../../actions";

export const metadata: Metadata = { title: "Review documents" };

// What each role can't do until it's approved (shown in the "past the promise" banner).
const LOCKED: Record<VerifiedRole, string> = {
  organiser: "can't open stall slots, post jobs or send booking requests",
  vendor: "can't accept bookings",
  freelancer: "can't accept bookings",
};

const UNLOCKS: Record<VerifiedRole, string> = {
  organiser: "Stall slots, job posts and booking requests unlock",
  vendor: "Bookings unlock",
  freelancer: "Bookings unlock",
};

const REJECT_PICKS = [
  { label: "Document is blurry or cut off", text: "Part of the document is blurry or cut off. Please upload a full, sharp scan." },
  { label: "Name doesn't match the account", text: "The name on the document doesn't match the name on your account." },
  { label: "Wrong type of document", text: "This isn't the document we asked for. Please upload the right one." },
  { label: "Document has expired", text: "This document has expired. Please upload one that's still valid." },
];

type Props = {
  params: Promise<{ requestId: string }>;
  searchParams: Promise<{ dialog?: string; error?: string }>;
};

// One verification request (wireframe A11; A15 when the documents were sent again). ?dialog=
// opens Approve (A13) or Reject with a reason (A12) over it.
export default async function ReviewRequestPage({ params, searchParams }: Props) {
  const session = await requireRole("admin");
  const [{ requestId }, query] = await Promise.all([params, searchParams]);
  const v = await getVerificationRequest(session, requestId);
  const now = new Date();

  if (!v) {
    const hasData = Boolean(await getAdminData(session));
    return (
      <>
        <PageHeader title="Review documents" />
        {hasData ? (
          <EmptyState
            title="Request not found"
            description="The link may be wrong."
            action={{ label: "Back to the queue", href: routes.adminVerification }}
          />
        ) : (
          <NoBackend />
        )}
      </>
    );
  }

  const here = routes.adminVerificationRequest(v.id);
  const waiting = v.status === "waiting";
  const overdue = isOverdue(v, now);

  const aside = (
    <>
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>What they entered</h2>
        <Facts items={[...v.entered, ["Account made", dayDate(v.accountMadeAt)]]} />
      </section>
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Check before approving</h2>
        <ul className={styles.checks}>
          {v.checks.map((c) => (
            <li key={c.label}>
              <Mark ok={c.ok} />
              <span>
                {c.label}
                {c.note && <span className={styles.checkNote}>{c.note}</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>
      {v.note && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Their note to the admin</h2>
          <p className={styles.quote}>{v.note}</p>
        </section>
      )}
    </>
  );

  return (
    <>
      <PageHeader
        title={v.name}
        description={`${ROLE_NAME[v.role]} · ${v.kind} · ${v.earlier ? "sent again" : "sent"} ${dayDate(v.sentAt)}, ${formatAgo(v.sentAt, now)}`}
        actions={
          <>
            <Link href={routes.adminVerification} className={styles.button}>
              Back to queue
            </Link>
            <SoonButton>Message</SoonButton>
          </>
        }
      />
      <WriteError error={query.dialog ? undefined : query.error} />

      {waiting && overdue && (
        <p className={styles.banner}>
          <strong>{`Past the ${promiseDays(v.role)}-day promise`}</strong>
          {`${v.name} ${LOCKED[v.role]} until this is approved.`}
        </p>
      )}
      {!waiting && (
        <p className={styles.banner}>
          <strong>{v.status === "approved" ? "Approved" : "Rejected"}{v.decidedBy ? ` by ${v.decidedBy}` : ""}</strong>
          {v.reason ? `Reason they saw: ${v.reason}` : "They've been told by notification and email."}
        </p>
      )}

      <Columns aside={aside}>
        {v.earlier && (
          <section className={styles.card}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>Earlier decision</h2>
              <Chip tone="danger">Rejected</Chip>
            </div>
            <p className={styles.quote}>
              {v.earlier.reason}
              <span className={styles.quoteBy}>{`Rejected by ${v.earlier.by} · ${dayDate(v.earlier.at)}`}</span>
            </p>
          </section>
        )}

        {v.files.map((file, i) => (
          <section key={`${i}-${file.title}`} className={styles.card}>
            <div className={styles.docHead}>
              <h2 className={styles.cardTitle}>
                {v.earlier && i === v.files.length - 1 ? `${file.title} · this attempt` : file.title}
                <span className={styles.sub}>{file.meta}</span>
              </h2>
              <div className={styles.actions}>
                <SoonButton>Zoom</SoonButton>
                <SoonButton>Rotate</SoonButton>
              </div>
            </div>
            <div className={styles.document}>
              <div className={styles.docSheet} aria-hidden="true">
                {Array.from({ length: 9 }, (_, n) => (
                  <span key={n} className={styles.docLine} />
                ))}
              </div>
              <span>The file opens here once document storage is connected.</span>
            </div>
          </section>
        ))}
        <p className={styles.footnote}>Only admins can open these documents. Each view uses a private link that expires after 10 minutes.</p>

        {waiting && (
          <div className={styles.decisionBar}>
            <Link href={`${here}?dialog=reject`} scroll={false} className={`${styles.button} ${styles.big}`}>
              Reject
            </Link>
            <Link href={`${here}?dialog=approve`} scroll={false} className={`${styles.button} ${styles.big} ${styles.primary}`}>
              Approve
            </Link>
          </div>
        )}
      </Columns>

      {waiting && query.dialog === "approve" && (
        <Dialog title={`Approve ${v.name}?`} closeHref={here} closeLabel="Close">
          <form action={approveRequest} className={styles.dialogForm}>
            <input type="hidden" name="id" value={v.id} />
            <ul className={styles.consequences}>
              <li>
                <Mark ok />
                <span>
                  <span className={styles.name}>They get the Verified badge</span>
                  <span className={styles.sub}>Shown next to their name everywhere</span>
                </span>
              </li>
              <li>
                <Mark ok />
                <span>
                  <span className={styles.name}>{UNLOCKS[v.role]}</span>
                  <span className={styles.sub}>Straight away</span>
                </span>
              </li>
              <li>
                <Mark ok />
                <span>
                  <span className={styles.name}>They&apos;re told by notification and email</span>
                  <span className={styles.sub}>&ldquo;Your documents were approved by a Tezera admin&rdquo;</span>
                </span>
              </li>
            </ul>
            <div className={styles.dialogButtons}>
              <Link href={here} scroll={false} className={styles.button}>
                Cancel
              </Link>
              <button type="submit" className={`${styles.button} ${styles.primary}`}>
                Approve
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {waiting && query.dialog === "reject" && (
        <Dialog
          title={`Reject ${v.name}`}
          subtitle="They can fix it and send it again. Your reason is shown to them word for word."
          closeHref={here}
          closeLabel="Close"
        >
          <form action={rejectRequest} className={styles.dialogForm}>
            <input type="hidden" name="id" value={v.id} />
            <ReasonPicker
              picks={REJECT_PICKS}
              label="Reason they'll see"
              name="reason"
              initial={REJECT_PICKS[0].text}
              error={query.error === "reason" ? "Write the reason first." : undefined}
            />
            <div className={styles.dialogButtons}>
              <Link href={here} scroll={false} className={styles.button}>
                Cancel
              </Link>
              <button type="submit" className={`${styles.button} ${styles.danger}`}>
                Send rejection
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}

