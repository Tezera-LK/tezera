import type { Metadata } from "next";
import Link from "next/link";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import PageHeader from "@/components/portal/PageHeader";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import BackLink from "@/components/portal/events/BackLink";
import Dialog from "@/components/portal/events/Dialog";
import events from "@/components/portal/events/EventPages.module.css";
import forms from "@/components/portal/forms.module.css";
import shell from "@/components/portal/PortalShell.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import OrganiserPanel from "@/components/portal/vendor/OrganiserPanel";
import styles from "@/components/portal/vendor/Vendor.module.css";
import { ago, dayLabel, lkr } from "@/components/portal/vendor/vendorText";
import { requireRole } from "@/lib/auth/session";
import { listVendorStallEvents, type VendorStallEvent } from "@/lib/data/portal";
import type { StallSlot, StallType } from "@/lib/data/portal-types";
import { colomboDay, formatDayMonth, formatShortDate } from "@/lib/format";
import { routes } from "@/lib/routes";
import { STALL_TYPES } from "@/lib/stalls";
import { applicationsOpen, isOpen, slotsLeft } from "@/lib/vendor-stalls";
import {
  acceptInvitation,
  applyForStall,
  declineInvitation,
  reportPaidNoStall,
  withdrawApplication,
} from "../actions";

export const metadata: Metadata = { title: "Stalls" };

const TEXT = {
  title: "Stalls",
  lede: "Apply for stall slots at events. Organisers approve or reject each application.",
  tabsLabel: "Stall lists",
  open: (n: number) => `Open slots · ${n}`,
  applications: (n: number) => `My applications · ${n}`,
  invitations: (n: number) => `Invitations · ${n}`,
  invitedYou: (organiser: string, type: string) => `${organiser} invited you to a ${type.toLowerCase()} stall`,
  invitedLine: (title: string, day: string, fee: number | undefined) =>
    [title, day, fee !== undefined && `fee ${lkr(fee)}`, "accepting counts as approval"].filter(Boolean).join(" · "),
  seeInvitation: "See invitation",
  decline: "Decline",
  stallType: "Stall type",
  filterLabel: "Show stall types",
  fee: "Fee",
  feeFrom: "Fee from",
  applyBy: "Apply by",
  closedOn: "Closed",
  left: (n: number) => `${n} ${n === 1 ? "slot" : "slots"} left`,
  approvedAs: (number: string) => `Approved · ${number}`,
  numberSoon: "Approved · number soon",
  pending: "Pending",
  invited: "Invited",
  closed: "Closed",
  rejected: "Rejected",
  myListing: "My stall listing",
  viewEvent: "View event",
  viewEventOf: (title: string) => `View ${title}`,
  apply: "Apply",
  applyAt: (title: string) => `Apply for a stall at ${title}`,
  seeStatus: "See status",
  withdraw: "Withdraw",
  withdrawFrom: (title: string) => `Withdraw your application to ${title}`,
  venueMap: "Venue map",
  footnote: "Stall slots are for vendors only. Freelancers cannot apply.",
  noOpen: "No events are taking stall applications right now.",
  noMatch: "No open slots for these stall types.",
  noApplications: "You haven't applied for a stall yet.",
  noInvitations: "No invitations right now. Organisers can invite you to a stall from their event.",
  sent: (when: string) => `sent ${when}`,
  stallNo: (n: string) => `stall ${n}`,
  rejectedOn: (day: string) => `rejected ${day}`,
  stallFees: "Stall fees",
  fees: "Fees",
  paidApp: "Paid in the app (test)",
  paidOutside: "Paid outside the app",
  paid: "Paid",
  pay: "Pay",
  notDue: "Not due",
  dueOn: (amount: string, day: string) => `${amount} · due ${day}`,
  dueNumbered: (amount: string) => `${amount} · due once numbered`,
  noFees: "No stall fees yet. They show here once an organiser approves you.",
  feesText: "Fees are shown here and usually paid outside the app. Paying in the test sandbox marks the stall paid and confirmed.",
  noStall: "Paid but no stall?",
  noStallText: "If you paid a fee and did not get a stall, report it and an admin handles the dispute.",
  report: "Report a problem",
  reported: "Sent to an admin. They look at the payment and the stall records, then get back to you.",
  saveError: "That didn't save. Saving needs the backend (EN-03), which isn't connected yet.",
} as const;

type Tab = "open" | "applications" | "invitations";

type Query = {
  tab?: string;
  types?: string;
  dialog?: string;
  event?: string;
  type?: string;
  invitation?: string;
  error?: string;
  reported?: string;
};

const page = (query: Record<string, string>) => `${routes.vendorArea.stalls}?${new URLSearchParams(query)}`;

// The vendor's Stalls page (Figma V14): events taking stall applications with the vendor's own
// state on each, an invitation banner, and the fees panel. ?tab=applications is My applications
// (V75); ?tab=invitations is the invitation itself (V76), as Figma's Invitations tab opens it.
// ?dialog=apply (V74) and ?dialog=report (V83) open over the list. Vendors only: freelancers
// don't take stalls (PRD section 3), so requireRole sends them to their dashboard.
export default async function VendorStallsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await requireRole("vendor");
  const query = await searchParams;
  const rows = await listVendorStallEvents(session);
  const now = new Date();

  const upcoming = rows.filter((r) => !ended(r) && (r.event.status === "published" || r.event.status === "postponed") && r.slots.length > 0);
  const invitations = rows.filter((r) => r.myInvitation);
  const applications = rows.filter((r) => r.myApplication || r.myStall || r.myRejection);
  // ?dialog=invitation is the old link to an invitation (before V76 became a tab): open the tab
  const tab: Tab =
    query.tab === "applications" || query.tab === "invitations" ? query.tab : query.dialog === "invitation" ? "invitations" : "open";

  // V76 replaces the list with the invitation it opens
  if (tab === "invitations") {
    const picked = invitations.find((r) => r.myInvitation?.id === query.invitation) ?? invitations[0];
    if (picked) return <InvitationView row={picked} rows={rows} error={query.error} />;
  }

  const picked = pickedTypes(query.types);
  const shown = picked.length ? upcoming.filter((r) => r.slots.some((s) => picked.includes(s.type))) : upcoming;

  const tabs = (
    <Tabs
      label={TEXT.tabsLabel}
      current={tab}
      tabs={[
        { key: "open", label: TEXT.open(upcoming.length), href: routes.vendorArea.stalls },
        { key: "applications", label: TEXT.applications(applications.length), href: page({ tab: "applications" }) },
        { key: "invitations", label: TEXT.invitations(invitations.length), href: page({ tab: "invitations" }) },
      ]}
    />
  );

  const aside =
    tab === "applications" ? (
      <FeesPanel rows={rows} title={TEXT.fees} />
    ) : (
      <>
        <FeesPanel rows={rows} title={TEXT.stallFees} withText />
        <Panel title={TEXT.noStall}>
          <p className={styles.panelText}>{TEXT.noStallText}</p>
          <Link href={page({ dialog: "report" })} scroll={false} className={ui.wideButton}>
            {TEXT.report}
          </Link>
        </Panel>
      </>
    );

  return (
    <>
      <Columns aside={aside}>
        <PageHeader title={TEXT.title} description={TEXT.lede} />
        {tabs}
        {query.error === "save" && (
          <p className={forms.alert} role="alert">
            {TEXT.saveError}
          </p>
        )}
        {query.reported && (
          <p className={`${ui.row} ${styles.row}`} role="status">
            {TEXT.reported}
          </p>
        )}

        {tab === "open" && (
          <>
            {invitations[0] && <InvitationBanner row={invitations[0]} />}
            <nav className={styles.filters} aria-label={TEXT.filterLabel}>
              <span className={styles.filterLabel}>{TEXT.stallType}</span>
              {STALL_TYPES.map((type) => {
                const on = picked.includes(type);
                const next = on ? picked.filter((t) => t !== type) : [...picked, type];
                return (
                  <Link
                    key={type}
                    href={next.length ? page({ types: next.join(",") }) : routes.vendorArea.stalls}
                    scroll={false}
                    aria-pressed={on}
                    className={`${ui.searchChip} ${on ? styles.pillGreen : ""}`}
                  >
                    {type}
                  </Link>
                );
              })}
            </nav>
            {shown.length === 0 ? (
              <p className={ui.muted}>{picked.length ? TEXT.noMatch : TEXT.noOpen}</p>
            ) : (
              shown.map((row) => <SlotCard key={row.event.id} row={row} now={now} />)
            )}
            <p className={styles.footnote}>{TEXT.footnote}</p>
          </>
        )}

        {tab === "applications" &&
          (applications.length === 0 ? (
            <p className={ui.muted}>{TEXT.noApplications}</p>
          ) : (
            sortApplications(applications).map((row) => <ApplicationCard key={row.event.id} row={row} now={now} />)
          ))}

        {tab === "invitations" && <p className={ui.muted}>{TEXT.noInvitations}</p>}
      </Columns>

      {query.dialog === "apply" && <ApplyDialog rows={rows} eventId={query.event} type={query.type} error={query.error} />}
      {query.dialog === "report" && <ReportDialog rows={rows} error={query.error} />}
    </>
  );
}

const ended = (row: VendorStallEvent) => Date.parse(row.event.endsAt ?? row.event.startsAt ?? "") < Date.now();

// "Food,Drinks" → the stall types it names, in Figma's order
function pickedTypes(value: string | undefined): StallType[] {
  const named = (value ?? "").split(",");
  return STALL_TYPES.filter((t) => named.includes(t));
}

// The slots still open, or every slot once applications have closed.
const liveSlots = (slots: StallSlot[]) => (slots.some((s) => isOpen(s)) ? slots.filter((s) => isOpen(s)) : slots);

// The event's day: "Sat 12 Dec"
const eventDay = (row: VendorStallEvent) => (row.event.startsAt ? formatDayMonth(row.event.startsAt) : "");

// The 22px tag of the vendor's own state on an event (V14, V75), or null when they have none.
function StateTag({ row, withRejected = false }: { row: VendorStallEvent; withRejected?: boolean }) {
  if (row.myStall) {
    // Figma's blue-grey tag (#d3dce4, #40596b) while the organiser hasn't given a number yet
    return row.myStall.number ? (
      <Chip tone="good" dot>
        {TEXT.approvedAs(row.myStall.number)}
      </Chip>
    ) : (
      <span className={`${ui.chip} ${ui.chipDot} ${styles.pillBlue}`}>{TEXT.numberSoon}</span>
    );
  }
  if (row.myInvitation) return <Chip tone="soft">{TEXT.invited}</Chip>;
  if (row.myApplication) {
    return (
      <Chip tone="warn" dot>
        {TEXT.pending}
      </Chip>
    );
  }
  if (withRejected && row.myRejection) {
    return (
      <Chip tone="danger" dot>
        {TEXT.rejected}
      </Chip>
    );
  }
  return null;
}

// "Hill Events invited you to a food stall" (V14): the newest invitation, with See invitation and Decline.
function InvitationBanner({ row }: { row: VendorStallEvent }) {
  const invitation = row.myInvitation!;
  return (
    <>
      <div className={styles.banner} role="note">
        <span className={styles.bannerDot} aria-hidden="true" />
        <span className={styles.bannerText}>
          <span className={ui.rowTitle}>{TEXT.invitedYou(row.organiser.name, invitation.type)}</span>
          <span className={styles.bannerDetail}>{TEXT.invitedLine(row.event.title, eventDay(row), invitation.feeLkr)}</span>
        </span>
      </div>
      <div className={styles.bannerButtons}>
        <Link href={page({ tab: "invitations", invitation: invitation.id })} className={`${shell.button} ${shell.buttonPrimary}`}>
          {TEXT.seeInvitation}
        </Link>
        <form action={declineInvitation.bind(null, row.event.id, invitation.id)}>
          <button type="submit" className={shell.button}>
            {TEXT.decline}
          </button>
        </form>
      </div>
    </>
  );
}

// One event taking stall applications (V14): its picture, organiser and day, the stall types,
// the fee, closing day and stalls left, the vendor's state and two 32px buttons.
function SlotCard({ row, now }: { row: VendorStallEvent; now: Date }) {
  const { event } = row;
  const mineType = row.myStall?.type ?? row.myApplication?.type ?? row.myInvitation?.type;
  const slots = liveSlots(row.slots);
  const own = mineType ? row.slots.find((s) => s.type === mineType) : undefined;
  const fees = [...new Set(slots.map((s) => s.feeLkr))];
  const fee = own?.feeLkr ?? row.myInvitation?.feeLkr ?? Math.min(...fees);
  const closes = slots.map((s) => s.closesOn).sort()[0] ?? "";
  const left = row.slots.reduce((sum, s) => sum + slotsLeft(s), 0);
  const open = applicationsOpen(event, row.slots, now);
  const free = open && !row.myStall && !row.myApplication && !row.myInvitation;
  const viewEvent = (
    <Link href={routes.vendorArea.event(event.id)} className={ui.rowButton} aria-label={TEXT.viewEventOf(event.title)}>
      {TEXT.viewEvent}
    </Link>
  );
  const hasTag = Boolean(row.myStall || row.myInvitation || row.myApplication);

  return (
    <article className={styles.slotCard}>
      <span className={styles.slotThumbWrap}>
        <Thumb size={96} radius={10} />
      </span>
      <div className={styles.slotText}>
        <h2 className={styles.slotTitle}>
          <Link href={routes.vendorArea.event(event.id)}>{event.title}</Link>
        </h2>
        <p className={styles.slotSub}>{[row.organiser.name, eventDay(row)].filter(Boolean).join(" · ")}</p>
        <ul className={styles.slotChips}>
          {row.slots.map((s) => (
            <li key={s.type} className={`${ui.searchChip} ${styles.pillGrey}`}>
              {s.type}
            </li>
          ))}
        </ul>
        <p className={styles.slotFacts}>
          <span>
            {own || row.myInvitation || fees.length === 1 ? TEXT.fee : TEXT.feeFrom} <b>{lkr(fee)}</b>
          </span>
          {closes && (
            <span>
              {open ? TEXT.applyBy : TEXT.closedOn} <b>{dayLabel(closes)}</b>
            </span>
          )}
          <span>{TEXT.left(left)}</span>
        </p>
      </div>
      <span className={styles.slotTag}>{hasTag ? <StateTag row={row} /> : !open ? <Chip tone="neutral">{TEXT.closed}</Chip> : null}</span>
      <div className={styles.slotButtons}>
        {row.myStall ? (
          <Link href={routes.vendorArea.listingFor(event.id)} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
            {TEXT.myListing}
          </Link>
        ) : row.myInvitation ? (
          <Link href={page({ tab: "invitations", invitation: row.myInvitation.id })} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
            {TEXT.seeInvitation}
          </Link>
        ) : row.myApplication ? (
          <Link href={page({ tab: "applications" })} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
            {TEXT.seeStatus}
          </Link>
        ) : free ? (
          <Link
            href={page({ dialog: "apply", event: event.id })}
            scroll={false}
            className={`${ui.rowButton} ${ui.rowButtonPrimary}`}
            aria-label={TEXT.applyAt(event.title)}
          >
            {TEXT.apply}
          </Link>
        ) : null}
        {viewEvent}
      </div>
    </article>
  );
}

// Pending first, then stalls, then rejected; the newest first inside each.
function sortApplications(rows: VendorStallEvent[]): VendorStallEvent[] {
  const rank = (r: VendorStallEvent) => (r.myApplication ? 0 : r.myStall ? 1 : 2);
  return [...rows].sort((a, b) => rank(a) - rank(b) || (a.event.startsAt ?? "").localeCompare(b.event.startsAt ?? ""));
}

// One application on My applications (V75): pending (Withdraw), approved with or without a
// number, or rejected with the organiser's note.
function ApplicationCard({ row, now }: { row: VendorStallEvent; now: Date }) {
  const { event } = row;
  const detail = row.myApplication
    ? [row.myApplication.type.toLowerCase(), TEXT.sent(ago(row.myApplication.receivedAt, now))]
    : row.myStall
      ? [row.myStall.number ? TEXT.stallNo(row.myStall.number) : row.myStall.type.toLowerCase()]
      : [TEXT.rejectedOn(formatShortDate(row.myRejection!.rejectedAt))];
  const note = row.myRejection && !row.myStall && !row.myApplication ? row.myRejection.note || row.myRejection.reason : null;

  return (
    <article className={`${styles.slotCard} ${styles.appCard}`}>
      <span className={styles.slotThumbWrap}>
        <Thumb size={64} radius={10} />
      </span>
      <div className={styles.slotText}>
        <h2 className={styles.slotTitle}>
          <Link href={routes.vendorArea.event(event.id)}>{event.title}</Link>
        </h2>
        <p className={styles.slotSub}>{[row.organiser.name, eventDay(row), ...detail].filter(Boolean).join(" · ")}</p>
      </div>
      <span className={styles.slotTag}>
        <StateTag row={row} withRejected />
      </span>
      {note !== null ? (
        <p className={styles.appNote}>{`“${note}”`}</p>
      ) : (
        <div className={styles.slotButtons}>
          {row.myApplication ? (
            <form action={withdrawApplication.bind(null, event.id, row.myApplication.id)}>
              <button type="submit" className={ui.rowButton} aria-label={TEXT.withdrawFrom(event.title)}>
                {TEXT.withdraw}
              </button>
            </form>
          ) : row.myStall?.number ? (
            <>
              <Link href={routes.vendorArea.listingFor(event.id)} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
                {TEXT.myListing}
              </Link>
              {/* the venue map is its own slice (V81, O11) */}
              <MaybeLink className={ui.rowButton}>{TEXT.venueMap}</MaybeLink>
            </>
          ) : (
            <Link href={routes.vendorArea.event(event.id)} className={ui.rowButton} aria-label={TEXT.viewEventOf(event.title)}>
              {TEXT.viewEvent}
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

// "Stall fees" (V14) and "Fees" (V75): each stall the vendor has and where its fee stands. Paying
// in the app (V78) is a later slice, so "Pay" doesn't click yet. Figma's "Should" tag is a
// planning note and isn't drawn.
function FeesPanel({ rows, title, withText = false }: { rows: VendorStallEvent[]; title: string; withText?: boolean }) {
  const stalls = rows.filter((r) => r.myStall);
  return (
    <Panel title={title}>
      {stalls.length === 0 && <p className={styles.panelText}>{TEXT.noFees}</p>}
      {stalls.map((row) => {
        const stall = row.myStall!;
        const amount = lkr(row.slots.find((s) => s.type === stall.type)?.feeLkr ?? 0);
        const name = withText && stall.number ? `${row.event.title} · ${stall.number}` : row.event.title;
        return (
          <div key={row.event.id} className={`${ui.row} ${styles.row}`}>
            <span className={ui.rowText}>
              <span className={ui.rowTitle}>{name}</span>
              <span className={ui.muted}>
                {stall.fee === "paid"
                  ? TEXT.paidApp
                  : stall.fee === "paid-outside"
                    ? TEXT.paidOutside
                    : stall.number
                      ? TEXT.dueOn(amount, formatShortDate(`${stall.feeDue || colomboDay(new Date())}T12:00:00+05:30`))
                      : TEXT.dueNumbered(amount)}
              </span>
            </span>
            {stall.fee !== "due" ? (
              <Chip tone="good" dot>
                {TEXT.paid}
              </Chip>
            ) : stall.number ? (
              <MaybeLink className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>{TEXT.pay}</MaybeLink>
            ) : (
              <Chip tone="neutral">{TEXT.notDue}</Chip>
            )}
          </div>
        );
      })}
      {withText && <p className={styles.panelText}>{TEXT.feesText}</p>}
    </Panel>
  );
}

// ---------- The invitation (V76) ----------

const INVITE_TEXT = {
  title: (organiser: string) => `${organiser} invited you to a stall`,
  offer: "The offer",
  stallType: "Stall type",
  fee: "Fee",
  feeDue: (amount: string, day: string) => (day ? `${amount} · due ${day}` : amount),
  setup: "Setup",
  power: "Power",
  crowd: "Expected crowd",
  message: "Their message",
  accept: "Accept invitation",
  decline: "Decline",
  ask: "Ask a question",
  note: "Accepting counts as approval. You can then pay the fee in the app or outside it.",
  full: "The organiser's slots for this stall type are full now, so this invitation can't be accepted.",
  calendar: "Your calendar",
  alsoBooked: (title: string) => `Also booked: ${title}`,
  sameDay: "Same day",
  free: "Nothing else booked that day",
} as const;

// The invitation itself (V76): what the organiser offers, their message, Accept, Decline and
// Ask a question, with "Check the organiser" and the vendor's other stalls that day beside it.
function InvitationView({ row, rows, error }: { row: VendorStallEvent; rows: VendorStallEvent[]; error?: string }) {
  const { event, organiser } = row;
  const invitation = row.myInvitation!;
  const slot = row.slots.find((s) => s.type === invitation.type);
  const fee = invitation.feeLkr ?? slot?.feeLkr;
  const day = event.startsAt ? colomboDay(event.startsAt) : "";
  const sameDay = rows.filter(
    (r) => r.event.id !== event.id && (r.myStall || r.myApplication) && r.event.startsAt && colomboDay(r.event.startsAt) === day,
  );
  const facts = [
    { label: INVITE_TEXT.stallType, value: invitation.type },
    { label: INVITE_TEXT.fee, value: fee !== undefined ? INVITE_TEXT.feeDue(lkr(fee), dayLabel(slot?.feeDue ?? "")) : "" },
    { label: INVITE_TEXT.setup, value: invitation.offer?.setup ?? "" },
    { label: INVITE_TEXT.power, value: invitation.offer?.power ?? "" },
    { label: INVITE_TEXT.crowd, value: invitation.offer?.crowd ?? "" },
  ].filter((f) => f.value);

  const aside = (
    <>
      <OrganiserPanel organiser={organiser} compact />
      {event.startsAt && (
        <Panel title={INVITE_TEXT.calendar}>
          {sameDay.length === 0 ? (
            <div className={`${ui.row} ${styles.row}`}>
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{formatDayMonth(event.startsAt)}</span>
                <span className={ui.muted}>{INVITE_TEXT.free}</span>
              </span>
            </div>
          ) : (
            sameDay.map((r) => (
              <div key={r.event.id} className={`${ui.row} ${styles.row}`}>
                <span className={ui.rowText}>
                  <span className={ui.rowTitle}>{formatDayMonth(event.startsAt!)}</span>
                  <span className={ui.muted}>{INVITE_TEXT.alsoBooked(r.event.title)}</span>
                </span>
                <span className={`${ui.chip} ${ui.chipDot} ${styles.pillBlue}`}>{INVITE_TEXT.sameDay}</span>
              </div>
            ))
          )}
        </Panel>
      )}
    </>
  );

  return (
    <Columns aside={aside}>
      <div className={styles.stack}>
        <BackLink href={routes.vendorArea.stalls} className={styles.back} />
        <div className={styles.inviteHead}>
          <h1 className={shell.pageTitle}>{INVITE_TEXT.title(organiser.name)}</h1>
          <p className={shell.lede}>{[event.title, eventDay(row), event.venueName].filter(Boolean).join(" · ")}</p>
        </div>
        <div className={styles.photo}>
          <Thumb size={744} height={200} shape="image" />
        </div>
        <section className={styles.card} aria-labelledby="offer-title">
          <h2 id="offer-title" className={styles.cardTitle}>
            {INVITE_TEXT.offer}
          </h2>
          <dl className={events.facts}>
            {facts.map((f) => (
              <div key={f.label} style={{ display: "contents" }}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>
        {invitation.message && (
          <section className={styles.card} aria-labelledby="message-title">
            <h2 id="message-title" className={styles.cardTitle}>
              {INVITE_TEXT.message}
            </h2>
            <p className={styles.text}>{invitation.message}</p>
          </section>
        )}
        {error === "full" && (
          <p className={forms.alert} role="alert">
            {INVITE_TEXT.full}
          </p>
        )}
        <div className={styles.inviteButtons}>
          <form action={acceptInvitation.bind(null, event.id, invitation.id)}>
            <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
              {INVITE_TEXT.accept}
            </button>
          </form>
          <form action={declineInvitation.bind(null, event.id, invitation.id)}>
            <button type="submit" className={`${forms.bigButton} ${forms.bigButtonDanger}`}>
              {INVITE_TEXT.decline}
            </button>
          </form>
          <Link href={`${routes.vendorArea.event(event.id)}?tab=qa`} className={forms.bigButton}>
            {INVITE_TEXT.ask}
          </Link>
        </div>
        <p className={styles.footnote}>{INVITE_TEXT.note}</p>
      </div>
    </Columns>
  );
}

// ---------- Dialogs (V74, V83) ----------

const DIALOG_TEXT = {
  close: "Close",
  applyTitle: "Apply for a stall",
  fee: "Fee",
  afterApproval: "paid after approval",
  applyBy: "Apply by",
  left: "Slots left",
  stallType: "Stall type",
  sell: "What you will sell",
  sellPlaceholder: "Kottu, isso wade, cold drinks. Halal kitchen, gas cookers only.",
  rules: "I have read the event rules",
  cancel: "Cancel",
  send: "Send application",
  errors: {
    closed: "This event isn't taking your application: its slots are closed or full, or you already have a stall or application there.",
    type: "Pick a stall type that still has slots.",
    sell: "Say what you will sell, in 3 to 500 characters.",
    rules: "Tick the box to say you have read the event's rules.",
  } as Record<string, string>,
  reportTitle: "Paid but no stall?",
  reportSubtitle: "An admin looks at the payment and the stall records",
  which: "Which event",
  paidLine: (amount: string, paidOn: string, rejectedOn: string) => `Fee ${amount} paid ${paidOn} · application rejected ${rejectedOn}`,
  happened: "What happened",
  happenedPlaceholder: "I paid the fee before they rejected me and have not had a refund.",
  receipt: (r: string) => `Receipt ${r}`,
  attach: "+ Attach",
  sendAdmin: "Send to an admin",
  nothing: "None of your stall fees is waiting for a stall: there's nothing to report. Fees you paid on a rejected application show up here.",
  reportErrors: {
    record: "Pick the event the fee was for.",
    text: "Say what happened, in 10 to 1,000 characters.",
  } as Record<string, string>,
} as const;

// "Apply for a stall" (V74): the fee, closing day and stalls left, the stall type, what you'll
// sell and the event's rules. Opened from Apply on a card (V14) or on the event page (V07).
function ApplyDialog({ rows, eventId, type, error }: { rows: VendorStallEvent[]; eventId?: string; type?: string; error?: string }) {
  const row = rows.find((r) => r.event.id === eventId);
  if (!row) return null;
  const open = row.slots.filter((s) => isOpen(s));
  const picked = open.find((s) => s.type === type) ?? open[0];
  const fees = [...new Set(open.map((s) => s.feeLkr))];
  // one fee for every type, or each type's own
  const fee = fees.length <= 1 ? lkr(fees[0] ?? 0) : open.map((s) => `${lkr(s.feeLkr)} ${s.type.toLowerCase()}`).join(" · ");
  const closes = open.map((s) => s.closesOn).sort()[0] ?? "";
  const rules = [...new Set(open.map((s) => s.rules).filter(Boolean))].join(" · ");
  const close = routes.vendorArea.stalls;

  return (
    <Dialog
      title={DIALOG_TEXT.applyTitle}
      subtitle={[row.event.title, row.organiser.name, eventDay(row)].filter(Boolean).join(" · ")}
      closeHref={close}
      closeLabel={DIALOG_TEXT.close}
      narrow
    >
      <form action={applyForStall.bind(null, row.event.id)} className={tables.dialogForm}>
        {error && DIALOG_TEXT.errors[error] && (
          <p className={forms.alert} role="alert">
            {DIALOG_TEXT.errors[error]}
          </p>
        )}
        <dl className={events.facts}>
          <dt>{DIALOG_TEXT.fee}</dt>
          <dd>{`${fee} · ${DIALOG_TEXT.afterApproval}`}</dd>
          <dt>{DIALOG_TEXT.applyBy}</dt>
          <dd>{dayLabel(closes) || "–"}</dd>
          <dt>{DIALOG_TEXT.left}</dt>
          <dd>{open.reduce((sum, s) => sum + slotsLeft(s), 0)}</dd>
        </dl>
        <p id="type-title" className={styles.dialogHeading}>
          {DIALOG_TEXT.stallType}
        </p>
        <div className={styles.typePicker} role="radiogroup" aria-labelledby="type-title">
          {open.map((s) => (
            <label key={s.type} className={`${ui.searchChip} ${styles.typeChip}`}>
              <input type="radio" name="type" value={s.type} defaultChecked={s.type === picked?.type} required />
              {s.type}
            </label>
          ))}
        </div>
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG_TEXT.sell}</span>
          <textarea
            name="sell"
            rows={3}
            required
            minLength={3}
            maxLength={500}
            placeholder={DIALOG_TEXT.sellPlaceholder}
            aria-invalid={error === "sell" ? true : undefined}
            className={`${forms.input} ${styles.dialogBox}`}
          />
        </label>
        {rules && (
          <label className={styles.check}>
            <input type="checkbox" name="rules" required />
            <span className={styles.checkText}>
              {DIALOG_TEXT.rules}
              <span className={`${ui.muted} ${styles.checkRules}`}>{rules}</span>
            </span>
          </label>
        )}
        <div className={tables.dialogActions}>
          <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {DIALOG_TEXT.cancel}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {DIALOG_TEXT.send}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// "Paid but no stall?" (V83): a fee the vendor paid on an application that was then rejected,
// what happened, and the receipt. Attaching files arrives with uploads (EN-03 storage).
function ReportDialog({ rows, error }: { rows: VendorStallEvent[]; error?: string }) {
  const candidates = rows.filter((r) => r.myRejection?.feePaid && !r.myStall);
  const close = routes.vendorArea.stalls;
  const one = candidates.length === 1;

  return (
    <Dialog title={DIALOG_TEXT.reportTitle} subtitle={DIALOG_TEXT.reportSubtitle} closeHref={close} closeLabel={DIALOG_TEXT.close} narrow>
      {candidates.length === 0 ? (
        <>
          <p className={styles.panelText}>{DIALOG_TEXT.nothing}</p>
          <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {DIALOG_TEXT.close}
          </Link>
        </>
      ) : (
        <form action={reportPaidNoStall} className={tables.dialogForm}>
          {error && DIALOG_TEXT.reportErrors[error] && (
            <p className={forms.alert} role="alert">
              {DIALOG_TEXT.reportErrors[error]}
            </p>
          )}
          <div className={ui.rows} role={one ? undefined : "radiogroup"} aria-label={one ? undefined : DIALOG_TEXT.which}>
            {candidates.map((r, i) => {
              const rejection = r.myRejection!;
              const paid = rejection.feePaid!;
              const value = `${r.event.id}|${rejection.id}`;
              return (
                <label key={value} className={`${ui.row} ${styles.reportRow}`}>
                  {one ? (
                    <input type="hidden" name="record" value={value} />
                  ) : (
                    <input type="radio" name="record" value={value} defaultChecked={i === 0} required />
                  )}
                  <Thumb size={36} radius={8} />
                  <span className={ui.rowText}>
                    <span className={ui.rowTitle}>{`${r.event.title} · ${r.organiser.name}`}</span>
                    <span className={ui.muted}>
                      {DIALOG_TEXT.paidLine(lkr(paid.amountLkr), formatShortDate(paid.at), formatShortDate(rejection.rejectedAt))}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <label className={forms.field}>
            <span className={forms.label}>{DIALOG_TEXT.happened}</span>
            <textarea
              name="text"
              rows={3}
              required
              minLength={10}
              maxLength={1000}
              placeholder={DIALOG_TEXT.happenedPlaceholder}
              aria-invalid={error === "text" ? true : undefined}
              className={`${forms.input} ${styles.dialogBox}`}
            />
          </label>
          <div className={styles.chips}>
            {candidates.length === 1 && (
              <span className={`${ui.searchChip} ${styles.pillBlue}`}>{DIALOG_TEXT.receipt(candidates[0].myRejection!.feePaid!.receipt)}</span>
            )}
            <MaybeLink className={`${ui.searchChip} ${styles.pillGrey}`}>{DIALOG_TEXT.attach}</MaybeLink>
          </div>
          <div className={tables.dialogActions}>
            <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
              {DIALOG_TEXT.cancel}
            </Link>
            <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
              {DIALOG_TEXT.sendAdmin}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
