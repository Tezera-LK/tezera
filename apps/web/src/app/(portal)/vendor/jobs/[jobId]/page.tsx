import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import shell from "@/components/portal/PortalShell.module.css";
import BackLink from "@/components/portal/events/BackLink";
import forms from "@/components/portal/forms.module.css";
import ui from "@/components/portal/ui.module.css";
import vendor from "@/components/portal/vendor/Vendor.module.css";
import styles from "@/components/portal/vendor/Work.module.css";
import { Banner, Card, Facts, NotePanel, OrganiserCheck, PanelRow, Tag, WorkHead } from "@/components/portal/vendor/WorkBits";
import { clock, day, lkr, lower, message } from "@/components/portal/vendor/workText";
import { requireRole } from "@/lib/auth/session";
import { paymentStates } from "@/lib/bookings";
import { getMyHireProvider, getMyJob, listMyPaymentRecords, listMyRequests } from "@/lib/data/portal";
import { colomboDay, daysFrom, formatDayMonth, formatShortDate, formatTime } from "@/lib/format";
import { applicationState, myQuote, takesQuotes } from "@/lib/provider-work";
import { routes } from "@/lib/routes";
import { toggleSaveJob, withdrawApplication } from "../../work-actions";

export const metadata: Metadata = { title: "Job post" };

const TEXT = {
  open: "Open",
  closed: "Closed",
  posted: (organiser: string, event: string, on: string) => `${organiser} · ${event} · posted ${on}`,
  matches: "Matches your category",
  inDistricts: "In your districts",
  theJob: "The job",
  event: "Event",
  venue: "Venue",
  budgetRange: "Budget range",
  quotesBy: "Quotes by",
  quotesSoFar: "Quotes so far",
  brief: "Brief",
  briefRows: [
    ["service", "Service"],
    ["duration", "Duration"],
    ["audience", "Expected audience"],
    ["deliverables", "Deliverables"],
    ["runOfShow", "Run of show"],
    ["equipment", "Equipment provided"],
  ] as const,
  apply: "Apply with a quote",
  applyAgain: "Quote again",
  save: "Save",
  saved: "Saved",
  ask: "Ask a question",
  checkOrganiser: "Check the organiser",
  deadline: "Deadline",
  days: (n: number) => (n <= 0 ? "Today" : `${n} ${n === 1 ? "day" : "days"}`),
  leftToQuote: (on: string) => `left to quote · ${on}`,
  closedOn: (on: string) => `Quotes closed ${on}`,
  withdrew: (on: string) => `You withdrew your quote on ${on}`,
  withdrewText: "You can quote again while the post is open.",
  closedBanner: "This post has closed",
  closedText: "The organiser isn't taking quotes any more.",
  // F58
  sentTitle: "Application sent",
  quotePill: (price: number) => `Quote ${lkr(price)}`,
  closesPill: (on: string) => `Quotes close ${on}`,
  sentText: (organiser: string) =>
    `${organiser} compares quotes after the deadline. If they choose you, the booking is confirmed. If not, we tell you when the post closes.`,
  myApplications: "My applications",
  browse: "Browse more posts",
  youCanStill: "You can still",
  editQuote: "Edit your quote",
  until: (on: string) => `Until ${on}`,
  withdraw: "Withdraw",
  untilDecides: "Until the organiser decides",
  // F60
  chosen: "You were chosen",
  booked: "Booked",
  acceptedBanner: "Your quote was accepted. The booking is confirmed.",
  choseOne: (organiser: string, of: number, on: string) => `${organiser} chose 1 of ${of} quotes · ${on}`,
  agreed: "Agreed",
  price: "Price",
  receivedOn: (on: string) => `received ${on}`,
  openBooking: "Open booking",
  addedForYou: "Added for you",
  calendar: "Calendar",
  markedBooked: (date: string) => `${date} marked booked`,
  auto: "Auto",
  // F61
  notChosen: "Not chosen this time",
  postClosed: (organiser: string, event: string, on: string) => `${organiser} · ${event} · post closed ${on}`,
  whatHappened: "What happened",
  happened: (price: number, min: number, max: number) =>
    `The organiser picked another provider. Your quote was ${lkr(price)}; the post's budget was ${lkr(min)} – ${max.toLocaleString("en-GB")}.`,
  private: "Organisers do not share who they chose or their price.",
  findSimilar: "Find similar job posts",
  backToApps: "Back to my applications",
  notRank: "This does not affect your rank",
  notRankText: "Only reviews, completed bookings and response rate count.",
  closedError: "Quotes on this post have closed.",
} as const;

type Props = { params: Promise<{ jobId: string }>; searchParams: Promise<{ sent?: string; error?: string }> };

// One job post (Figma F57): the job, the brief, Apply with a quote, Save and Ask a question, with
// the organiser and the deadline beside it. Once you've quoted it's F58 (Application sent); when
// the organiser decides, F60 (You were chosen) or F61 (Not chosen this time).
export default async function JobPage({ params, searchParams }: Props) {
  const session = await requireRole("vendor", "freelancer");
  const { jobId } = await params;
  const query = await searchParams;
  const [item, me] = await Promise.all([getMyJob(session, jobId), getMyHireProvider(session)]);
  if (!item || !me) notFound();
  const { job, event, organiser } = item;
  const now = new Date();
  const state = applicationState(job, me.id);
  const quote = myQuote(job, me.id);
  const open = takesQuotes(job, now);
  const closes = formatDayMonth(job.closesAt);
  const apps = `${routes.vendorArea.jobs}?tab=applications`;

  // ---------- F58: Application sent ----------
  if (state === "waiting" && quote) {
    const aside = (
      <Panel title={TEXT.youCanStill}>
        {open && <PanelRow title={TEXT.editQuote} sub={TEXT.until(closes)} href={routes.vendorArea.apply(job.id)} />}
        <div className={styles.panelRow}>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>{TEXT.withdraw}</span>
            <span className={styles.rowSub}>{TEXT.untilDecides}</span>
          </span>
          <form action={withdrawApplication.bind(null, job.id)}>
            <button type="submit" className={`${ui.rowButton} ${styles.whiteButton}`}>
              {TEXT.withdraw}
            </button>
          </form>
        </div>
      </Panel>
    );
    return (
      <Columns aside={aside}>
        <div className={styles.form}>
          <BackLink href={routes.vendorArea.jobs} className={vendor.back} />
          <section className={styles.done} aria-labelledby="sent-title">
            <span className={styles.doneMark} aria-hidden="true" />
            <h1 id="sent-title" className={styles.doneTitle}>
              {TEXT.sentTitle}
            </h1>
            <p className={styles.doneLede}>{`${job.title} · ${organiser.name}`}</p>
            <div className={styles.doneChips}>
              <span className={`${ui.searchChip} ${styles.greyPill}`}>{TEXT.quotePill(quote.priceLkr)}</span>
              <span className={`${ui.searchChip} ${styles.greyPill}`}>{TEXT.closesPill(closes)}</span>
            </div>
            <p className={styles.doneText}>{TEXT.sentText(organiser.name)}</p>
            <div className={styles.doneButtons}>
              <Link href={apps} className={`${shell.button} ${shell.buttonPrimary}`}>
                {TEXT.myApplications}
              </Link>
              <Link href={routes.vendorArea.jobs} className={`${shell.button} ${styles.greyButton}`}>
                {TEXT.browse}
              </Link>
            </div>
          </section>
        </div>
      </Columns>
    );
  }

  // ---------- F60: You were chosen ----------
  if (state === "accepted" && quote) {
    const booking = (await listMyRequests(session)).find((r) => r.request.fromJob === job.id && r.request.providerId === me.id)?.request;
    const states = booking ? paymentStates(booking, await listMyPaymentRecords(session), now) : [];
    const decided = quote.decidedAt ?? job.closesAt;
    return (
      <Columns
        aside={
          <Panel title={TEXT.addedForYou}>
            <PanelRow title={TEXT.calendar} sub={TEXT.markedBooked(day(booking?.date ?? job.date))} end={<Tag tone="blue">{TEXT.auto}</Tag>} />
          </Panel>
        }
      >
        <div className={styles.form}>
          <WorkHead
            back={apps}
            title={TEXT.chosen}
            lede={[organiser.name, `${event.title} ${lower(job.category)}`, day(job.date)].join(" · ")}
            tag={<Tag tone="good">{TEXT.booked}</Tag>}
          />
          <Banner tone="good" title={TEXT.acceptedBanner} detail={TEXT.choseOne(organiser.name, job.quotes.length, formatDayMonth(decided))} />
          <Card title={TEXT.agreed}>
            <Facts
              rows={[
                [TEXT.price, lkr(quote.priceLkr)],
                ...states.map((s): [string, string] => [
                  s.label,
                  [lkr(s.amountLkr), s.paid ? TEXT.receivedOn(formatShortDate(s.paid.at)) : s.due ? day(s.due) : ""].filter(Boolean).join(" · "),
                ]),
              ]}
            />
          </Card>
          <div className={styles.actions}>
            {booking ? (
              <Link href={routes.vendorArea.booking(booking.id)} className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
                {TEXT.openBooking}
              </Link>
            ) : (
              <MaybeLink className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>{TEXT.openBooking}</MaybeLink>
            )}
            <MaybeLink className={forms.bigButton}>{message(organiser)}</MaybeLink>
          </div>
        </div>
      </Columns>
    );
  }

  // ---------- F61: Not chosen this time ----------
  if (state === "not-chosen" && quote) {
    return (
      <Columns aside={<NotePanel title={TEXT.notRank} text={TEXT.notRankText} />}>
        <div className={styles.form}>
          <WorkHead
            back={apps}
            title={TEXT.notChosen}
            lede={TEXT.postClosed(organiser.name, event.title, formatDayMonth(quote.decidedAt ?? job.closesAt))}
            tag={<Tag tone="plain">{TEXT.closed}</Tag>}
          />
          <Card title={TEXT.whatHappened}>
            <p className={styles.text}>{TEXT.happened(quote.priceLkr, job.budgetMinLkr, job.budgetMaxLkr)}</p>
            <p className={styles.textMuted}>{TEXT.private}</p>
          </Card>
          <div className={styles.actions}>
            <Link href={routes.vendorArea.jobs} className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
              {TEXT.findSimilar}
            </Link>
            <Link href={apps} className={forms.bigButton}>
              {TEXT.backToApps}
            </Link>
          </div>
        </div>
      </Columns>
    );
  }

  // ---------- F57: the post ----------
  const saved = (job.savedBy ?? []).includes(me.id);
  const withdrawn = (job.withdrawn ?? []).find((w) => w.providerId === me.id);
  const left = daysFrom(now, job.closesAt);
  const inDistricts = me.districts.includes(job.district);
  const aside = (
    <>
      <OrganiserCheck organiser={organiser} title={TEXT.checkOrganiser} short />
      <Panel title={TEXT.deadline}>
        <p className={styles.deadline}>{open ? TEXT.days(left) : TEXT.closed}</p>
        <p className={styles.rowSub}>{open ? TEXT.leftToQuote(formatShortDate(job.closesAt)) : TEXT.closedOn(formatShortDate(job.closesAt))}</p>
      </Panel>
    </>
  );
  return (
    <Columns aside={aside}>
      <div className={styles.form}>
        <WorkHead
          back={routes.vendorArea.jobs}
          title={job.title}
          lede={TEXT.posted(organiser.name, event.title, formatDayMonth(job.postedAt))}
          tag={open ? <Tag tone="good">{TEXT.open}</Tag> : <Tag tone="plain">{TEXT.closed}</Tag>}
        />
        <ul className={styles.jobChips}>
          <li className={ui.searchChip}>{job.category}</li>
          <li className={ui.searchChip}>{[event.venueName, job.district].filter(Boolean).join(", ")}</li>
          {job.category === me.category && <li className={`${ui.searchChip} ${styles.chipMatch}`}>{TEXT.matches}</li>}
          {inDistricts && <li className={`${ui.searchChip} ${styles.chipMatch}`}>{TEXT.inDistricts}</li>}
        </ul>
        {query.error === "closed" && (
          <p className={forms.alert} role="alert">
            {TEXT.closedError}
          </p>
        )}
        {withdrawn && <Banner tone="info" title={TEXT.withdrew(formatShortDate(withdrawn.at))} detail={open ? TEXT.withdrewText : undefined} />}
        {!open && !withdrawn && <Banner tone="info" title={TEXT.closedBanner} detail={TEXT.closedText} />}
        <Card title={TEXT.theJob}>
          <Facts
            rows={[
              [TEXT.event, <Link key="event" href={routes.vendorArea.event(event.id)} className={styles.factLink}>{[event.title, day(job.date), [clock(job.startTime), clock(job.endTime)].filter(Boolean).join(" – ")].filter(Boolean).join(" · ")}</Link>],
              [TEXT.venue, [event.venueName, job.district].filter(Boolean).join(", ")],
              [TEXT.budgetRange, `${lkr(job.budgetMinLkr)} – ${job.budgetMaxLkr.toLocaleString("en-GB")}`],
              [TEXT.quotesBy, `${day(colomboDay(job.closesAt))} · ${formatTime(job.closesAt)}`],
              [TEXT.quotesSoFar, String(job.quotes.length)],
            ]}
          />
        </Card>
        <Card title={TEXT.brief}>
          <Facts rows={TEXT.briefRows.map(([key, label]) => [label, job.brief[key]])} />
        </Card>
        <div className={`${styles.actions} ${styles.actionsJob}`}>
          {open ? (
            <Link href={routes.vendorArea.apply(job.id)} className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
              {withdrawn ? TEXT.applyAgain : TEXT.apply}
            </Link>
          ) : (
            <button type="button" disabled className={`${forms.bigButton} ${styles.locked}`}>
              {TEXT.apply}
            </button>
          )}
          <form action={toggleSaveJob.bind(null, job.id)}>
            <input type="hidden" name="back" value={routes.vendorArea.job(job.id)} />
            <button type="submit" aria-pressed={saved} className={forms.bigButton}>
              {saved ? TEXT.saved : TEXT.save}
            </button>
          </form>
          <Link href={`${routes.vendorArea.event(event.id)}?tab=qa`} className={forms.bigButton}>
            {TEXT.ask}
          </Link>
        </div>
      </div>
    </Columns>
  );
}
