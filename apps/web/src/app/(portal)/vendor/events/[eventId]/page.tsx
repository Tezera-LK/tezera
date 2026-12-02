import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import BackLink from "@/components/portal/events/BackLink";
import CopyLink from "@/components/portal/events/CopyLink";
import events from "@/components/portal/events/EventPages.module.css";
import { entryLabel, whenLong } from "@/components/portal/events/eventText";
import forms from "@/components/portal/forms.module.css";
import shell from "@/components/portal/PortalShell.module.css";
import ui from "@/components/portal/ui.module.css";
import OrganiserPanel from "@/components/portal/vendor/OrganiserPanel";
import styles from "@/components/portal/vendor/Vendor.module.css";
import { ago, categoryWord, eventState, lkr, slotLine } from "@/components/portal/vendor/vendorText";
import { requireRole } from "@/lib/auth/session";
import { nextToPay, paymentStates, dayLabel as bookingDay } from "@/lib/bookings";
import { getMyProviderId, getProviderEvent } from "@/lib/data/portal";
import type { ApprovedStall, ProviderEvent, Question } from "@/lib/data/portal-types";
import { formatDayMonth, formatShortDate, newestFirst } from "@/lib/format";
import { routes } from "@/lib/routes";
import { applicationsOpen, isOpen, slotsLeft } from "@/lib/vendor-stalls";
import { askQuestion } from "../../actions";

export const metadata: Metadata = { title: "Event" };

const TEXT = {
  myStall: (number: string | null) => (number ? `My stall · ${number}` : "My stall"),
  myBooking: (service: string) => `My booking · ${service.toLowerCase()}`,
  seeInvitation: "See invitation",
  applicationSent: "Application sent",
  applyForStall: "Apply for a stall",
  ask: "Ask a question",
  share: "Share",
  copied: "Link copied",
  follow: "Follow",
  verified: "✓ Verified organiser",
  organiserLine: (rating: number | null, past: number) =>
    ["Organiser", rating !== null && `★ ${rating} from providers`, `${past} past ${past === 1 ? "event" : "events"}`].filter(Boolean).join(" · "),
  tabsLabel: "Event sections",
  tabs: { about: "About", lineup: "Line-up", vendors: "Stall vendors", qa: "Q&A" },
  vendorsTitle: (n: number) => `Stall vendors · ${n} confirmed`,
  findOnMap: "Find on map",
  you: "You",
  noVendors: "No stall vendors confirmed yet.",
  lineupTitle: "Line-up",
  shotList: "Line-up · your shot list",
  openBrief: "Open the brief",
  noLineup: "The organiser hasn't added a line-up yet.",
  questions: "Questions and answers",
  noQuestions: "No questions answered yet.",
  answeredBy: (name: string, answer: string) => `Answered by ${name}: ${answer}`,
  waitingOrganiser: "Waiting for the organiser",
  youAsked: "You asked",
  waiting: "Waiting",
  about: "About",
  entry: "Entry",
  ticketsOutside: "tickets outside Tezera",
  category: "Category",
  organiser: "Organiser",
  askTitle: "Ask the organiser",
  askLabel: "Your question",
  askPlaceholder: "Can vendors park inside the venue on the day?",
  askHint: "Questions and answers are public",
  post: "Post question",
  askError: "Write a question of 3 to 300 characters.",
  saveError: "That didn't save. Saving needs the backend (EN-03), which isn't connected yet.",
  venueMap: "Venue map",
  openMyStall: "Open my stall on the map",
  openMap: "Open the venue map",
  slots: "Stall slots",
  slotLeft: (type: string, n: number) => `${type} · ${n} left`,
  apply: "Apply",
  applyFor: (type: string) => `Apply for a ${type.toLowerCase()} stall`,
  closed: "Closed",
  full: "Full",
  yourBooking: "Your booking",
  confirmed: "Confirmed",
  due: "Due",
  overdue: "Overdue",
  allPaid: "All paid",
  allPaidLine: "Every instalment is paid",
  dueLine: (amount: number, date: string) => `${lkr(amount)} · due ${date}`,
  message: (name: string) => `Message ${name}`,
  board: "Event board",
  boardText: (n: number, vendor: boolean) =>
    `${n} ${n === 1 ? "post" : "posts"} · ${vendor ? "vendors share setup tips here." : "crew and vendors share tips here."}`,
  openBoard: "Open board",
  status: "Event status",
  updated: (day: string) => `Last updated by the organiser ${day}`,
  privateTitle: "Private question?",
  privateText: "Use chat for anything about your booking.",
} as const;

type Tab = "about" | "lineup" | "vendors" | "qa";
const TABS: Tab[] = ["about", "lineup", "vendors", "qa"];

type Props = { params: Promise<{ eventId: string }>; searchParams: Promise<{ tab?: string; error?: string }> };

// An event as a vendor or freelancer sees it from the portal (Figma V07, V88, V89 for vendors;
// F07, F88, F89 for freelancers), with their own stall or booking on it. The public page
// (/events/<id>) stays as it is. ?tab= picks About (V88), Line-up, Stall vendors (V07) or Q&A
// (V89); a vendor starts on Stall vendors and a freelancer on Line-up, as their frames do.
export default async function ProviderEventPage({ params, searchParams }: Props) {
  // this page's own check: the layout's check doesn't re-run when you move between pages inside it
  const session = await requireRole("vendor", "freelancer");
  const { eventId } = await params;
  const query = await searchParams;
  const [data, myId] = await Promise.all([getProviderEvent(session, eventId), getMyProviderId(session)]);
  if (!data) notFound();

  const vendor = session.role === "vendor";
  const tab: Tab = TABS.includes(query.tab as Tab) ? (query.tab as Tab) : vendor ? "vendors" : "lineup";
  // the role's "home" tab has the tall photo, the chips and the organiser row (V07, F07)
  const home = vendor ? tab === "vendors" : tab === "lineup";
  const { event, organiser } = data;
  const base = routes.vendorArea.event(event.id);
  const tabHref = (t: Tab) => `${base}?tab=${t}`;
  const questions = shownQuestions(event.questions, myId);
  const state = eventState(event);

  const aside =
    tab === "qa" ? (
      <PrivatePanel organiserName={organiser.name} />
    ) : home && vendor ? (
      <>
        <MapPanel stall={data.myStall} />
        <OrganiserPanel organiser={organiser} />
        <SlotsPanel data={data} />
      </>
    ) : home ? (
      <>
        {data.myBooking && <BookingPanel data={data} />}
        <OrganiserPanel organiser={organiser} />
        <BoardPanel posts={data.boardPosts} vendor={false} />
      </>
    ) : (
      <>
        <BoardPanel posts={data.boardPosts} vendor={vendor} />
        <StatusPanel data={data} />
      </>
    );

  return (
    <Columns aside={aside}>
      <div className={styles.stack}>
        <BackLink href={vendor ? routes.vendorArea.stalls : routes.vendorTools} className={styles.back} />

        <div className={styles.photo}>
          <Thumb size={744} height={home ? 260 : 200} shape="image" />
        </div>

        <div>
          {home && (
            <div className={styles.chips}>
              <span className={ui.searchChip}>{data.myStall?.type ?? categoryWord(event)}</span>
              <Chip tone={state.tone} dot={state.dot}>
                {state.label}
              </Chip>
              {organiser.verified && <span className={`${ui.searchChip} ${styles.pillBlue}`}>{TEXT.verified}</span>}
            </div>
          )}
          <h1 className={`${styles.title} ${home ? "" : styles.titleFirst}`}>{event.title}</h1>
          <p className={styles.meta}>{[whenLong(event), event.address || event.venueName].filter(Boolean).join(" · ")}</p>
        </div>

        {home && (
          <div className={`${ui.row} ${styles.organiserRow} ${styles.afterMeta}`}>
            <Thumb size={40} shape="round" />
            <span className={ui.rowText}>
              <Link href={routes.organiser(organiser.id)} className={`${ui.rowTitle} ${styles.organiserName}`}>
                {`${organiser.name}${organiser.verified ? " ✓" : ""}`}
              </Link>
              <span className={ui.muted}>{TEXT.organiserLine(organiser.rating, organiser.pastEvents)}</span>
            </span>
            {/* following organisers is the feed slice's */}
            <MaybeLink className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>{TEXT.follow}</MaybeLink>
          </div>
        )}

        <div className={`${styles.buttons} ${home ? "" : styles.afterMeta}`}>
          <MainButton data={data} vendor={vendor} />
          <Link href={tabHref("qa")} scroll={false} className={shell.button}>
            {TEXT.ask}
          </Link>
          <CopyLink path={routes.event(event.id)} label={TEXT.share} copied={TEXT.copied} className={`${shell.button} ${styles.shareButton}`} />
        </div>

        <Tabs
          label={TEXT.tabsLabel}
          current={tab}
          tabs={TABS.map((t) => ({ key: t, label: TEXT.tabs[t], href: tabHref(t) }))}
        />

        {tab === "vendors" && (
          <>
            <VendorsSection vendors={data.vendors} myStall={data.myStall} />
            <QuestionsPreview questions={questions} organiserName={organiser.name} myId={myId} askHref={tabHref("qa")} />
          </>
        )}
        {tab === "lineup" &&
          (vendor ? (
            <LineupCard data={data} />
          ) : (
            <>
              <ShotList data={data} />
              <QuestionsPreview questions={questions} organiserName={organiser.name} myId={myId} askHref={tabHref("qa")} />
            </>
          ))}
        {tab === "about" && (
          <>
            <AboutCard data={data} />
            <LineupCard data={data} />
          </>
        )}
        {tab === "qa" && (
          <>
            <AskCard eventId={event.id} error={query.error} />
            {questions.length > 0 && (
              <ul className={ui.rows}>
                {questions.map((q) => (
                  <QuestionRow key={q.id} question={q} organiserName={organiser.name} myId={myId} full />
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Columns>
  );
}

// What the event page lists under Q&A: answered questions, and the ones you asked that are still
// waiting. Other people's unanswered questions stay with the organiser (O15). Newest first.
function shownQuestions(all: Question[], myId: string | null): Question[] {
  return all
    .filter((q) => q.answer || (myId !== null && q.askedById === myId))
    .sort((a, b) => newestFirst(a.answeredAt ?? a.askedAt, b.answeredAt ?? b.askedAt));
}

// The green button: your stall (V07) or booking (F07), or what you can do about a stall here.
// The booking opens its record (F13); your stall opens your listing there (V15).
function MainButton({ data, vendor }: { data: ProviderEvent; vendor: boolean }) {
  const primary = `${shell.button} ${shell.buttonPrimary}`;
  if (!vendor) {
    return data.myBooking ? (
      <Link href={routes.vendorArea.booking(data.myBooking.id)} className={primary}>
        {TEXT.myBooking(data.myBooking.brief.service)}
      </Link>
    ) : null;
  }
  if (data.myStall) {
    return (
      <Link href={routes.vendorArea.listingFor(data.event.id)} className={primary}>
        {TEXT.myStall(data.myStall.number)}
      </Link>
    );
  }
  if (data.myInvitation) {
    return (
      <Link href={`${routes.vendorArea.stalls}?tab=invitations&invitation=${data.myInvitation.id}`} className={primary}>
        {TEXT.seeInvitation}
      </Link>
    );
  }
  if (data.myApplication) {
    return (
      <Link href={`${routes.vendorArea.stalls}?tab=applications`} className={primary}>
        {TEXT.applicationSent}
      </Link>
    );
  }
  if (applicationsOpen(data.event, data.slots)) {
    return (
      <Link href={`${routes.vendorArea.stalls}?dialog=apply&event=${encodeURIComponent(data.event.id)}`} className={primary}>
        {TEXT.applyForStall}
      </Link>
    );
  }
  return null;
}

// "Stall vendors · 14 confirmed" (V07): each stall with its number, yours first and marked "You".
// The venue map is its own slice (V15, O11), so "Find on map" doesn't click yet.
function VendorsSection({ vendors, myStall }: { vendors: ApprovedStall[]; myStall: ApprovedStall | null }) {
  const sorted = [...vendors].sort(
    (a, b) =>
      Number(b.id === myStall?.id) - Number(a.id === myStall?.id) ||
      // stalls without a number yet go last
      Number(a.number === null) - Number(b.number === null) ||
      (a.number ?? "").localeCompare(b.number ?? ""),
  );
  return (
    <section className={styles.section} aria-labelledby="vendors-title">
      <div className={ui.sectionHead}>
        <h2 id="vendors-title" className={ui.sectionTitle}>
          {TEXT.vendorsTitle(vendors.length)}
        </h2>
        <MaybeLink className={ui.textLink}>{TEXT.findOnMap}</MaybeLink>
      </div>
      {sorted.length === 0 ? (
        <p className={ui.muted}>{TEXT.noVendors}</p>
      ) : (
        <ul className={ui.rows}>
          {sorted.map((s) => {
            const mine = s.id === myStall?.id;
            return (
              <li key={s.id} className={`${ui.row} ${styles.row} ${mine ? styles.rowMine : ""}`}>
                <Thumb size={36} radius={6} />
                <span className={ui.rowText}>
                  <span className={ui.rowTitle}>{[s.number, s.vendor.name].filter(Boolean).join(" · ")}</span>
                  <span className={ui.muted}>{`${s.type} · ★ ${s.vendor.rating}`}</span>
                </span>
                <span className={styles.rowEnd}>
                  {mine && <span className={`${ui.searchChip} ${styles.pillGreen}`}>{TEXT.you}</span>}
                  <MaybeLink className={`${ui.searchChip} ${mine ? "" : styles.pillGrey}`}>{TEXT.findOnMap}</MaybeLink>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// "Questions and answers" under the list (V07, F07): the two newest, and "Ask a question".
function QuestionsPreview({
  questions,
  organiserName,
  myId,
  askHref,
}: {
  questions: Question[];
  organiserName: string;
  myId: string | null;
  askHref: string;
}) {
  return (
    <section className={styles.section} aria-labelledby="qa-title">
      <div className={ui.sectionHead}>
        <h2 id="qa-title" className={ui.sectionTitle}>
          {TEXT.questions}
        </h2>
        <Link href={askHref} scroll={false} className={ui.textLink}>
          {TEXT.ask}
        </Link>
      </div>
      {questions.length === 0 ? (
        <p className={ui.muted}>{TEXT.noQuestions}</p>
      ) : (
        <ul className={ui.rows}>
          {questions.slice(0, 2).map((q) => (
            <QuestionRow key={q.id} question={q} organiserName={organiserName} myId={myId} />
          ))}
        </ul>
      )}
    </section>
  );
}

// One question: answered ("Answered by Islander Events Lanka: …"), or yours and waiting, tinted with a
// "Waiting" tag (V89). `full` adds when, as the Q&A tab does ("· 3 days ago").
function QuestionRow({ question, organiserName, myId, full = false }: { question: Question; organiserName: string; myId: string | null; full?: boolean }) {
  const mine = myId !== null && question.askedById === myId;
  const waiting = !question.answer;
  const detail = question.answer
    ? [TEXT.answeredBy(organiserName, question.answer), full && question.answeredAt && ago(question.answeredAt)].filter(Boolean).join(" · ")
    : full
      ? `${TEXT.youAsked} · ${ago(question.askedAt)}`
      : TEXT.waitingOrganiser;
  return (
    <li className={`${ui.row} ${styles.row} ${full && mine && waiting ? styles.rowMine : ""}`}>
      <span className={ui.rowText}>
        <span className={ui.rowTitle}>{question.text}</span>
        <span className={ui.muted}>{detail}</span>
      </span>
      {full && waiting && <Chip tone="neutral">{TEXT.waiting}</Chip>}
    </li>
  );
}

// "Line-up · your shot list" (F07): the acts, each with its time, for the photographer to plan by.
// "Open the brief" opens it (F56) over the booking record.
function ShotList({ data }: { data: ProviderEvent }) {
  const { lineup } = data.event;
  return (
    <section className={styles.section} aria-labelledby="lineup-title">
      <div className={ui.sectionHead}>
        <h2 id="lineup-title" className={ui.sectionTitle}>
          {data.myBooking ? TEXT.shotList : TEXT.lineupTitle}
        </h2>
        {data.myBooking && (
          <Link href={`${routes.vendorArea.booking(data.myBooking.id)}?dialog=brief`} className={ui.textLink}>
            {TEXT.openBrief}
          </Link>
        )}
      </div>
      {lineup.length === 0 ? (
        <p className={ui.muted}>{TEXT.noLineup}</p>
      ) : (
        <ul className={ui.rows}>
          {lineup.map((item, i) => (
            <li key={i} className={`${ui.row} ${styles.lineupRowWhite}`}>
              <Thumb size={40} shape="round" />
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{actTime(item.time)}</span>
                <span className={ui.muted}>{item.act}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// "18:00" → "6:00 PM". Worked out by hand: a made-up date would pick up the old Sri Lanka
// offsets (+06:00 until 2006) when formatted in Asia/Colombo.
function actTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// "About" (V88, F88): the description, then Entry, Category and Organiser.
function AboutCard({ data }: { data: ProviderEvent }) {
  const { event } = data;
  const entry = entryLabel(event);
  const entryText = event.entry.kind === "paid" && entry && event.entry.ticketUrl ? `${entry} · ${TEXT.ticketsOutside}` : entry;
  const rows = [
    { label: TEXT.entry, value: entryText },
    { label: TEXT.category, value: event.category },
    { label: TEXT.organiser, value: data.organiser.name },
  ].filter((r) => r.value);
  return (
    <section className={styles.card} aria-labelledby="about-title">
      <h2 id="about-title" className={styles.cardTitle}>
        {TEXT.about}
      </h2>
      {(event.description || event.summary) && <p className={styles.text}>{event.description || event.summary}</p>}
      <dl className={events.facts}>
        {rows.map((r) => (
          <div key={r.label} style={{ display: "contents" }}>
            <dt>{r.label}</dt>
            <dd>{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// "Line-up" (V88): 60px rows of the page colour with a 40px circle, the time and the act.
function LineupCard({ data }: { data: ProviderEvent }) {
  const { lineup } = data.event;
  return (
    <section className={styles.card} aria-labelledby="lineup-card-title">
      <h2 id="lineup-card-title" className={styles.cardTitle}>
        {TEXT.lineupTitle}
      </h2>
      {lineup.length === 0 ? (
        <p className={ui.muted}>{TEXT.noLineup}</p>
      ) : (
        <ul className={styles.lineupRows}>
          {lineup.map((item, i) => (
            <li key={i} className={`${ui.row} ${styles.lineupRow}`}>
              <Thumb size={40} shape="round" />
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{actTime(item.time)}</span>
                <span className={ui.muted}>{item.act}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// "Ask the organiser" (V89, F89): a 76px box, "Questions and answers are public" and "Post question".
function AskCard({ eventId, error }: { eventId: string; error?: string }) {
  return (
    <section className={styles.card} aria-labelledby="ask-title">
      <h2 id="ask-title" className={styles.cardTitle}>
        {TEXT.askTitle}
      </h2>
      {error === "save" && (
        <p className={forms.alert} role="alert">
          {TEXT.saveError}
        </p>
      )}
      <form action={askQuestion.bind(null, eventId)} className={styles.askForm}>
        <label className={shell.srOnly} htmlFor="question">
          {TEXT.askLabel}
        </label>
        <textarea
          id="question"
          name="question"
          rows={2}
          required
          minLength={3}
          maxLength={300}
          placeholder={TEXT.askPlaceholder}
          aria-invalid={error === "question" ? true : undefined}
          aria-describedby={error === "question" ? "question-error" : undefined}
          className={`${forms.input} ${styles.askBox}`}
        />
        {error === "question" && (
          <p id="question-error" className={forms.error} role="alert">
            {TEXT.askError}
          </p>
        )}
        <div className={styles.askFoot}>
          <span className={ui.muted}>{TEXT.askHint}</span>
          <button type="submit" className={`${shell.button} ${shell.buttonPrimary}`}>
            {TEXT.post}
          </button>
        </div>
      </form>
    </section>
  );
}

// "Venue map" (V07): the map's picture and "Open my stall on the map". The map is its own slice.
function MapPanel({ stall }: { stall: ApprovedStall | null }) {
  return (
    <Panel title={TEXT.venueMap}>
      <span className={styles.mapThumb}>
        <Thumb size={308} height={150} shape="image" />
      </span>
      <MaybeLink className={ui.wideButton}>{stall?.number ? TEXT.openMyStall : TEXT.openMap}</MaybeLink>
    </Panel>
  );
}

// "Stall slots" (V07): each type with stalls left, its fee and closing day, and Apply while it's
// open and you have no stall, application or invitation here yet.
function SlotsPanel({ data }: { data: ProviderEvent }) {
  if (data.slots.length === 0) return null;
  const free = !data.myStall && !data.myApplication && !data.myInvitation && applicationsOpen(data.event, data.slots);
  return (
    <Panel title={TEXT.slots}>
      {data.slots.map((slot) => {
        const left = slotsLeft(slot);
        const open = isOpen(slot);
        return (
          <div key={slot.type} className={`${ui.row} ${styles.row}`}>
            <span className={ui.rowText}>
              <span className={ui.rowTitle}>{TEXT.slotLeft(slot.type, left)}</span>
              <span className={ui.muted}>{slotLine(slot)}</span>
            </span>
            {free && open ? (
              <Link
                href={`${routes.vendorArea.stalls}?dialog=apply&event=${encodeURIComponent(data.event.id)}&type=${slot.type}`}
                className={`${ui.rowButton} ${ui.rowButtonPrimary}`}
                aria-label={TEXT.applyFor(slot.type)}
              >
                {TEXT.apply}
              </Link>
            ) : (
              !open && <Chip tone="neutral">{left === 0 ? TEXT.full : TEXT.closed}</Chip>
            )}
          </div>
        );
      })}
    </Panel>
  );
}

// "Your booking" (F07): what you're booked for, its price and state, the next instalment, and
// "Message Islander Events Lanka". Messages and the booking page are later slices.
function BookingPanel({ data }: { data: ProviderEvent }) {
  const booking = data.myBooking!;
  const next = nextToPay(paymentStates(booking, data.bookingRecords, new Date()));
  const price = booking.quote?.priceLkr ?? booking.budgetLkr;
  return (
    <Panel title={TEXT.yourBooking}>
      <div className={`${ui.row} ${styles.bookingRow}`}>
        <Thumb size={36} radius={6} />
        <span className={ui.rowText}>
          <span className={ui.rowTitle}>{booking.brief.service}</span>
          <span className={ui.muted}>{`${bookingDay(booking.date)} · ${lkr(price)}`}</span>
        </span>
        <Chip tone="good" dot>
          {TEXT.confirmed}
        </Chip>
      </div>
      <div className={`${ui.row} ${styles.row}`}>
        <span className={ui.rowText}>
          <span className={ui.rowTitle}>{next ? next.label : TEXT.allPaid}</span>
          <span className={ui.muted}>
            {next ? TEXT.dueLine(next.amountLkr, next.due ? bookingDay(next.due) : formatDayMonth(booking.sentAt)) : TEXT.allPaidLine}
          </span>
        </span>
        {next && (
          <Chip tone={next.state === "overdue" ? "danger" : "warn"} dot>
            {next.state === "overdue" ? TEXT.overdue : TEXT.due}
          </Chip>
        )}
      </div>
      <MaybeLink className={ui.wideButton}>{TEXT.message(data.organiser.name)}</MaybeLink>
    </Panel>
  );
}

// "Event board" (V88, F07, F88): how many posts, and "Open board" (the board page for vendors
// and freelancers is a later slice).
function BoardPanel({ posts, vendor }: { posts: number; vendor: boolean }) {
  return (
    <Panel title={TEXT.board}>
      <p className={styles.panelText}>{TEXT.boardText(posts, vendor)}</p>
      <MaybeLink className={ui.wideButton}>{TEXT.openBoard}</MaybeLink>
    </Panel>
  );
}

// "Event status" (V88, F88): the organiser's live status and when they last changed the event.
function StatusPanel({ data }: { data: ProviderEvent }) {
  const state = eventState(data.event);
  return (
    <Panel title={TEXT.status}>
      <div className={`${ui.row} ${styles.row}`}>
        <span className={ui.rowText}>
          <span className={ui.rowTitle}>{state.label}</span>
          <span className={ui.muted}>{TEXT.updated(formatShortDate(data.event.editedAt))}</span>
        </span>
        <Chip tone={state.tone} dot={state.dot}>
          {state.label.split(" · ")[0]}
        </Chip>
      </div>
    </Panel>
  );
}

// "Private question?" (V89, F89): #d3dce4, a 14px title and "Message Islander Events Lanka".
function PrivatePanel({ organiserName }: { organiserName: string }) {
  return (
    <section className={`${shell.panel} ${styles.panelBlue}`} aria-labelledby="private-title">
      <h2 id="private-title" className={styles.panelSmallTitle}>
        {TEXT.privateTitle}
      </h2>
      <p className={styles.panelText}>{TEXT.privateText}</p>
      <MaybeLink className={ui.wideButton}>{TEXT.message(organiserName)}</MaybeLink>
    </section>
  );
}
