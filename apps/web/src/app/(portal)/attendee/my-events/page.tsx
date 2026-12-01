import type { Metadata } from "next";
import Link from "next/link";
import Chip, { type ChipTone } from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import shell from "@/components/portal/PortalShell.module.css";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { dayWithYear, eventDay, myEventsTab, reviewWindow } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { MyEvent } from "@/lib/data/attendee-types";
import { formatCount } from "@/lib/format";
import { clock, day, daysUntil, lkr, stars } from "@/lib/provider";
import { routes } from "@/lib/routes";
import { goToEvent, removeEvent } from "./actions";

export const metadata: Metadata = { title: "My events" };

const TEXT = {
  title: "My events",
  lede: "Events you marked Going or Interested",
  tabsLabel: "Which events",
  tabs: { upcoming: "Upcoming", interested: "Interested", past: "Past" },
  tabLabel: (name: string, n: number) => `${name} (${formatCount(n)})`,
  none: "No events here.",
  emptyTitle: "No events yet",
  emptyText: "Events you mark Going or Interested show up here.",
  gone: "That event isn't on your list any more.",
  // C09
  tonightWord: "Tonight",
  todayWord: "Today",
  postponedTo: (when: string) => `Postponed to ${when}`,
  was: (when: string) => `Was ${when}`,
  chip: {
    late: (time: string) => `Running late · now ${time}`,
    onTime: "On time",
    postponed: "Postponed",
    cancelled: "Cancelled",
  },
  button: { map: "Map", groupChat: "Group chat", seeChange: "See change", details: "Details", addToCalendar: "Add to calendar", qa: "Q&A" },
  tonight: "Tonight",
  startsAt: (time: string) => `Starts ${time}`,
  nothingTonight: "Nothing on tonight.",
  knowBeforeYouGo: "Know before you go",
  // C42
  free: "Free",
  friendGoing: (name: string) => `${name} is going`,
  friendsGoing: (n: number) => `${formatCount(n)} friend${n === 1 ? "" : "s"} going`,
  going: "Going",
  remove: "Remove",
  interestedNote: "Interested is just for you. Mark Going to join the group chat and get live updates.",
  goingLabel: (title: string) => `Going to ${title}`,
  removeLabel: (title: string) => `Remove ${title}`,
  // C43
  reviewOpen: (days: number) => `Review open · ${days} day${days === 1 ? "" : "s"} left`,
  reviewed: "Reviewed",
  starsLabel: (n: number) => `${n} out of 5 stars`,
  reviewClosed: "Review closed",
  reviewClosedLower: "review closed",
  reviewThis: "Review this event",
  seeReview: "See review",
  reviews: "Reviews",
  reviewsText: "You can review an event you marked Going before it started. Reviews open when it ends and close 14 days later.",
  myReviews: "My reviews",
} as const;

type Tab = keyof typeof TEXT.tabs;
const TABS = Object.keys(TEXT.tabs) as Tab[];

// The group chat opens in the month before an event; further out, the row offers the calendar
// instead. Our reading of C09, which shows both.
const GROUP_CHAT_DAYS = 30;

type Props = { searchParams: Promise<{ tab?: string; error?: string }> };

// My events (Figma C09 upcoming, C42 interested, C43 past): what the attendee marked Going or
// Interested, with tonight's event or the review rules on the right.
export default async function MyEventsPage({ searchParams }: Props) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const { tab: asked, error } = await searchParams;
  const tab: Tab = TABS.find((t) => t === asked) ?? "upcoming";
  const now = new Date();

  if (!state) {
    return (
      <>
        <Header />
        <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />
      </>
    );
  }

  const inTab = (t: Tab) => state.events.filter((e) => myEventsTab(e, now) === t);
  // upcoming soonest first, past newest first; interested in the order they were added, as in C42
  const byDay = (a: MyEvent, b: MyEvent) => eventDay(a).localeCompare(eventDay(b));
  const shown =
    tab === "upcoming" ? inTab(tab).sort(byDay) : tab === "past" ? inTab(tab).sort((a, b) => byDay(b, a)) : inTab(tab);
  const tonight = inTab("upcoming").find((e) => e.change?.kind !== "cancelled" && daysUntil(eventDay(e), now) === 0);

  const aside =
    tab === "past" ? (
      <Panel title={TEXT.reviews}>
        <p className={styles.foot}>{TEXT.reviewsText}</p>
        <Link href={routes.attendeeArea.reviews} className={ui.wideButton}>
          {TEXT.myReviews}
        </Link>
      </Panel>
    ) : (
      <TonightPanel event={tonight} chatId={tonight ? state.conversations.find((c) => c.kind === "group" && c.withId === tonight.id)?.id : undefined} />
    );

  return (
    <Columns aside={aside}>
      <Header />
      <Tabs
        label={TEXT.tabsLabel}
        current={tab}
        tabs={TABS.map((t) => ({
          key: t,
          label: TEXT.tabLabel(TEXT.tabs[t], inTab(t).length),
          href: t === "upcoming" ? routes.attendeeArea.myEvents : `${routes.attendeeArea.myEvents}?tab=${t}`,
        }))}
      />
      {error === "gone" && (
        <p role="alert" className={`${styles.banner} ${styles.warnBanner}`}>
          {TEXT.gone}
        </p>
      )}
      {shown.length === 0 ? (
        <p className={ui.muted}>{TEXT.none}</p>
      ) : (
        <ul className={ui.rows} aria-label={TEXT.tabs[tab]}>
          {shown.map((e) => (
            <li key={e.id}>
              {tab === "upcoming" && <UpcomingRow event={e} now={now} />}
              {tab === "interested" && <InterestedRow event={e} />}
              {tab === "past" && <PastRow event={e} now={now} />}
            </li>
          ))}
        </ul>
      )}
      {tab === "interested" && <p className={ui.muted}>{TEXT.interestedNote}</p>}
    </Columns>
  );
}

function Header() {
  return (
    <header className={hiring.pageHeadText}>
      <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
      <p className={hiring.lede}>{TEXT.lede}</p>
    </header>
  );
}

// One event: its photo, title and lines on the left, its buttons on the right. The title opens the
// event page (C07).
function EventRow({ event, lines, actions }: { event: MyEvent; lines: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className={`${styles.bigRow} ${attendee.eventRow}`}>
      <Thumb size={96} height={76} shape="image" />
      <div className={ui.rowText}>
        <h2 className={ui.rowTitle}>
          <Link href={routes.attendeeArea.event(event.id)} className={styles.plainLink}>
            {event.title}
          </Link>
        </h2>
        {lines}
      </div>
      {actions && <div className={attendee.rowActions}>{actions}</div>}
    </div>
  );
}

// "Tonight · 6:00 PM · Viharamahadevi Park", or how the organiser changed it, with its status (C09).
function UpcomingRow({ event: e, now }: { event: MyEvent; now: Date }) {
  const days = daysUntil(eventDay(e), now);
  let line: string;
  let chip: [ChipTone, string];
  let button: string;
  // the event page by default; the map tonight, or Add to calendar further out
  let href: string = routes.attendeeArea.event(e.id);
  if (e.change?.kind === "postponed") {
    line = `${TEXT.postponedTo(day(e.change.newDate))} · ${e.venue}`;
    chip = ["warn", TEXT.chip.postponed];
    button = TEXT.button.seeChange;
  } else if (e.change?.kind === "cancelled") {
    line = `${TEXT.was(day(e.date))} · ${e.venue}`;
    chip = ["danger", TEXT.chip.cancelled];
    button = TEXT.button.details;
  } else {
    const start = e.startTime;
    const when = days === 0 ? (start && start >= "17:00" ? TEXT.tonightWord : TEXT.todayWord) : day(e.date);
    line = [when, start ? clock(start) : null, e.venue].filter(Boolean).join(" · ");
    chip = e.change?.kind === "late" ? ["warn", TEXT.chip.late(clock(e.change.newTime))] : ["good", TEXT.chip.onTime];
    button = days === 0 ? TEXT.button.map : days <= GROUP_CHAT_DAYS ? TEXT.button.groupChat : TEXT.button.addToCalendar;
    if (days === 0) href = routes.attendeeArea.venueMap(e.id);
    else if (days > GROUP_CHAT_DAYS) href = `${routes.attendeeArea.event(e.id)}?dialog=calendar`;
  }
  return (
    <EventRow
      event={e}
      lines={
        <>
          <span className={hiring.sub}>{line}</span>
          <span className={styles.inline}>
            <Chip tone={chip[0]}>{chip[1]}</Chip>
          </span>
        </>
      }
      actions={
        <Link href={href} className={ui.rowButton}>
          {button}
        </Link>
      }
    />
  );
}

// "Sun 13 Dec · Race Course Grounds · Free", who's going, and Going or Remove (C42).
function InterestedRow({ event: e }: { event: MyEvent }) {
  const price = e.priceLkr === null ? null : e.priceLkr === 0 ? TEXT.free : lkr(e.priceLkr);
  const friends =
    e.friendsGoing === 1 && e.friendName ? TEXT.friendGoing(e.friendName) : e.friendsGoing > 0 ? TEXT.friendsGoing(e.friendsGoing) : null;
  return (
    <EventRow
      event={e}
      lines={
        <>
          <span className={hiring.sub}>{[day(e.date), e.venue, price].filter(Boolean).join(" · ")}</span>
          {friends && <span className={hiring.sub}>{friends}</span>}
        </>
      }
      actions={
        <>
          <form action={goToEvent.bind(null, e.id)}>
            <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`} aria-label={TEXT.goingLabel(e.title)}>
              {TEXT.going}
            </button>
          </form>
          <form action={removeEvent.bind(null, e.id)}>
            <button type="submit" className={ui.rowButton} aria-label={TEXT.removeLabel(e.title)}>
              {TEXT.remove}
            </button>
          </form>
        </>
      }
    />
  );
}

// "Fri 4 Dec · Lionel Wendt" and where reviewing it stands (C43).
function PastRow({ event: e, now }: { event: MyEvent; now: Date }) {
  const reviewing = reviewWindow(e, now);
  let review: React.ReactNode;
  let button: React.ReactNode = null;
  // an event from an earlier year shows just its stars, without "review closed" or a button (C43's
  // Colombo Music Fest 2025)
  const earlierYear = dayWithYear(e.date, now) !== day(e.date);
  if (e.review) {
    review = (
      <>
        {`${TEXT.reviewed} `}
        <span aria-hidden="true">{stars(e.review.stars)}</span>
        <span className={shell.srOnly}>{TEXT.starsLabel(e.review.stars)}</span>
        {reviewing.open || earlierYear ? null : ` · ${TEXT.reviewClosedLower}`}
      </>
    );
    if (!earlierYear)
      button = (
        <Link href={routes.attendeeArea.reviews} className={ui.rowButton}>
          {TEXT.seeReview}
        </Link>
      );
  } else if (reviewing.open) {
    review = <strong>{TEXT.reviewOpen(reviewing.daysLeft)}</strong>;
    button = (
      <Link href={routes.attendeeArea.writeReview(e.id)} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
        {TEXT.reviewThis}
      </Link>
    );
  } else {
    review = TEXT.reviewClosed;
  }
  return (
    <EventRow
      event={e}
      lines={
        <>
          <span className={hiring.sub}>{`${dayWithYear(e.date, now)} · ${e.venue}`}</span>
          <span className={hiring.sub}>{review}</span>
        </>
      }
      actions={button}
    />
  );
}

// Tonight's event with its live status, quick links and the organiser's note (C09, C42). chatId is
// the event's group chat (C14), when the attendee is in it.
function TonightPanel({ event: e, chatId }: { event: MyEvent | undefined; chatId?: string }) {
  if (!e) return <Panel title={TEXT.tonight} empty={TEXT.nothingTonight} />;
  const late = e.change?.kind === "late" ? e.change.newTime : null;
  const status = late ? TEXT.chip.late(clock(late)) : e.startTime ? TEXT.startsAt(clock(e.startTime)) : TEXT.chip.onTime;
  return (
    <Panel title={TEXT.tonight}>
      <div className={`${styles.banner} ${late ? styles.warnBanner : ""}`}>
        <span className={styles.dot} aria-hidden="true" />
        <span className={styles.bannerText}>
          <span className={ui.rowTitle}>{e.title}</span>
          <span className={hiring.sub}>{status}</span>
        </span>
      </div>
      <div className={attendee.threeButtons}>
        <Link href={routes.attendeeArea.venueMap(e.id)} className={ui.wideButton}>
          {TEXT.button.map}
        </Link>
        <MaybeLink href={chatId ? `${routes.attendeeArea.messages}?c=${encodeURIComponent(chatId)}` : undefined} className={ui.wideButton}>
          {TEXT.button.groupChat}
        </MaybeLink>
        <Link href={`${routes.attendeeArea.event(e.id)}?tab=qa`} className={ui.wideButton}>
          {TEXT.button.qa}
        </Link>
      </div>
      {e.knowBeforeYouGo && (
        <div className={ui.rowText}>
          <h3 className={ui.rowTitle}>{TEXT.knowBeforeYouGo}</h3>
          <p className={styles.foot}>{e.knowBeforeYouGo}</p>
        </div>
      )}
    </Panel>
  );
}
