import type { Metadata } from "next";
import Link from "next/link";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import ReportDialog from "@/components/portal/attendee/ReportDialog";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import shell from "@/components/portal/PortalShell.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { dayWithYear, eventDay, myEventsTab, reviewClosesOn, reviewWindow } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { MyEvent } from "@/lib/data/attendee-types";
import { newestFirst } from "@/lib/format";
import { daysUntil, day } from "@/lib/provider";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Reviews" };

const TEXT = {
  title: "Reviews",
  lede: "Reviews you wrote, and events waiting for one",
  posted: (title: string) => `Your review of ${title} is up`,
  editUntil: (date: string) => `You can edit it until ${date}`,
  tabsLabel: "Your reviews",
  written: (n: number) => `Written (${n})`,
  waiting: (n: number) => `Waiting (${n})`,
  heading: (title: string, organiser: string) => `${title} · ${organiser}`,
  stars: (n: number) => `★ ${n}`,
  starsLabel: (n: number) => `${n} out of 5 stars`,
  editable: (days: number) => `editable for ${days} more ${days === 1 ? "day" : "days"}`,
  editableToday: "editable until tonight",
  edit: "Edit",
  closed: "Closed",
  noText: "No written review, just scores.",
  reply: (from: string) => `Reply from ${from}`,
  noneWritten: "You haven’t reviewed an event yet. Events you marked Going can be reviewed for 14 days after they end.",
  waitingLine: (days: number) => `Review open · ${days} ${days === 1 ? "day" : "days"} left`,
  draft: "Draft saved",
  write: "Write a review",
  carryOn: "Carry on",
  noneWaiting: "Nothing waiting.",
  // side panels
  waitingTitle: "Waiting for your review",
  opensTonight: (title: string) => `${title} opens for reviews after it ends tonight.`,
  unfairTitle: "Someone reviewed unfairly?",
  unfairText: "Report a review that breaks the rules. An admin checks it.",
  report: "Report a review",
  emptyTitle: "Reviews aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

type Query = { tab?: string; posted?: string; dialog?: string; error?: string };

// My reviews (Figma C47): what the attendee wrote, newest first, with how long each can still be
// edited and the organiser's reply; and events still waiting for a review. ?posted= says one just
// went up; ?dialog=report reports someone else's review (C58).
export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const query = await searchParams;
  const now = new Date();
  const r = routes.attendeeArea;

  const going = state.events.filter((e) => e.status === "going");
  const written = going.filter((e) => e.review).sort((a, b) => newestFirst(a.review?.at, b.review?.at));
  const waiting = going.filter((e) => !e.review && reviewWindow(e, now).open);
  const tab = query.tab === "waiting" ? "waiting" : "written";
  const here = tab === "waiting" ? `${r.reviews}?tab=waiting` : r.reviews;
  const posted = query.posted ? written.find((e) => e.id === query.posted) : undefined;
  const tonight = going.find((e) => myEventsTab(e, now) === "upcoming" && daysUntil(eventDay(e), now) === 0);

  const aside = (
    <>
      <Panel title={TEXT.waitingTitle}>
        {waiting.length === 0 ? (
          <p className={provider.foot}>
            {TEXT.noneWaiting}
            {tonight && ` ${TEXT.opensTonight(tonight.title)}`}
          </p>
        ) : (
          <ul className={ui.rows}>
            {waiting.map((e) => (
              <li key={e.id}>
                <WaitingRow event={e} now={now} white />
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={TEXT.unfairTitle}>
        <p className={provider.foot}>{TEXT.unfairText}</p>
        <Link href={`${here}${here.includes("?") ? "&" : "?"}dialog=report`} scroll={false} className={ui.wideButton}>
          {TEXT.report}
        </Link>
      </Panel>
    </>
  );

  return (
    <Columns aside={aside}>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.lede}</p>
      </header>
      {posted && (
        <div className={attendee.goodNote} role="status">
          <span className={provider.dot} aria-hidden="true" />
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{TEXT.posted(posted.title)}</span>
            <span className={hiring.sub}>{TEXT.editUntil(day(reviewClosesOn(posted)))}</span>
          </span>
        </div>
      )}
      <Tabs
        label={TEXT.tabsLabel}
        current={tab}
        tabs={[
          { key: "written", label: TEXT.written(written.length), href: r.reviews },
          { key: "waiting", label: TEXT.waiting(waiting.length), href: `${r.reviews}?tab=waiting` },
        ]}
      />
      {tab === "written" ? (
        written.length === 0 ? (
          <p className={ui.muted}>{TEXT.noneWritten}</p>
        ) : (
          <ul className={ui.rows}>
            {written.map((e) => (
              <li key={e.id}>
                <WrittenCard event={e} now={now} />
              </li>
            ))}
          </ul>
        )
      ) : waiting.length === 0 ? (
        <p className={ui.muted}>{TEXT.noneWaiting}</p>
      ) : (
        <ul className={ui.rows}>
          {waiting.map((e) => (
            <li key={e.id}>
              <WaitingRow event={e} now={now} />
            </li>
          ))}
        </ul>
      )}

      {query.dialog === "report" && <ReportDialog subject={{ what: "A review someone wrote" }} here={`${here}${here.includes("?") ? "&" : "?"}dialog=report`} closeHref={here} kind="review" canBlock={false} error={query.error} />}
    </Columns>
  );
}

// One review the attendee wrote (C47): the event, day, stars, whether it can still be edited, the
// text and the organiser's reply.
function WrittenCard({ event: e, now }: { event: MyEvent; now: Date }) {
  if (!e.review) return null;
  const open = reviewWindow(e, now);
  const when = dayWithYear(eventDay(e), now);
  const editable = open.open ? (open.daysLeft === 0 ? TEXT.editableToday : TEXT.editable(open.daysLeft)) : null;
  return (
    <article className={attendee.reviewCard}>
      <div className={attendee.reviewCardHead}>
        <h2 className={ui.rowTitle}>{TEXT.heading(e.title, e.organiser)}</h2>
        {open.open ? (
          <Link href={routes.attendeeArea.writeReview(e.id)} className={ui.rowButton} aria-label={`${TEXT.edit} ${e.title}`}>
            {TEXT.edit}
          </Link>
        ) : (
          <Chip tone="neutral">{TEXT.closed}</Chip>
        )}
      </div>
      <p className={hiring.sub}>
        {`${when} · `}
        <span aria-hidden="true">{TEXT.stars(e.review.stars)}</span>
        <span className={shell.srOnly}>{TEXT.starsLabel(e.review.stars)}</span>
        {editable && ` · ${editable}`}
      </p>
      <p className={provider.foot}>{e.review.text || TEXT.noText}</p>
      {e.review.reply && (
        <div className={provider.greyRow}>
          <Thumb size={28} shape="round" />
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{TEXT.reply(e.review.reply.from)}</span>
            <span className={hiring.sub}>{e.review.reply.text}</span>
          </span>
        </div>
      )}
    </article>
  );
}

// An event waiting for a review: how long is left, a saved draft, and the button.
function WaitingRow({ event: e, now, white }: { event: MyEvent; now: Date; white?: boolean }) {
  const open = reviewWindow(e, now);
  return (
    <div className={`${white ? hiring.whiteRow : provider.bigRow} ${attendee.eventRow}`}>
      <span className={ui.rowText}>
        <span className={ui.rowTitle}>{e.title}</span>
        <span className={hiring.sub}>
          {open.open ? TEXT.waitingLine(open.daysLeft) : ""}
          {e.draft && ` · ${TEXT.draft}`}
        </span>
      </span>
      <Link href={routes.attendeeArea.writeReview(e.id)} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
        {e.draft ? TEXT.carryOn : TEXT.write}
      </Link>
    </div>
  );
}
