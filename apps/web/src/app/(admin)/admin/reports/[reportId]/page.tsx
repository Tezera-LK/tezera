import type { Metadata } from "next";
import Link from "next/link";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import PageHeader from "@/components/portal/PageHeader";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import styles from "@/components/portal/admin/Admin.module.css";
import { Facts, Mark, NoBackend, SoonButton, Stars, WriteError } from "@/components/portal/admin/AdminBits";
import ReasonPicker from "@/components/portal/admin/ReasonPicker";
import { REPORT_KIND } from "@/components/portal/admin/adminText";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import type { Report } from "@/lib/data/admin-types";
import { getAdminData } from "@/lib/data/admin";
import { routes } from "@/lib/routes";
import { actOnReport, banFromReport, pickUp, unpublishFromReport } from "../../actions";

export const metadata: Metadata = { title: "Report" };

// the closing actions every report has (A21); Ban opens its own dialog (A25)
const ACTIONS = [
  { key: "dismiss", label: "Dismiss" },
  { key: "hide", label: "Hide" },
  { key: "remove", label: "Remove" },
  { key: "warn", label: "Warn" },
];

const BAN_PICKS = [
  { label: "Fake account", text: "Your account broke Tezera's rules on fake accounts and fake reviews, so it has been banned." },
  { label: "Spam or scam", text: "Your account was used for spam or scams, so it has been banned." },
  { label: "Harassment or hate", text: "Your account broke Tezera's rules on harassment and hate, so it has been banned." },
];

const UNPUBLISH_PICKS = [
  { label: "Fake event", text: "Reported as fake. A Tezera admin has taken it down." },
  { label: "Wrong details", text: "The details of this event were wrong. A Tezera admin has taken it down." },
  { label: "Breaks the rules", text: "This event broke Tezera's rules. A Tezera admin has taken it down." },
];

type Props = {
  params: Promise<{ reportId: string }>;
  searchParams: Promise<{ dialog?: string; error?: string }>;
};

// One report (wireframe A21 for a review, A22 for an event; the other kinds use the same layout).
// ?dialog= opens Ban (A25) or, for an event, Unpublish (A23).
export default async function ReportPage({ params, searchParams }: Props) {
  const session = await requireRole("admin");
  const [{ reportId }, query] = await Promise.all([params, searchParams]);
  const data = await getAdminData(session);
  const r = data?.reports.find((x) => x.id === reportId);

  if (!r) {
    const hasData = Boolean(data);
    return (
      <>
        <PageHeader title="Report" />
        {hasData ? (
          <EmptyState title="Report not found" description="The link may be wrong." action={{ label: "Back to reports", href: routes.adminReports }} />
        ) : (
          <NoBackend />
        )}
      </>
    );
  }

  const here = routes.adminReport(r.id);
  const open = r.status === "open";
  const linkedChat = r.event?.linkedChatId ? data?.chats.find((c) => c.id === r.event?.linkedChatId) : undefined;
  const picked = r.pickedBy === "me" ? "picked up by you" : r.pickedBy ? `picked up by ${r.pickedBy}` : "not picked up yet";

  const aside = (
    <>
      {r.event && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Who it affects</h2>
          <div className={styles.tiles}>
            {r.event.affects.map(([what, detail]) => (
              <div key={what} className={styles.tile}>
                <span>
                  <span className={styles.name}>{what}</span>
                  <span className={styles.sub}>{detail}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
      {linkedChat && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Linked support chat</h2>
          <Link href={routes.adminSupportChat(linkedChat.id)} className={styles.tile}>
            <span>
              <span className={styles.name}>{linkedChat.name}</span>
              <span className={styles.sub}>{linkedChat.messages[0]?.text.slice(0, 70) ?? linkedChat.meta}…</span>
            </span>
          </Link>
        </section>
      )}
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{`About ${r.account}`}</h2>
        <Facts items={r.about} />
        {r.flag && (
          <p className={styles.flag}>
            <strong>{r.flag.title}</strong>
            {r.flag.text}
          </p>
        )}
      </section>
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>What the reporters will see</h2>
        <p className={styles.quote}>Thanks for your report. An admin looked at it and took action.</p>
        <p className={styles.cardText}>Shown in My reports. It never names the action taken against another person.</p>
      </section>
    </>
  );

  return (
    <>
      <PageHeader
        title={r.title}
        description={`${REPORT_KIND[r.kind]} · reported ${r.count} ${r.count === 1 ? "time" : "times"} · main reason: ${r.mainReason.toLowerCase()} · ${open ? picked : (r.outcome ?? "closed")}`}
        actions={
          <Link href={routes.adminReports} className={styles.button}>
            Back to reports
          </Link>
        }
      />
      <WriteError error={query.dialog ? undefined : query.error} />
      {!open && (
        <p className={styles.banner}>
          <strong>Closed</strong>
          {r.outcome ?? "This report is closed."}
        </p>
      )}

      <Columns aside={aside}>
        {r.event ? <EventCard report={r} /> : r.content && <ContentCard report={r} />}

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{r.kind === "event" ? "What reporters said" : "Who reported it"}</h2>
          <div className={styles.tiles}>
            {r.voices.map((voice) => (
              <div key={voice.who + voice.reason} className={styles.quote}>
                <span className={styles.name}>{r.kind === "event" ? `${voice.reason} · ${voice.who}` : voice.who}</span>
                &ldquo;{voice.quote}&rdquo;
                {r.kind !== "event" && <span className={styles.quoteBy}>{voice.reason}</span>}
              </div>
            ))}
          </div>
        </section>

        {open && (
          <section className={styles.card}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>Take action</h2>
              {r.pickedBy !== "me" && (
                <form action={pickUp}>
                  <input type="hidden" name="id" value={r.id} />
                  <button type="submit" className={styles.button}>
                    Pick up
                  </button>
                </form>
              )}
            </div>
            <div className={styles.actions}>
              {ACTIONS.filter((a) => r.kind !== "event" || a.key === "dismiss").map((a) => (
                <form key={a.key} action={actOnReport}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="action" value={a.key} />
                  <button type="submit" className={styles.button}>
                    {a.label}
                  </button>
                </form>
              ))}
              {r.event && <SoonButton>Message organiser</SoonButton>}
              {r.event?.published && (
                <Link href={`${here}?dialog=unpublish`} scroll={false} className={`${styles.button} ${styles.danger}`}>
                  Unpublish event
                </Link>
              )}
              <Link href={`${here}?dialog=ban`} scroll={false} className={`${styles.button} ${styles.danger}`}>
                Ban account
              </Link>
            </div>
            {r.kind === "review" && (
              <p className={styles.cardText}>Banning also leaves this account&apos;s reviews out of ratings and the rank score.</p>
            )}
          </section>
        )}
      </Columns>

      {open && query.dialog === "ban" && (
        <Dialog
          title={`Ban ${r.account}?`}
          subtitle="They can't sign in or post. Their reviews, posts and comments are hidden. This doesn't delete their data."
          closeHref={here}
          closeLabel="Close"
        >
          <form action={banFromReport} className={styles.dialogForm}>
            <input type="hidden" name="id" value={r.id} />
            <ReasonPicker
              picks={BAN_PICKS}
              label="Message they'll see"
              hint="They're told by notification and email. The email has a one-time “Appeal this ban” link, because they can't sign in any more."
              name="reason"
              initial={BAN_PICKS[0].text}
              error={query.error === "reason" ? "Write the message first." : undefined}
            />
            <label className={styles.checkbox}>
              <input type="checkbox" name="hideAll" defaultChecked />
              <span>Also hide everything they&apos;ve posted</span>
            </label>
            <p className={forms.hint}>No time limit. Bans stay until an admin lifts them, for example after an appeal. Suspensions are left out for now.</p>
            <div className={styles.dialogButtons}>
              <Link href={here} scroll={false} className={styles.button}>
                Cancel
              </Link>
              <button type="submit" className={`${styles.button} ${styles.danger}`}>
                Ban account
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {open && r.event?.published && query.dialog === "unpublish" && (
        <Dialog
          title={`Unpublish ${r.event.name}?`}
          subtitle="People can no longer see it. Nothing is deleted, so it stays as evidence for disputes."
          closeHref={here}
          closeLabel="Close"
        >
          <form action={unpublishFromReport} className={styles.dialogForm}>
            <input type="hidden" name="id" value={r.id} />
            <ReasonPicker
              picks={UNPUBLISH_PICKS}
              label="Reason, shown on the event page"
              name="reason"
              initial={UNPUBLISH_PICKS[0].text}
              error={query.error === "reason" ? "Write the reason first." : undefined}
            />
            <ul className={styles.consequences}>
              {r.event.affects.map(([what, detail]) => (
                <li key={what}>
                  <Mark ok />
                  <span>
                    <span className={styles.name}>{`Tells the people behind: ${what}`}</span>
                    <span className={styles.sub}>{detail}</span>
                  </span>
                </li>
              ))}
              <li>
                <Mark ok />
                <span>
                  <span className={styles.name}>{`Tells ${r.event.organiser}`}</span>
                  <span className={styles.sub}>Notification with an Appeal button, plus an email</span>
                </span>
              </li>
            </ul>
            <div className={styles.dialogButtons}>
              <Link href={here} scroll={false} className={styles.button}>
                Cancel
              </Link>
              <button type="submit" className={`${styles.button} ${styles.danger}`}>
                Unpublish
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}

// The reported event (A22).
function EventCard({ report }: { report: Report }) {
  const e = report.event;
  if (!e) return null;
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>
          {e.name}
          <span className={styles.sub}>{`${e.when} · ${e.where}`}</span>
        </h2>
        <SoonButton>View event page</SoonButton>
      </div>
      <div className={styles.actions}>
        <Chip tone={e.published ? "good" : "danger"}>{e.published ? "Published" : "Unpublished by an admin"}</Chip>
        {!e.organiserVerified && <Chip tone="warn">Organiser not verified</Chip>}
        {e.tags.map((t) => (
          <Chip key={t} tone="neutral">
            {t}
          </Chip>
        ))}
      </div>
      <p className={styles.cardText}>
        By <strong>{e.organiser}</strong>
        {` · ${e.organiserMeta}`}
      </p>
    </section>
  );
}

// The reported review, message, post, comment or listing (A21).
function ContentCard({ report }: { report: Report }) {
  const c = report.content;
  if (!c) return null;
  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>
        {c.author}
        <span className={styles.sub}>{c.meta}</span>
      </h2>
      <p className={styles.quote}>
        {c.stars !== undefined && (
          <>
            <Stars value={c.stars} />
            <br />
          </>
        )}
        {c.text}
      </p>
      <p className={styles.cardText}>{c.where}</p>
    </section>
  );
}
