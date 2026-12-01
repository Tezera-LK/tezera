import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { eventDay, myEventsTab } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import { formatList } from "@/lib/format";
import { daysUntil, day } from "@/lib/provider";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Review posted" };

const TEXT = {
  back: "‹ Back",
  thanks: "Thanks, your review is up",
  line: (title: string, stars: number) => `${title} · ★ ${stars}`,
  stalls: (names: string) => ` · and a rating for ${names}`,
  seeMine: "See my reviews",
  backToEvents: "Back to my events",
  upNext: "Up next",
  tonight: "Tonight · reviews open after it ends",
  later: (date: string) => `${date} · reviews open after it ends`,
  nothingNext: "Nothing else coming up. Find something on Home.",
  emptyTitle: "Reviews aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

// Review posted (Figma C44): thanks, what was rated, and where to go next. On the right, the next
// event the attendee is going to.
export default async function ReviewPostedPage({ params }: { params: Promise<{ eventId: string }> }) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const { eventId } = await params;
  const e = state.events.find((x) => x.id === eventId);
  // only after a review is up
  if (!e?.review) notFound();
  const now = new Date();
  const r = routes.attendeeArea;
  const rated = e.stalls.filter((s) => e.review?.input?.stalls[s.id]).map((s) => s.name);
  const next = state.events
    .filter((x) => x.status === "going" && myEventsTab(x, now) === "upcoming")
    .sort((a, b) => eventDay(a).localeCompare(eventDay(b)))[0];

  const aside = (
    <Panel title={TEXT.upNext}>
      {next ? (
        <div className={hiring.whiteRow}>
          <Thumb size={40} radius={8} />
          <span className={ui.rowText}>
            <Link href={routes.attendeeArea.event(next.id)} className={`${ui.rowTitle} ${provider.plainLink}`}>
              {next.title}
            </Link>
            <span className={hiring.sub}>{daysUntil(eventDay(next), now) === 0 ? TEXT.tonight : TEXT.later(day(eventDay(next)))}</span>
          </span>
        </div>
      ) : (
        <p className={provider.foot}>{TEXT.nothingNext}</p>
      )}
    </Panel>
  );

  return (
    <Columns aside={aside}>
      <Link href={r.reviews} className={`${ui.rowButton} ${attendee.backButton}`}>
        {TEXT.back}
      </Link>
      <section className={attendee.done} aria-labelledby="review-done">
        <span className={`${attendee.tick} ${attendee.bigTick}`} aria-hidden="true">
          ✓
        </span>
        <h1 id="review-done" className={hiring.pageTitle}>
          {TEXT.thanks}
        </h1>
        <p className={hiring.lede}>
          {TEXT.line(e.title, e.review.stars)}
          {rated.length > 0 && TEXT.stalls(formatList(rated))}
        </p>
        <div className={attendee.pairButtons}>
          <Link href={`${r.reviews}?posted=${encodeURIComponent(e.id)}`} className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.seeMine}
          </Link>
          <Link href={`${r.myEvents}?tab=past`} className={forms.bigButton}>
            {TEXT.backToEvents}
          </Link>
        </div>
      </section>
    </Columns>
  );
}
