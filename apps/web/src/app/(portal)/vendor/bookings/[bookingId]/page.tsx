import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import shell from "@/components/portal/PortalShell.module.css";
import Thumb from "@/components/portal/Thumb";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import ui from "@/components/portal/ui.module.css";
import BriefDialog from "@/components/portal/vendor/BriefDialog";
import styles from "@/components/portal/vendor/Work.module.css";
import { Banner, Card, Facts, NotePanel, PanelRow, Row, Tag, Tick, WorkHead } from "@/components/portal/vendor/WorkBits";
import { dateAndTimes, day, lkr, lower, message, partTitle, shortDay, stampShort } from "@/components/portal/vendor/workText";
import { requireRole } from "@/lib/auth/session";
import { LATE_DAYS, bookingRef, cancelOutcome, dayIso, paymentStates, type PartState } from "@/lib/bookings";
import { getMyHireProvider, getMyRequest, listMyPaymentRecords, type ProviderRequest } from "@/lib/data/portal";
import { colomboDay, daysFrom, formatDayMonth, formatShortDate, formatTime } from "@/lib/format";
import { agreedPrice } from "@/lib/provider-work";
import { routes } from "@/lib/routes";
import { answerTerms, cancelBooking, markReceived, reportProblem, sendReminder, withdrawTerms } from "../../work-actions";

export const metadata: Metadata = { title: "Booking" };

const TEXT = {
  lede: (organiser: string, booked: string, ref: string) => `${organiser} · booked ${booked} · ref ${ref}`,
  ledeDay: (organiser: string, date: string, ref: string) => `${organiser} · ${date} · ref ${ref}`,
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  changeProposed: "Change proposed",
  overdueTag: (label: string) => `${label} overdue`,
  agreed: "Agreed",
  service: "Service",
  dateTimes: "Date and times",
  venue: "Venue",
  price: "Price",
  paymentTerms: "Payment terms",
  payments: "Payments",
  money: "Money",
  dueOnConfirm: "due on confirm",
  due: (date: string) => `due ${date}`,
  receivedOn: (on: string) => `Received ${on}`,
  receipt: "Receipt",
  dueTag: "Due",
  overdue: "Overdue",
  upcoming: "Upcoming",
  markReceived: "Mark received",
  markReceivedOf: (label: string) => `Mark ${label.toLowerCase()} received`,
  cancellationTerms: "Cancellation terms",
  cancellationText: "Organiser cancels within 7 days of the event: you keep the deposit. You cancel: full refund of anything paid.",
  lateNote: `If you cancel within ${LATE_DAYS} days of the event, it shows on your profile as a late cancellation.`,
  changeTerms: "Change terms",
  messageOrganiser: "Message organiser",
  report: "Report a problem",
  cancelBooking: "Cancel booking",
  openBrief: "Open the brief",
  // timeline (F13)
  timeline: "Timeline",
  requestReceived: "Request received",
  quoteSent: "Quote sent",
  youAccepted: "You accepted",
  quoteChosen: "Your quote chosen",
  partReceived: (label: string) => `${label} received`,
  next: "Next",
  dueOn: (date: string) => `Due ${date}`,
  eventDay: "Event day",
  marksCompleted: "Organiser marks completed",
  thenReviews: "Then reviews open for both sides",
  done: "Done",
  organiser: "Organiser",
  organiserLine: (rating: number | null, past: number) => [rating !== null && `★ ${rating}`, `${past} past events`].filter(Boolean).join(" · "),
  openChat: "Open chat",
  // sent notes
  reportSent: "Report sent",
  reportSentText: "An admin looks at it with this booking's whole history and gets back to you.",
  reminderSent: "Reminder sent",
  reminderSentText: (name: string) => `We reminded ${name} about the payment.`,
  saveError: "That didn't save. Saving needs the backend (EN-03), which isn't connected yet.",
  // F64
  youCancelled: (on: string) => `You cancelled this booking on ${on}`,
  theyCancelled: (name: string, on: string) => `${name} cancelled this booking on ${on}`,
  cancelReason: (reason: string, name: string, you: boolean) => `Reason: ${lower(reason)}${you ? ` · ${name} has been told` : ""}`,
  refunded: (label: string) => `${label} refunded`,
  refundedTag: "Refunded",
  toThem: (amount: number, name: string, on: string) => `${lkr(amount)} · to ${name} · ${on}`,
  noLongerDue: (amount: number) => `${lkr(amount)} · no longer due`,
  kept: (amount: number) => `${lkr(amount)} · yours under the terms`,
  onRecord: "On your record",
  lateCancellation: "Late cancellation",
  noLate: "No late cancellation",
  cancelledDays: (n: number) => (n <= 0 ? "Cancelled on the day of the event" : `Cancelled ${n} ${n === 1 ? "day" : "days"} before the event`),
  insideNote: `Inside ${LATE_DAYS} days it would show on your profile.`,
  shownNote: "It shows on your profile.",
  reopen: "The organiser can reopen the job",
  reopenText: (name: string) => `${name} may post it as a job post for other providers.`,
  // F66
  waitingTerms: (name: string) => `Waiting for ${name} to accept your new terms`,
  sentTerms: (when: string) => `Sent ${when} · the current terms stay until they accept`,
  withdraw: "Withdraw",
  proposedChange: "Proposed change",
  arrow: (from: string, to: string) => `${from} → ${to}`,
  newTag: "New",
  ifDecline: "What if they decline?",
  ifDeclineText: "The booking carries on with the current terms. You can talk it through in chat.",
  // F67
  wantsChange: (name: string) => `${name} wants to change the terms`,
  movedTo: (date: string) => `The event moved to ${date}. Nothing changes unless you accept.`,
  nothingChanges: "Nothing changes unless you accept.",
  theirProposal: "Their proposal",
  date: "Date",
  changed: "Changed",
  same: "Same",
  dueSuffix: (label: string) => `${label} due`,
  theirNote: "Their note:",
  areYouFree: (date: string) => `Are you free on ${date}?`,
  fromCalendar: "From your availability calendar.",
  free: "Free",
  busy: "Busy",
  acceptTerms: "Accept new terms",
  decline: "Decline",
  chatFirst: "Chat first",
  ifYouDecline: "If you decline",
  ifYouDeclineText: (date: string) => `The booking stays on ${date}. If the event cannot happen that day, either side can cancel under the cancellation terms.`,
  // F69
  markedCompleted: (name: string) => `${name} marked this booking completed`,
  reviewsOpen: (on: string, until: string) => `${on} · reviews are open for both sides until ${until}`,
  writeReview: "Write your review ›",
  reviewOrganiser: (name: string) => `Review ${name}`,
  bookAgain: "Book again? Message them",
  theirReview: "Their review of you",
  theirReviewText: (name: string, days: number) =>
    days > 0 ? `${name} has ${days} ${days === 1 ? "day" : "days"} left to review you. You will see it once they post it.` : `Reviews for this booking have closed.`,
  paidInFull: "Paid in full",
  paidSoFar: "Paid so far",
  onTime: "on time",
  // F73
  overdueTitle: (label: string, days: number) => `The ${label.toLowerCase()} is ${days} ${days === 1 ? "day" : "days"} overdue`,
  overdueText: (amount: number, on: string, name: string, reminded: boolean) => `${lkr(amount)} was due ${on}. ${reminded ? `We reminded ${name} today.` : `We remind ${name} for you.`}`,
  sendReminder: "Send a reminder",
  yourOptions: "Your options",
  optionsText: "You can cancel under the booking's terms if the deposit is not paid. It will not count as a late cancellation.",
  // dialogs
  close: "Close",
  cancelTitle: "Cancel this booking?",
  daysAway: (n: number) => (n <= 0 ? "today" : `${n} ${n === 1 ? "day" : "days"} away`),
  reason: "Reason",
  cancelReasons: [
    ["illness", "Illness or emergency"],
    ["double", "Double booked"],
    ["brief", "The organiser changed the brief"],
    ["other", "Other"],
  ] as const,
  noteTo: (name: string) => `Note to ${name}`,
  cancelPlaceholder: "I am in hospital with dengue and cannot shoot. So sorry for the short notice.",
  whatHappens: "What happens, by the booking terms",
  refundTo: "Refund to them",
  refundAll: (amount: number) => (amount > 0 ? `${lkr(amount)} paid so far, in full` : "Nothing was paid"),
  yourProfile: "Your profile",
  late: `Late cancellation (within ${LATE_DAYS} days)`,
  notLate: `No late cancellation (more than ${LATE_DAYS} days out)`,
  calendar: "Calendar",
  setFree: (date: string) => `${date} set free again`,
  keep: "Keep booking",
  reasonError: "Pick a reason.",
  noteError: "Keep the note under 1,000 characters.",
  receivedTitle: "Mark this instalment received?",
  amount: "Amount",
  dueLabel: "Due",
  receivedOnLabel: "Received on",
  how: "How",
  ways: [
    ["bank", "Bank transfer"],
    ["cash", "Cash"],
    ["card", "Card"],
  ] as const,
  reference: "Reference (optional)",
  receivedNote: "Only mark it when the money is in your account. A receipt goes to both sides.",
  cancel: "Cancel",
  receivedErrors: { on: "Pick the day the money came in (not a future day).", how: "Pick how it was paid.", reference: "Keep the reference under 60 characters." } as Record<string, string>,
  reportTitle: "Report a problem",
  reportSubtitle: (event: string) => `${event} · an admin sees the full booking history`,
  problems: [
    ["payment", "Payment not received"],
    ["changed", "The organiser changed the job"],
    ["safety", "Safety or conduct"],
    ["else", "Something else"],
  ] as const,
  whatHappened: "What happened",
  reportPlaceholder: "The deposit was due on 2 Nov and has not arrived. They stopped replying in chat.",
  attach: "+ Attach",
  sendReport: "Send report",
  reportErrors: { reason: "Pick what the problem is.", text: "Say what happened, in 10 to 1,000 characters." } as Record<string, string>,
} as const;

type Props = {
  params: Promise<{ bookingId: string }>;
  searchParams: Promise<{ dialog?: string; part?: string; error?: string; sent?: string }>;
};

// One booking as the vendor or freelancer sees it (Figma F13; V12): what was agreed, the payments
// with Mark received (F68), the cancellation terms and the timeline. Its states: cancelled (F64),
// your new terms waiting (F66), the organiser's new terms to answer (F67), completed (F69) and an
// instalment overdue (F73). ?dialog= opens cancel (F63), received (F68), report (F72) or the brief (F56).
export default async function BookingRecordPage({ params, searchParams }: Props) {
  const session = await requireRole("vendor", "freelancer");
  const { bookingId } = await params;
  const query = await searchParams;
  const [item, me, records] = await Promise.all([getMyRequest(session, bookingId), getMyHireProvider(session), listMyPaymentRecords(session)]);
  if (!item || !me || (item.request.status !== "accepted" && item.request.status !== "cancelled")) notFound();
  const { request, event, organiser } = item;
  const now = new Date();
  const states = paymentStates(request, records, now);
  const base = routes.vendorArea.booking(request.id);
  const ref = bookingRef(request.id);
  const title = [event.title, lower(request.brief.service)].filter(Boolean).join(" · ");
  const service = [request.brief.service, request.brief.deliverables && lower(request.brief.deliverables)].filter(Boolean).join(", ");
  const agreed = (
    <Card title={TEXT.agreed}>
      <Facts
        rows={[
          [TEXT.service, service],
          [TEXT.dateTimes, dateAndTimes(request)],
          [TEXT.venue, <Link key="venue" href={routes.vendorArea.event(event.id)} className={styles.factLink}>{request.location || event.venueName}</Link>],
          [TEXT.price, lkr(agreedPrice(request))],
        ]}
      />
    </Card>
  );
  const sentNote =
    query.sent === "report" ? (
      <Banner tone="good" title={TEXT.reportSent} detail={TEXT.reportSentText} />
    ) : query.sent === "reminder" ? (
      <Banner tone="info" title={TEXT.reminderSent} detail={TEXT.reminderSentText(organiser.name)} />
    ) : query.error === "save" ? (
      <p className={forms.alert} role="alert">
        {TEXT.saveError}
      </p>
    ) : null;
  const dialogs = (
    <>
      {query.dialog === "cancel" && request.status === "accepted" && !request.completedAt && (
        <CancelDialog item={item} states={states} close={base} error={query.error} />
      )}
      {query.dialog === "received" && request.status === "accepted" && (
        <ReceivedDialog item={item} part={states[Number(query.part)]} close={base} error={query.error} />
      )}
      {query.dialog === "report" && <ReportDialog item={item} close={base} error={query.error} />}
      {query.dialog === "brief" && <BriefDialog request={request} event={event} organiser={organiser} close={base} />}
    </>
  );

  // ---------- F64: cancelled ----------
  if (request.status === "cancelled") {
    const you = request.cancelledBy === "provider";
    const at = request.cancelledAt ?? request.sentAt;
    const daysBefore = daysFrom(new Date(at), dayIso(request.date));
    const late = daysBefore < LATE_DAYS;
    const aside = (
      <>
        {you && (
          <Panel title={TEXT.onRecord}>
            <PanelRow title={late ? TEXT.lateCancellation : TEXT.noLate} sub={TEXT.cancelledDays(daysBefore)} />
            <p className={styles.panelText}>{late ? TEXT.shownNote : TEXT.insideNote}</p>
          </Panel>
        )}
        <NotePanel title={TEXT.reopen} text={TEXT.reopenText(organiser.name)} />
      </>
    );
    return (
      <>
        <Columns aside={aside}>
          <div className={styles.form}>
            <WorkHead back={routes.vendorArea.bookings} title={title} lede={TEXT.lede(organiser.name, formatShortDate(request.answeredAt ?? request.sentAt), ref)} tag={<Tag tone="danger">{TEXT.cancelled}</Tag>} />
            <Banner
              tone="warn"
              title={you ? TEXT.youCancelled(formatDayMonth(at)) : TEXT.theyCancelled(organiser.name, formatDayMonth(at))}
              detail={request.cancelReason ? TEXT.cancelReason(request.cancelReason, organiser.name, you) : undefined}
            />
            {agreed}
            <Card title={TEXT.money}>
              <div className={styles.rows}>
                {states.map((s) =>
                  s.refunded ? (
                    <Row
                      key={s.index}
                      title={TEXT.refunded(s.label)}
                      sub={TEXT.toThem(s.amountLkr, organiser.name, formatShortDate(s.refunded.at))}
                      end={
                        <>
                          <Tag tone="blue">{TEXT.refundedTag}</Tag>
                          <MaybeLink className={`${ui.rowButton} ${styles.whiteButton}`}>{TEXT.receipt}</MaybeLink>
                        </>
                      }
                    />
                  ) : (
                    <Row
                      key={s.index}
                      title={s.label}
                      sub={s.state === "paid" ? TEXT.kept(s.amountLkr) : TEXT.noLongerDue(s.amountLkr)}
                      end={<Tag tone="plain">{s.state === "paid" ? TEXT.receivedOn(formatShortDate(s.paid!.at)) : TEXT.cancelled}</Tag>}
                    />
                  ),
                )}
              </div>
            </Card>
            <MaybeLink className={shell.button + " " + styles.wide}>{message(organiser)}</MaybeLink>
          </div>
        </Columns>
        {dialogs}
      </>
    );
  }

  const terms = request.proposedTerms;

  // ---------- F66: your new terms, waiting ----------
  if (terms?.by === "provider") {
    const changes: [string, string][] = [];
    if (terms.priceLkr !== agreedPrice(request)) changes.push([TEXT.price, TEXT.arrow(lkr(agreedPrice(request)), lkr(terms.priceLkr))]);
    terms.payments.forEach((p, i) => {
      const was = request.payments[i];
      if (!was || was.amountLkr !== p.amountLkr || was.due !== p.due) {
        changes.push([p.label, [TEXT.arrow(lkr(was?.amountLkr ?? 0), lkr(p.amountLkr)), p.due && day(p.due)].filter(Boolean).join(" · ")]);
      }
    });
    if (terms.cancellation) changes.push([TEXT.cancellationTerms, terms.cancellation]);
    return (
      <>
        <Columns
          aside={
            <Panel title={TEXT.ifDecline}>
              <p className={styles.panelText}>{TEXT.ifDeclineText}</p>
              <MaybeLink className={ui.wideButton}>{TEXT.openChat}</MaybeLink>
            </Panel>
          }
        >
          <div className={styles.form}>
            <WorkHead back={routes.vendorArea.bookings} title={title} lede={TEXT.lede(organiser.name, formatShortDate(request.answeredAt ?? request.sentAt), ref)} tag={<Tag tone="warn">{TEXT.changeProposed}</Tag>} />
            {sentNote}
            <Banner
              tone="info"
              title={TEXT.waitingTerms(organiser.name)}
              detail={TEXT.sentTerms(`${formatDayMonth(terms.sentAt)}, ${formatTime(terms.sentAt)}`)}
              action={
                <form action={withdrawTerms.bind(null, request.id)}>
                  <button type="submit" className={styles.bannerLink}>
                    {TEXT.withdraw}
                  </button>
                </form>
              }
            />
            <Card title={TEXT.proposedChange}>
              <div className={styles.rows}>
                {changes.map(([label, line]) => (
                  <Row key={label} title={label} sub={line} end={<Tag tone="blue">{TEXT.newTag}</Tag>} />
                ))}
              </div>
            </Card>
            {agreed}
          </div>
        </Columns>
        {dialogs}
      </>
    );
  }

  // ---------- F67: the organiser's new terms ----------
  if (terms) {
    const newDate = terms.date && terms.date !== request.date ? terms.date : null;
    const rows: { label: string; line: string; changed: boolean }[] = [
      { label: TEXT.date, line: newDate ? TEXT.arrow(day(request.date), day(newDate)) : day(request.date), changed: Boolean(newDate) },
      ...terms.payments.flatMap((p, i) => {
        const was = request.payments[i];
        if (!was || (was.due === p.due && was.amountLkr === p.amountLkr)) return [];
        const label = was.due !== p.due ? TEXT.dueSuffix(p.label) : p.label;
        const line = was.due !== p.due ? TEXT.arrow(day(was.due) || "on accept", day(p.due) || "on accept") : TEXT.arrow(lkr(was.amountLkr), lkr(p.amountLkr));
        return [{ label, line, changed: true }];
      }),
      {
        label: TEXT.price,
        line: terms.priceLkr !== agreedPrice(request) ? TEXT.arrow(lkr(agreedPrice(request)), lkr(terms.priceLkr)) : lkr(terms.priceLkr),
        changed: terms.priceLkr !== agreedPrice(request),
      },
    ];
    const checkDay = newDate ?? request.date;
    const busy = me.bookedDates.includes(checkDay) && checkDay !== request.date;
    return (
      <>
        <Columns aside={<Panel title={TEXT.ifYouDecline}><p className={styles.panelText}>{TEXT.ifYouDeclineText(day(request.date))}</p></Panel>}>
          <div className={styles.form}>
            <WorkHead back={routes.vendorArea.bookings} title={title} lede={`${organiser.name} · ref ${ref}`} tag={<Tag tone="warn">{TEXT.changeProposed}</Tag>} />
            {sentNote}
            <Banner tone="warn" title={TEXT.wantsChange(organiser.name)} detail={newDate ? TEXT.movedTo(day(newDate)) : TEXT.nothingChanges} />
            <Card title={TEXT.theirProposal}>
              <div className={styles.rows}>
                {rows.map((r) => (
                  <Row key={r.label} title={r.label} sub={r.line} end={r.changed ? <Tag tone="warn">{TEXT.changed}</Tag> : <Tag tone="plain">{TEXT.same}</Tag>} />
                ))}
              </div>
              {terms.note && (
                <p className={styles.text}>
                  <b>{TEXT.theirNote}</b> {terms.note}
                </p>
              )}
            </Card>
            {newDate && (
              <Card title={TEXT.areYouFree(day(newDate))} tag={busy ? <Tag tone="danger">{TEXT.busy}</Tag> : <Tag tone="good">{TEXT.free}</Tag>} tint>
                <p className={styles.textMuted}>{TEXT.fromCalendar}</p>
              </Card>
            )}
            <div className={styles.actions}>
              <form action={answerTerms.bind(null, request.id, true)}>
                <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
                  {TEXT.acceptTerms}
                </button>
              </form>
              <form action={answerTerms.bind(null, request.id, false)}>
                <button type="submit" className={`${forms.bigButton} ${styles.danger}`}>
                  {TEXT.decline}
                </button>
              </form>
              <MaybeLink className={forms.bigButton}>{TEXT.chatFirst}</MaybeLink>
            </div>
          </div>
        </Columns>
        {dialogs}
      </>
    );
  }

  // ---------- F69: completed ----------
  if (request.completedAt) {
    const until = new Date(Date.parse(dayIso(request.date)) + 14 * 86_400_000).toISOString();
    const left = daysFrom(now, until);
    const paid = states.filter((s) => s.state === "paid").reduce((n, s) => n + s.amountLkr, 0);
    const all = states.every((s) => s.state === "paid");
    const onTime = states.every((s) => !s.paid || !s.due || colomboDay(s.paid.at) <= s.due);
    const aside = (
      <>
        <Panel title={TEXT.theirReview}>
          <p className={styles.panelText}>{TEXT.theirReviewText(organiser.name, left)}</p>
        </Panel>
        <Panel title={all ? TEXT.paidInFull : TEXT.paidSoFar}>
          <p className={styles.deadline}>{lkr(paid)}</p>
          {all && onTime && <p className={styles.rowSub}>{TEXT.onTime}</p>}
        </Panel>
      </>
    );
    return (
      <>
        <Columns aside={aside}>
          <div className={styles.form}>
            <WorkHead back={`${routes.vendorArea.bookings}?tab=completed`} title={title} lede={TEXT.ledeDay(organiser.name, day(request.date), ref)} tag={<Tag tone="good">{TEXT.completed}</Tag>} />
            {sentNote}
            <Banner
              tone="good"
              title={TEXT.markedCompleted(organiser.name)}
              detail={TEXT.reviewsOpen(formatDayMonth(request.completedAt), formatDayMonth(until))}
              action={<MaybeLink className={styles.bannerLink}>{TEXT.writeReview}</MaybeLink>}
            />
            <Card title={TEXT.agreed}>
              <Facts rows={[[TEXT.service, service], [TEXT.price, lkr(agreedPrice(request))]]} />
            </Card>
            <PaymentsCard title={TEXT.payments} states={states} total={agreedPrice(request)} base={base} />
            <div className={styles.actions}>
              {/* reviewing an organiser is its own slice (F20) */}
              <MaybeLink className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>{TEXT.reviewOrganiser(organiser.name)}</MaybeLink>
              <MaybeLink className={forms.bigButton}>{TEXT.bookAgain}</MaybeLink>
            </div>
          </div>
        </Columns>
        {dialogs}
      </>
    );
  }

  // ---------- F73: an instalment overdue ----------
  const late = states.find((s) => s.state === "overdue");
  if (late) {
    const days = -(late.daysLeft ?? 0);
    const remindedToday = (request.remindedAt ?? []).some((at) => colomboDay(at) === colomboDay(now));
    const aside = (
      <Panel title={TEXT.yourOptions}>
        <p className={styles.panelText}>{TEXT.optionsText}</p>
        <Link href={`${base}?dialog=cancel`} scroll={false} className={`${ui.wideButton} ${styles.danger}`}>
          {TEXT.cancelBooking}
        </Link>
      </Panel>
    );
    return (
      <>
        <Columns aside={aside}>
          <div className={styles.form}>
            <WorkHead back={routes.vendorArea.bookings} title={event.title} lede={TEXT.ledeDay(organiser.name, day(request.date), ref)} tag={<Tag tone="danger">{TEXT.overdueTag(late.label)}</Tag>} />
            {sentNote}
            <Banner tone="warn" title={TEXT.overdueTitle(late.label, days)} detail={TEXT.overdueText(late.amountLkr, day(late.due), organiser.name, remindedToday)} />
            <PaymentsCard title={TEXT.paymentTerms} states={states} total={agreedPrice(request)} base={base} />
            <div className={`${styles.actions} ${styles.actions40}`}>
              <form action={sendReminder.bind(null, request.id)}>
                <button type="submit" className={`${shell.button} ${shell.buttonPrimary}`}>
                  {TEXT.sendReminder}
                </button>
              </form>
              <MaybeLink className={shell.button}>{message(organiser)}</MaybeLink>
              <Link href={`${base}?dialog=report`} scroll={false} className={shell.button}>
                {TEXT.report}
              </Link>
            </div>
          </div>
        </Columns>
        {dialogs}
      </>
    );
  }

  // ---------- F13: the booking ----------
  const firstOpen = states.find((s) => s.state !== "paid" && s.state !== "refunded");
  const aside = (
    <>
      <Panel title={TEXT.timeline}>
        <PanelRow title={request.fromJob ? TEXT.quoteSent : TEXT.requestReceived} sub={stampShort(request.quote?.sentAt ?? request.sentAt)} end={<Tick label={TEXT.done} />} />
        <PanelRow title={request.fromJob ? TEXT.quoteChosen : TEXT.youAccepted} sub={stampShort(request.answeredAt ?? request.sentAt)} end={<Tick label={TEXT.done} />} />
        {states.map((s) =>
          s.paid ? (
            <PanelRow key={s.index} title={TEXT.partReceived(s.label)} sub={`${formatShortDate(s.paid.at)} · ${lkr(s.amountLkr)}`} end={<Tick label={TEXT.done} />} />
          ) : (
            <PanelRow
              key={s.index}
              title={s.label}
              sub={s.due ? TEXT.dueOn(shortDay(s.due)) : TEXT.dueOnConfirm}
              end={s === firstOpen ? <Tag tone="warn">{TEXT.next}</Tag> : undefined}
            />
          ),
        )}
        <PanelRow title={TEXT.eventDay} sub={day(request.date)} />
        <PanelRow title={TEXT.marksCompleted} sub={TEXT.thenReviews} />
      </Panel>
      <Panel title={TEXT.organiser}>
        <Link href={routes.organiser(organiser.id)} className={styles.panelRow}>
          <Thumb size={40} shape="round" />
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>{organiser.name}</span>
            <span className={styles.rowSub}>{TEXT.organiserLine(organiser.rating, organiser.pastEvents)}</span>
          </span>
        </Link>
        <MaybeLink className={ui.wideButton}>{TEXT.openChat}</MaybeLink>
      </Panel>
    </>
  );
  return (
    <>
      <Columns aside={aside}>
        <div className={styles.form}>
          <WorkHead back={routes.vendorArea.bookings} title={title} lede={TEXT.lede(organiser.name, formatShortDate(request.answeredAt ?? request.sentAt), ref)} tag={<Tag tone="good">{TEXT.confirmed}</Tag>} />
          {sentNote}
          {agreed}
          <PaymentsCard title={TEXT.paymentTerms} states={states} total={agreedPrice(request)} base={base} />
          <Card title={TEXT.cancellationTerms}>
            <p className={styles.text}>{request.quote?.cancellation ? `${TEXT.cancellationText} (${lower(request.quote.cancellation)})` : TEXT.cancellationText}</p>
            <p className={styles.textMuted}>{TEXT.lateNote}</p>
          </Card>
          <div className={`${styles.actions} ${styles.actions40}`}>
            <Link href={routes.vendorArea.changeTerms(request.id)} className={shell.button}>
              {TEXT.changeTerms}
            </Link>
            <MaybeLink className={shell.button}>{TEXT.messageOrganiser}</MaybeLink>
            <Link href={`${base}?dialog=report`} scroll={false} className={shell.button}>
              {TEXT.report}
            </Link>
            <Link href={`${base}?dialog=cancel`} scroll={false} className={`${shell.button} ${styles.danger}`}>
              {TEXT.cancelBooking}
            </Link>
          </div>
        </div>
      </Columns>
      {dialogs}
    </>
  );
}

// The payments, each with where it stands: Received (and its receipt), Due or Overdue with Mark
// received, or Upcoming (F13, F69, F73).
function PaymentsCard({ title, states, total, base }: { title: string; states: PartState[]; total: number; base: string }) {
  return (
    <Card title={title}>
      <div className={styles.rows}>
        {states.map((s) => {
          const part = { label: s.label, amountLkr: s.amountLkr, due: s.due };
          const sub = [lkr(s.amountLkr), s.state === "paid" ? "" : s.due ? TEXT.due(day(s.due)) : TEXT.dueOnConfirm].filter(Boolean).join(" · ");
          return (
            <Row
              key={s.index}
              title={partTitle(part, s.index, total)}
              sub={sub}
              end={
                s.paid ? (
                  <>
                    <Tag tone="good">{TEXT.receivedOn(formatShortDate(s.paid.at))}</Tag>
                    {/* the provider's receipts page is its own slice (F70) */}
                    <MaybeLink className={`${ui.rowButton} ${styles.whiteButton}`}>{TEXT.receipt}</MaybeLink>
                  </>
                ) : s.state === "due" || s.state === "overdue" ? (
                  <>
                    <Tag tone={s.state === "overdue" ? "danger" : "warn"}>{s.state === "overdue" ? TEXT.overdue : TEXT.dueTag}</Tag>
                    <Link
                      href={`${base}?dialog=received&part=${s.index}`}
                      scroll={false}
                      className={`${ui.rowButton} ${ui.rowButtonPrimary}`}
                      aria-label={TEXT.markReceivedOf(s.label)}
                    >
                      {TEXT.markReceived}
                    </Link>
                  </>
                ) : (
                  <Tag tone="plain">{TEXT.upcoming}</Tag>
                )
              }
            />
          );
        })}
      </div>
    </Card>
  );
}

// ---------- Dialogs (F63, F68, F72) ----------

// "Cancel this booking?" (F63): a reason, a note to the organiser, and what happens under the terms.
function CancelDialog({ item, states, close, error }: { item: ProviderRequest; states: PartState[]; close: string; error?: string }) {
  const { request, event, organiser } = item;
  const { daysAway, late } = cancelOutcome(request, new Date());
  const paid = states.filter((s) => s.state === "paid").reduce((n, s) => n + s.amountLkr, 0);
  return (
    <Dialog title={TEXT.cancelTitle} subtitle={[event.title, day(request.date), TEXT.daysAway(daysAway)].join(" · ")} closeHref={close} closeLabel={TEXT.close} width={620}>
      <form action={cancelBooking.bind(null, request.id)} className={styles.dialogBody}>
        {error && (error === "reason" || error === "note") && (
          <p className={forms.alert} role="alert">
            {error === "reason" ? TEXT.reasonError : TEXT.noteError}
          </p>
        )}
        <div role="radiogroup" aria-labelledby="cancel-reason" className={styles.rows}>
          <span id="cancel-reason" className={forms.label}>
            {TEXT.reason}
          </span>
          {TEXT.cancelReasons.map(([value, label], i) => (
            <label key={value} className={forms.choice}>
              <input type="radio" name="reason" value={value} defaultChecked={i === 0} required />
              <span className={forms.choiceTitle}>{label}</span>
              <span className={`${forms.choiceDot} ${styles.dot}`} aria-hidden="true" />
            </label>
          ))}
        </div>
        <label className={forms.field}>
          <span className={forms.label}>{TEXT.noteTo(organiser.name)}</span>
          <textarea name="note" rows={3} maxLength={1000} placeholder={TEXT.cancelPlaceholder} className={forms.input} />
        </label>
        <div className={styles.outcome}>
          <p className={styles.rowTitle}>{TEXT.whatHappens}</p>
          <Facts
            className={styles.dialogFacts}
            rows={[
              [TEXT.refundTo, TEXT.refundAll(paid)],
              [TEXT.yourProfile, late ? TEXT.late : TEXT.notLate],
              [TEXT.calendar, TEXT.setFree(day(request.date))],
            ]}
          />
        </div>
        <div className={styles.dialogActions}>
          <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.keep}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${styles.danger}`}>
            {TEXT.cancelBooking}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// "Mark this instalment received?" (F68): when and how the money came in, and a reference.
function ReceivedDialog({ item, part, close, error }: { item: ProviderRequest; part?: PartState; close: string; error?: string }) {
  const { request, organiser } = item;
  if (!part || part.state === "paid" || part.state === "refunded") return null;
  const today = colomboDay(new Date());
  return (
    <Dialog title={TEXT.receivedTitle} subtitle={`${part.label} · ${organiser.name}`} closeHref={close} closeLabel={TEXT.close} width={560}>
      <form action={markReceived.bind(null, request.id)} className={styles.dialogBody}>
        <input type="hidden" name="part" value={part.index} />
        {error && TEXT.receivedErrors[error] && (
          <p className={forms.alert} role="alert">
            {TEXT.receivedErrors[error]}
          </p>
        )}
        <Facts
          className={styles.dialogFacts}
          rows={[
            [TEXT.amount, lkr(part.amountLkr)],
            [TEXT.dueLabel, part.due ? day(part.due) : TEXT.dueOnConfirm],
          ]}
        />
        <div className={styles.fields}>
          <label className={forms.field}>
            <span className={forms.label}>{TEXT.receivedOnLabel}</span>
            <input type="date" name="on" defaultValue={today} max={today} required aria-invalid={error === "on" ? true : undefined} className={forms.input} />
          </label>
          <label className={forms.field}>
            <span className={forms.label}>{TEXT.how}</span>
            <select name="how" defaultValue="bank" className={forms.input}>
              {TEXT.ways.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className={forms.field}>
          <span className={forms.label}>{TEXT.reference}</span>
          <input name="reference" maxLength={60} placeholder="BOC 88412-77" className={forms.input} />
        </label>
        <p className={styles.textMuted}>{TEXT.receivedNote}</p>
        <div className={styles.dialogActions}>
          <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.cancel}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.markReceived}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// "Report a problem" (F72): what kind, what happened. Attaching files arrives with storage (EN-03).
function ReportDialog({ item, close, error }: { item: ProviderRequest; close: string; error?: string }) {
  const { request, event } = item;
  return (
    <Dialog title={TEXT.reportTitle} subtitle={TEXT.reportSubtitle(event.title)} closeHref={close} closeLabel={TEXT.close} width={560}>
      <form action={reportProblem.bind(null, request.id)} className={styles.dialogBody}>
        {error && TEXT.reportErrors[error] && (
          <p className={forms.alert} role="alert">
            {TEXT.reportErrors[error]}
          </p>
        )}
        <div role="radiogroup" aria-label={TEXT.reportTitle} className={styles.rows}>
          {TEXT.problems.map(([value, label], i) => (
            <label key={value} className={forms.choice}>
              <input type="radio" name="reason" value={value} defaultChecked={i === 0} required />
              <span className={forms.choiceTitle}>{label}</span>
              <span className={`${forms.choiceDot} ${styles.dot}`} aria-hidden="true" />
            </label>
          ))}
        </div>
        <label className={forms.field}>
          <span className={forms.label}>{TEXT.whatHappened}</span>
          <textarea name="text" rows={3} required minLength={10} maxLength={1000} placeholder={TEXT.reportPlaceholder} className={forms.input} />
        </label>
        <div className={styles.attachments}>
          <MaybeLink className={`${forms.choiceTitle} ${styles.attachChip}`}>{TEXT.attach}</MaybeLink>
        </div>
        <div className={styles.dialogActions}>
          <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.cancel}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.sendReport}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

