import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import shell from "@/components/portal/PortalShell.module.css";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import BackLink from "@/components/portal/events/BackLink";
import Dialog from "@/components/portal/events/Dialog";
import BriefDialog from "@/components/portal/vendor/BriefDialog";
import vendor from "@/components/portal/vendor/Vendor.module.css";
import forms from "@/components/portal/forms.module.css";
import ui from "@/components/portal/ui.module.css";
import styles from "@/components/portal/vendor/Work.module.css";
import { Banner, Card, PageTitle, Facts, OrganiserCheck, PanelRow, Row, Tag, Tick, NotePanel, WorkHead } from "@/components/portal/vendor/WorkBits";
import { clock, dateAndTimes, day, lkr, lower, message, partLine, partTitle, stampShort, whenSaid } from "@/components/portal/vendor/workText";
import { requireRole } from "@/lib/auth/session";
import { bookingRef, paymentStates, type PartState } from "@/lib/bookings";
import { getMyHireProvider, getMyRequest, listMyPaymentRecords, listMyRequests, type ProviderRequest } from "@/lib/data/portal";
import type { BookingRequest, PaymentPart } from "@/lib/data/portal-types";
import { formatDayMonth, formatShortDate, formatTime } from "@/lib/format";
import { agreedPrice, cancellationOf, requestGroup, share } from "@/lib/provider-work";
import { routes } from "@/lib/routes";
import { acceptRequest, declineRequest, withdrawQuote } from "../../work-actions";

export const metadata: Metadata = { title: "Booking request" };

const TEXT = {
  listTitle: "Booking requests",
  listLede: "Organisers who want to book you. Payment and cancellation terms are shown before you accept.",
  tabsLabel: "Which requests",
  tabs: { new: "New", quoted: "Quotes sent", accepted: "Accepted", declined: "Declined" },
  count: (label: string, n: number) => (n > 0 ? `${label} · ${n}` : label),
  wantsYou: (name: string) => `${name} wants to book you`,
  received: (when: string, reply: boolean) => `Received ${when}${reply ? " · reply within 48 hours" : ""}`,
  newTag: "New",
  event: "Event",
  dateTimes: "Date and times",
  budget: "Budget",
  service: "Service",
  brief: "Brief",
  briefNote: "Only the fields the organiser filled are shown",
  briefRows: [
    ["service", "Service"],
    ["duration", "Duration"],
    ["audience", "Expected audience"],
    ["deliverables", "Deliverables"],
    ["runOfShow", "Run of show"],
    ["equipment", "Equipment provided"],
  ] as const,
  openBrief: "Open the brief",
  termsTitle: "Terms you agree to if you accept",
  paymentTerms: "Payment terms",
  dueOnConfirm: "Due on confirm",
  cancellationTerms: "Cancellation terms",
  theyCancel: "If the organiser cancels within 7 days of the event, you keep the deposit.",
  youCancel: "If you cancel, the deposit is refunded in full. Within 7 days of the event it also shows on your profile.",
  accept: "Accept booking",
  locked: "Accept booking · locked",
  quote: "Send my own quote",
  decline: "Decline",
  quoteNote: "Send my own quote: suggest your own price, payment and cancellation terms, and the organiser accepts or declines it.",
  checkOrganiser: "Check the organiser first",
  otherRequests: "Other requests",
  quoteSentShort: (event: string) => `Quote sent · ${event}`,
  waiting: "Waiting",
  questionsFirst: "Questions first?",
  questionsText: "Ask about the brief before you reply. Photos and files are fine.",
  chatWith: (name: string) => `Chat with ${name}`,
  // F46: not verified yet
  requestTitle: "Booking request",
  verifyTitle: "Verify your identity to accept bookings",
  verifyText: "You can still send your own quote or chat. Approval usually takes 2 working days.",
  getVerified: "Get verified ›",
  verification: "Verification",
  notVerified: "Not verified yet",
  uploadNic: "Upload your NIC",
  toDo: "To do",
  // F49: accepted on the organiser's terms
  booked: "You are booked",
  confirmed: "Confirmed",
  ref: (ref: string) => `Ref ${ref}`,
  told: (name: string, deposit: string, paid: boolean) =>
    paid ? `${name} has been told. The deposit is received; we will remind them before each due date.` : `${name} has been told. Their ${deposit} deposit is due now; we will remind them and you.`,
  openBooking: "Open booking",
  nextSteps: "Next steps",
  dueNow: "due now",
  eventDay: "Event day",
  gatesAt: (date: string, time: string) => `${date} · gates at ${time}`,
  due: "Due",
  overdue: "Overdue",
  received_: "Received",
  // F51: quote sent
  quoteSentTo: (name: string) => `Quote sent to ${name}`,
  sentLine: (event: string, date: string, when: string) => `${event} · ${date} · sent ${when}`,
  waitingFor: (name: string) => `Waiting for ${name}`,
  waitingText: "They can accept or decline your quote. We tell you either way.",
  yourQuote: "Your quote",
  sent: "Sent",
  price: "Price",
  priceLine: (price: number, budget: number) => `${lkr(price)} (their budget ${lkr(budget)})`,
  deposit: "Deposit",
  depositLine: (share: string, amount: number, due: string) => [share, lkr(amount)].filter(Boolean).join(" · ") + (due ? ` · due ${due}` : " when they accept"),
  includes: "Includes",
  cancellation: "Cancellation",
  yourTerms: (terms: string) => `Your terms: ${lower(terms)}`,
  yourMessage: "Your message",
  editQuote: "Edit quote",
  messageOrganiser: "Message organiser",
  withdrawQuote: "Withdraw quote",
  timeline: "Timeline",
  requestReceived: "Request received",
  quoteSent: "Quote sent",
  organiserDecides: "Organiser decides",
  acceptOrDecline: "Accept or decline",
  next: "Next",
  done: "Done",
  outcomes: "See the outcomes",
  ifAccept: "If they accept",
  ifAcceptText: "Booking confirmed on your terms",
  ifDecline: "If they decline",
  ifDeclineText: "The request closes",
  // F52: quote accepted
  acceptedYourQuote: (name: string) => `${name} accepted your quote`,
  bookedTag: "Booked",
  confirmedOnTerms: "Booking confirmed on your terms",
  acceptedOn: (when: string, ref: string) => `Accepted ${when} · ref ${ref}`,
  agreed: "Agreed",
  receivedOn: (day: string) => `received ${day}`,
  addedForYou: "Added for you",
  calendar: "Calendar",
  markedBooked: (date: string) => `${date} marked booked`,
  auto: "Auto",
  reminders: "Reminders",
  remindersText: "7 days and 1 day before each due date",
  // F53: quote declined, or you declined
  declinedYourQuote: (name: string) => `${name} declined your quote`,
  declined: "Declined",
  theirNote: "Their note",
  findSimilar: "Find similar job posts",
  notRank: "This does not affect your rank",
  notRankText: "Declined quotes are private between you and the organiser.",
  youDeclined: "You declined this request",
  yourAnswer: "Your answer",
  reason: "Reason",
  note: "Note",
  noNote: "No note",
  backToRequests: "Back to booking requests",
  // dialogs
  close: "Close",
  goBack: "Go back",
  acceptTitle: "Accept this booking?",
  ifTheyCancelLate: "If they cancel late",
  keepDeposit: "You keep the deposit",
  ifYouCancel: "If you cancel",
  refundThem: "Full refund to them; within 7 days it shows on your profile",
  agree: "I agree to these payment and cancellation terms",
  agreeError: "Tick the box to agree to the terms.",
  calendarNote: (date: string) => `${date} is marked booked on your calendar.`,
  declineTitle: "Decline this request?",
  declineSubtitle: (name: string) => `${name} is told. They will not see your reason unless you add a note.`,
  reasons: [
    ["busy", "Not free that day"],
    ["budget", "Budget is too low"],
    ["service", "Not a service I offer"],
    ["other", "Other"],
  ] as const,
  reasonLabel: "Why you're declining",
  noteLabel: "Note to the organiser (optional)",
  notePlaceholder: "Sorry, I am booked on the 12th. Happy to help at your next event!",
  declineRequest: "Decline request",
  reasonError: "Pick a reason.",
  noteError: "Keep the note under 500 characters.",
  saveError: "That didn't save. Saving needs the backend (EN-03), which isn't connected yet.",
  verifyError: "Get verified before you accept bookings. You can still send your own quote.",
} as const;

type Props = {
  params: Promise<{ requestId: string }>;
  searchParams: Promise<{ dialog?: string; done?: string; error?: string }>;
};

// One booking request as the vendor or freelancer sees it. New (Figma F08, or F46 while you're not
// verified), with Accept (F48), Decline (F50) and the brief (F56) as ?dialog=; booked on the
// organiser's terms (F49); your quote waiting (F51); your quote accepted (F52) or declined (F53).
export default async function RequestPage({ params, searchParams }: Props) {
  const session = await requireRole("vendor", "freelancer");
  const { requestId } = await params;
  const query = await searchParams;
  const [item, all, me, records] = await Promise.all([
    getMyRequest(session, requestId),
    listMyRequests(session),
    getMyHireProvider(session),
    listMyPaymentRecords(session),
  ]);
  if (!item || !me) notFound();
  const { request } = item;
  // a cancelled booking lives on My bookings (F64)
  if (request.status === "cancelled") redirect(routes.vendorArea.booking(request.id));

  const base = routes.vendorArea.request(request.id);
  const states = paymentStates(request, records, new Date());
  let page: React.ReactNode;
  if (request.status === "waiting") page = me.verified ? <NewRequest item={item} all={all} error={query.error} /> : <Unverified item={item} />;
  else if (request.status === "quoted") page = <QuoteSent item={item} />;
  else if (request.status === "accepted") page = request.quote ? <QuoteAccepted item={item} states={states} /> : <Booked item={item} states={states} />;
  else page = request.quote ? <QuoteDeclined item={item} /> : <YouDeclined item={item} />;

  return (
    <>
      {page}
      {request.status === "waiting" && me.verified && query.dialog === "accept" && <AcceptDialog item={item} close={base} error={query.error} />}
      {request.status === "waiting" && query.dialog === "decline" && <DeclineDialog item={item} close={base} error={query.error} />}
      {query.dialog === "brief" && <BriefDialog request={request} event={item.event} organiser={item.organiser} close={base} />}
    </>
  );
}

// ---------- New (F08) ----------

function NewRequest({ item, all, error }: { item: ProviderRequest; all: ProviderRequest[]; error?: string }) {
  const { request, event, organiser } = item;
  const now = new Date();
  const counts = { new: 0, quoted: 0, accepted: 0, declined: 0 };
  for (const r of all) if (!r.request.fromJob) counts[requestGroup(r.request)] += 1;
  const others = all.filter((r) => r.request.id !== request.id && (r.request.status === "waiting" || r.request.status === "quoted")).slice(0, 3);
  const base = routes.vendorArea.request(request.id);
  const total = request.budgetLkr;

  const aside = (
    <>
      <OrganiserCheck organiser={organiser} title={TEXT.checkOrganiser} />
      {others.length > 0 && (
        <Panel title={TEXT.otherRequests}>
          {others.map((r) => (
            <Link key={r.request.id} href={routes.vendorArea.request(r.request.id)} className={styles.panelRow}>
              <Thumb size={40} shape="round" />
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{r.organiser.name}</span>
                <span className={styles.rowSub}>
                  {r.request.status === "quoted" ? TEXT.quoteSentShort(r.event.title) : [r.request.brief.service, r.event.title].filter(Boolean).join(" · ")}
                </span>
              </span>
              {r.request.status === "quoted" ? <Tag tone="plain">{TEXT.waiting}</Tag> : <Tag tone="blue">{TEXT.newTag}</Tag>}
            </Link>
          ))}
        </Panel>
      )}
      <Panel title={TEXT.questionsFirst}>
        <p className={styles.panelText}>{TEXT.questionsText}</p>
        <MaybeLink className={ui.wideButton}>{TEXT.chatWith(organiser.name)}</MaybeLink>
      </Panel>
    </>
  );

  return (
    <Columns aside={aside}>
      <PageTitle title={TEXT.listTitle} lede={TEXT.listLede} />
      <Tabs
        label={TEXT.tabsLabel}
        current="new"
        tabs={(["new", "quoted", "accepted", "declined"] as const).map((t) => ({
          key: t,
          label: TEXT.count(TEXT.tabs[t], t === "new" || t === "quoted" ? counts[t] : 0),
          href: `${routes.vendorArea.requests}?tab=${t}`,
        }))}
      />
      {error === "save" && (
        <p className={forms.alert} role="alert">
          {TEXT.saveError}
        </p>
      )}
      <section className={styles.card} aria-labelledby="request-title">
        <div className={styles.who}>
          <Thumb size={48} shape="round" />
          <span className={styles.rowText}>
            <h2 id="request-title" className={styles.whoTitle}>
              {TEXT.wantsYou(organiser.name)}
            </h2>
            <span className={styles.rowSub}>{TEXT.received(whenSaid(request.sentAt, now), true)}</span>
          </span>
          <Tag tone="blue">{TEXT.newTag}</Tag>
        </div>
        <hr className={styles.rule} />
        <Facts
          rows={[
            [TEXT.event, <Link key="event" href={routes.vendorArea.event(event.id)} className={styles.factLink}>{event.title}</Link>],
            [TEXT.dateTimes, dateAndTimes(request)],
            [TEXT.budget, lkr(request.budgetLkr)],
          ]}
        />
        <hr className={styles.rule} />
        <div className={styles.cardHead}>
          <h3 className={styles.subTitle}>{TEXT.brief}</h3>
          <p className={styles.cardNote}>{TEXT.briefNote}</p>
        </div>
        <Facts rows={TEXT.briefRows.map(([key, label]) => [label, request.brief[key]])} />
        <Link href={`${base}?dialog=brief`} scroll={false} className={styles.file}>
          {TEXT.openBrief}
        </Link>
      </section>

      <h2 className={ui.sectionTitle}>{TEXT.termsTitle}</h2>
      <div className={styles.fields}>
        <section className={`${shell.panel} ${styles.termsPanel}`} aria-labelledby="pay-terms">
          <h3 id="pay-terms" className={shell.panelTitle}>
            {TEXT.paymentTerms}
          </h3>
          {request.payments.map((p, i) => (
            <Row
              key={i}
              white
              title={partTitle(p, i, total)}
              sub={p.due ? lkr(p.amountLkr) : `${lkr(p.amountLkr)} · when you accept`}
              end={<span className={styles.rowValue}>{p.due ? day(p.due) : TEXT.dueOnConfirm}</span>}
            />
          ))}
        </section>
        <section className={`${shell.panel} ${styles.termsPanel}`} aria-labelledby="cancel-terms">
          <h3 id="cancel-terms" className={shell.panelTitle}>
            {TEXT.cancellationTerms}
          </h3>
          <p className={styles.text}>{TEXT.theyCancel}</p>
          <p className={styles.text}>{TEXT.youCancel}</p>
        </section>
      </div>

      <div className={`${styles.actions} ${styles.actionsRequest}`}>
        <Link href={`${base}?dialog=accept`} scroll={false} className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
          {TEXT.accept}
        </Link>
        <Link href={routes.vendorArea.quote(request.id)} className={forms.bigButton}>
          {TEXT.quote}
        </Link>
        <Link href={`${base}?dialog=decline`} scroll={false} className={`${forms.bigButton} ${styles.danger}`}>
          {TEXT.decline}
        </Link>
      </div>
      <p className={styles.footnote}>{TEXT.quoteNote}</p>
    </Columns>
  );
}

// ---------- Not verified (F46) ----------

function Unverified({ item }: { item: ProviderRequest }) {
  const { request, event, organiser } = item;
  const base = routes.vendorArea.request(request.id);
  const aside = (
    <Panel title={TEXT.verification}>
      <PanelRow title={TEXT.notVerified} sub={TEXT.uploadNic} end={<Tag tone="warn">{TEXT.toDo}</Tag>} />
    </Panel>
  );
  return (
    <Columns aside={aside}>
      <div className={styles.form}>
        <WorkHead back={routes.vendorArea.requests} title={TEXT.requestTitle} lede={`${organiser.name} · ${event.title}`} />
        <Banner tone="warn" title={TEXT.verifyTitle} detail={TEXT.verifyText} action={<MaybeLink className={styles.bannerLink}>{TEXT.getVerified}</MaybeLink>} />
        <section className={styles.card} aria-labelledby="request-title">
          <div className={styles.who}>
            <Thumb size={48} shape="round" />
            <span className={styles.rowText}>
              <h2 id="request-title" className={styles.whoTitle}>
                {TEXT.wantsYou(organiser.name)}
              </h2>
              <span className={styles.rowSub}>{TEXT.received(whenSaid(request.sentAt, new Date()), false)}</span>
            </span>
            <Tag tone="blue">{TEXT.newTag}</Tag>
          </div>
          <Facts
            rows={[
              [TEXT.event, <Link key="event" href={routes.vendorArea.event(event.id)} className={styles.factLink}>{event.title}</Link>],
              [TEXT.dateTimes, dateAndTimes(request)],
              [TEXT.budget, lkr(request.budgetLkr)],
              [TEXT.service, request.brief.service],
            ]}
          />
        </section>
        <div className={`${styles.actions} ${styles.actionsRequest}`}>
          <button type="button" disabled className={`${forms.bigButton} ${styles.locked}`}>
            {TEXT.locked}
          </button>
          <Link href={routes.vendorArea.quote(request.id)} className={forms.bigButton}>
            {TEXT.quote}
          </Link>
          <Link href={`${base}?dialog=decline`} scroll={false} className={`${forms.bigButton} ${styles.danger}`}>
            {TEXT.decline}
          </Link>
        </div>
      </div>
    </Columns>
  );
}

// ---------- Booked on their terms (F49) ----------

function stateTag(s: PartState) {
  if (s.state === "paid") return <Tag tone="good">{TEXT.received_}</Tag>;
  if (s.state === "overdue") return <Tag tone="danger">{TEXT.overdue}</Tag>;
  if (s.state === "due") return <Tag tone="warn">{TEXT.due}</Tag>;
  return null;
}

function Booked({ item, states }: { item: ProviderRequest; states: PartState[] }) {
  const { request, event, organiser } = item;
  const deposit = states[0];
  const aside = (
    <Panel title={TEXT.nextSteps}>
      {states.map((s) => (
        <PanelRow
          key={s.index}
          title={s.label}
          sub={`${lkr(s.amountLkr)} · ${s.due ? day(s.due) : TEXT.dueNow}`}
          end={stateTag(s)}
        />
      ))}
      <PanelRow title={TEXT.eventDay} sub={TEXT.gatesAt(day(request.date), clock(request.startTime))} />
    </Panel>
  );
  return (
    <Columns aside={aside}>
      <div className={styles.form}>
        <BackLink href={routes.vendorArea.requests} className={vendor.back} />
        <section className={styles.done} aria-labelledby="done-title">
          <span className={styles.doneMark} aria-hidden="true" />
          <h1 id="done-title" className={styles.doneTitle}>
            {TEXT.booked}
          </h1>
          <p className={styles.doneLede}>{[event.title, lower(request.brief.service), day(request.date)].filter(Boolean).join(" · ")}</p>
          <div className={styles.doneChips}>
            <Tag tone="good">{TEXT.confirmed}</Tag>
            <span className={`${ui.searchChip} ${styles.greyPill}`}>{TEXT.ref(bookingRef(request.id))}</span>
          </div>
          <p className={styles.doneText}>{TEXT.told(organiser.name, deposit ? lkr(deposit.amountLkr) : "", deposit?.state === "paid")}</p>
          <div className={styles.doneButtons}>
            <Link href={routes.vendorArea.booking(request.id)} className={`${shell.button} ${shell.buttonPrimary}`}>
              {TEXT.openBooking}
            </Link>
            <MaybeLink className={`${shell.button} ${styles.greyButton}`}>{message(organiser)}</MaybeLink>
          </div>
        </section>
      </div>
    </Columns>
  );
}

// ---------- Quote sent (F51) ----------

function quoteFacts(request: BookingRequest, quote: NonNullable<BookingRequest["quote"]>): [string, string][] {
  const [first, ...rest] = quote.payments;
  return [
    [TEXT.price, TEXT.priceLine(quote.priceLkr, request.budgetLkr)],
    ...(quote.includes ? [[TEXT.includes, quote.includes] as [string, string]] : []),
    ...(first ? [[TEXT.deposit, TEXT.depositLine(share(first.amountLkr, quote.priceLkr), first.amountLkr, first.due ? day(first.due) : "")] as [string, string]] : []),
    ...rest.map((p): [string, string] => [p.label, [lkr(p.amountLkr), p.due && day(p.due)].filter(Boolean).join(" · ")]),
    [TEXT.cancellation, TEXT.yourTerms(quote.cancellation || cancellationOf(request))],
  ];
}

function QuoteSent({ item }: { item: ProviderRequest }) {
  const { request, event, organiser } = item;
  const quote = request.quote!;
  const sentAt = quote.sentAt ?? request.answeredAt ?? request.sentAt;
  const aside = (
    <>
      <Panel title={TEXT.timeline}>
        <PanelRow title={TEXT.requestReceived} sub={stampShort(request.sentAt)} end={<Tick label={TEXT.done} />} />
        <PanelRow title={TEXT.quoteSent} sub={stampShort(sentAt)} end={<Tick label={TEXT.done} />} />
        <PanelRow title={TEXT.organiserDecides} sub={TEXT.acceptOrDecline} end={<Tag tone="warn">{TEXT.next}</Tag>} />
      </Panel>
      <Panel title={TEXT.outcomes}>
        <PanelRow title={TEXT.ifAccept} sub={TEXT.ifAcceptText} />
        <PanelRow title={TEXT.ifDecline} sub={TEXT.ifDeclineText} />
      </Panel>
    </>
  );
  return (
    <Columns aside={aside}>
      <div className={styles.form}>
        <WorkHead
          back={routes.vendorArea.requests}
          title={TEXT.quoteSentTo(organiser.name)}
          lede={TEXT.sentLine(event.title, day(request.date), whenSaid(sentAt, new Date()))}
          tag={<Tag tone="plain">{TEXT.waiting}</Tag>}
        />
        <Banner tone="info" title={TEXT.waitingFor(organiser.name)} detail={TEXT.waitingText} />
        <Card title={TEXT.yourQuote} tag={<Tag tone="blue">{TEXT.sent}</Tag>}>
          <Facts rows={quoteFacts(request, quote)} />
        </Card>
        {quote.message && (
          <Card title={TEXT.yourMessage}>
            <p className={styles.text}>{quote.message}</p>
          </Card>
        )}
        <div className={`${styles.actions} ${styles.actions40}`}>
          <Link href={routes.vendorArea.quote(request.id)} className={shell.button}>
            {TEXT.editQuote}
          </Link>
          <MaybeLink className={shell.button}>{TEXT.messageOrganiser}</MaybeLink>
          <form action={withdrawQuote.bind(null, request.id)}>
            <button type="submit" className={`${shell.button} ${styles.danger}`}>
              {TEXT.withdrawQuote}
            </button>
          </form>
        </div>
      </div>
    </Columns>
  );
}

// ---------- Quote accepted (F52) ----------

function agreedFacts(request: BookingRequest, states: PartState[]): [string, string][] {
  const price = agreedPrice(request);
  return [
    [TEXT.price, lkr(price)],
    ...states.map((s, i): [string, string] => [
      i === 0 ? TEXT.deposit : s.label,
      [
        i === 0 ? share(s.amountLkr, price) : "",
        lkr(s.amountLkr),
        s.paid ? TEXT.receivedOn(formatShortDate(s.paid.at)) : s.due ? day(s.due) : "",
      ]
        .filter(Boolean)
        .join(" · "),
    ]),
    [TEXT.cancellation, request.quote ? "Your terms" : cancellationOf(request)],
  ];
}

function QuoteAccepted({ item, states }: { item: ProviderRequest; states: PartState[] }) {
  const { request, event, organiser } = item;
  const answered = request.answeredAt ?? request.sentAt;
  const aside = (
    <Panel title={TEXT.addedForYou}>
      <PanelRow title={TEXT.calendar} sub={TEXT.markedBooked(day(request.date))} end={<Tag tone="blue">{TEXT.auto}</Tag>} />
      <PanelRow title={TEXT.reminders} sub={TEXT.remindersText} />
    </Panel>
  );
  return (
    <Columns aside={aside}>
      <div className={styles.form}>
        <WorkHead
          back={routes.vendorArea.requests}
          title={TEXT.acceptedYourQuote(organiser.name)}
          lede={[event.title, lower(request.brief.service), day(request.date)].filter(Boolean).join(" · ")}
          tag={<Tag tone="good">{TEXT.bookedTag}</Tag>}
        />
        <Banner tone="good" title={TEXT.confirmedOnTerms} detail={TEXT.acceptedOn(`${formatDayMonth(answered)}, ${formatTime(answered)}`, bookingRef(request.id))} />
        <Card title={TEXT.agreed} tag={<Tag tone="good">{TEXT.confirmed}</Tag>}>
          <Facts rows={agreedFacts(request, states)} />
        </Card>
        <div className={styles.actions}>
          <Link href={routes.vendorArea.booking(request.id)} className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.openBooking}
          </Link>
          <MaybeLink className={forms.bigButton}>{message(organiser)}</MaybeLink>
        </div>
      </div>
    </Columns>
  );
}

// ---------- Quote declined (F53), or you declined ----------

function QuoteDeclined({ item }: { item: ProviderRequest }) {
  const { request, event, organiser } = item;
  const quote = request.quote!;
  return (
    <Columns aside={<NotePanel title={TEXT.notRank} text={TEXT.notRankText} />}>
      <div className={styles.form}>
        <WorkHead
          back={routes.vendorArea.requests}
          title={TEXT.declinedYourQuote(organiser.name)}
          lede={[event.title, lower(request.brief.service), day(request.date)].filter(Boolean).join(" · ")}
          tag={<Tag tone="danger">{TEXT.declined}</Tag>}
        />
        {request.declineNote && (
          <Card title={TEXT.theirNote}>
            <p className={styles.text}>{request.declineNote}</p>
          </Card>
        )}
        <Card title={TEXT.yourQuote} tag={<Tag tone="danger">{TEXT.declined}</Tag>}>
          <Facts rows={quoteFacts(request, quote)} />
        </Card>
        <div className={styles.actions}>
          <Link href={routes.vendorArea.jobs} className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.findSimilar}
          </Link>
          <MaybeLink className={forms.bigButton}>{message(organiser)}</MaybeLink>
        </div>
      </div>
    </Columns>
  );
}

function YouDeclined({ item }: { item: ProviderRequest }) {
  const { request, event, organiser } = item;
  return (
    <Columns aside={<NotePanel title={TEXT.notRank} text={TEXT.notRankText} />}>
      <div className={styles.form}>
        <WorkHead
          back={routes.vendorArea.requests}
          title={TEXT.youDeclined}
          lede={[organiser.name, event.title, day(request.date)].filter(Boolean).join(" · ")}
          tag={<Tag tone="danger">{TEXT.declined}</Tag>}
        />
        <Card title={TEXT.yourAnswer}>
          <Facts
            rows={[
              [TEXT.reason, request.declineReason ?? TEXT.declined],
              [TEXT.note, request.declineNote || TEXT.noNote],
            ]}
          />
        </Card>
        <Card title={TEXT.requestTitle}>
          <Facts
            rows={[
              [TEXT.event, <Link key="event" href={routes.vendorArea.event(event.id)} className={styles.factLink}>{event.title}</Link>],
              [TEXT.dateTimes, dateAndTimes(request)],
              [TEXT.budget, lkr(request.budgetLkr)],
              [TEXT.service, request.brief.service],
            ]}
          />
        </Card>
        <div className={styles.actions}>
          <Link href={routes.vendorArea.requests} className={forms.bigButton}>
            {TEXT.backToRequests}
          </Link>
        </div>
      </div>
    </Columns>
  );
}

// ---------- Dialogs (F48, F50, F56) ----------

// "Accept this booking?" (F48): what you agree to, "I agree…" and the calendar note.
function AcceptDialog({ item, close, error }: { item: ProviderRequest; close: string; error?: string }) {
  const { request, event, organiser } = item;
  const [deposit, ...rest] = request.payments as PaymentPart[];
  const service = [request.brief.service, request.brief.deliverables && lower(request.brief.deliverables)].filter(Boolean).join(", ");
  return (
    <Dialog
      title={TEXT.acceptTitle}
      subtitle={[organiser.name, event.title, day(request.date)].join(" · ")}
      closeHref={close}
      closeLabel={TEXT.close}
      width={600}
    >
      <form action={acceptRequest.bind(null, request.id)} className={styles.dialogBody}>
        {error === "agree" && (
          <p className={forms.alert} role="alert">
            {TEXT.agreeError}
          </p>
        )}
        <Facts
          className={styles.dialogFacts}
          rows={[
            [TEXT.service, service],
            [TEXT.price, lkr(request.budgetLkr)],
            ...(deposit ? [[TEXT.deposit, partLine(deposit, "due when you accept")] as [string, string]] : []),
            ...rest.map((p): [string, string] => [p.label, partLine(p)]),
            [TEXT.ifTheyCancelLate, TEXT.keepDeposit],
            [TEXT.ifYouCancel, TEXT.refundThem],
          ]}
        />
        <label className={styles.agree}>
          <input type="checkbox" name="agree" required />
          {TEXT.agree}
        </label>
        <p className={styles.textMuted}>{TEXT.calendarNote(day(request.date))}</p>
        <div className={styles.dialogActions}>
          <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.goBack}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.accept}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// "Decline this request?" (F50): one of four reasons and an optional note.
function DeclineDialog({ item, close, error }: { item: ProviderRequest; close: string; error?: string }) {
  const { request, organiser } = item;
  return (
    <Dialog title={TEXT.declineTitle} subtitle={TEXT.declineSubtitle(organiser.name)} closeHref={close} closeLabel={TEXT.close} width={560}>
      <form action={declineRequest.bind(null, request.id)} className={styles.dialogBody}>
        {(error === "reason" || error === "note") && (
          <p className={forms.alert} role="alert">
            {error === "reason" ? TEXT.reasonError : TEXT.noteError}
          </p>
        )}
        <div role="radiogroup" aria-label={TEXT.reasonLabel} className={styles.rows}>
          {TEXT.reasons.map(([value, label], i) => (
            <label key={value} className={forms.choice}>
              <input type="radio" name="reason" value={value} defaultChecked={i === 0} required />
              <span className={forms.choiceTitle}>{label}</span>
              <span className={`${forms.choiceDot} ${styles.dot}`} aria-hidden="true" />
            </label>
          ))}
        </div>
        <label className={forms.field}>
          <span className={forms.label}>{TEXT.noteLabel}</span>
          <textarea name="note" rows={3} maxLength={500} placeholder={TEXT.notePlaceholder} className={forms.input} />
        </label>
        <div className={styles.dialogActions}>
          <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.goBack}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${styles.danger}`}>
            {TEXT.declineRequest}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
