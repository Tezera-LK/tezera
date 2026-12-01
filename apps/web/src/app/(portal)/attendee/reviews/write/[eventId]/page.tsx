import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import ScoreSlider from "@/components/portal/attendee/ScoreSlider";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { EVENT_PARTS, REVIEW_DAYS, STALL_PARTS, dayWithYear, eventDay, reviewClosesOn, reviewWindow } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import { day } from "@/lib/provider";
import { routes } from "@/lib/routes";
import { saveReviewForLater, submitReview } from "../../actions";

export const metadata: Metadata = { title: "Review your event" };

const TEXT = {
  back: "‹ Back",
  title: "Review your event",
  lede: (title: string, date: string) => `${title} · ${date} · you marked Going`,
  closes: (days: number, date: string) => `Review window closes in ${days} ${days === 1 ? "day" : "days"}, on ${date}`,
  closesToday: (date: string) => `Review window closes today, ${date}`,
  oneEach: "One review per event · reviews show your name",
  editing: "You’re editing your review. Changes show straight away.",
  draft: "Your draft is filled in. Submit it when you’re ready.",
  organiser: (name: string) => `The organiser and event · ${name}`,
  write: "Write a review (optional)",
  writeHint: "What went well? What could be better?",
  stalls: "Stall vendors you visited",
  addStall: "+ Add a stall",
  noStalls: "No stalls yet. Add the ones you visited to rate them too.",
  scoresError: "Give each score a value from 1 to 5.",
  later: "Save for later",
  submit: "Submit review",
  update: "Save changes",
  rulesTitle: "Review rules",
  rules: [
    ["Only if you marked Going", "before the event started"],
    ["Opens after the event", `closes after ${REVIEW_DAYS} days`],
    ["One review per event", "you can edit it while it’s open"],
  ],
  closedTitle: "This event can’t be reviewed now",
  closedText: "Reviews open when an event you marked Going ends, and close 14 days later.",
  myReviews: "My reviews",
  emptyTitle: "Reviews aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

// Write a review (Figma C16): four scores for the organiser and event, an optional note, and three
// scores for each stall visited. Editing a posted review, or coming back to a draft, fills it in.
export default async function WriteReviewPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<{ error?: string }> }) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const { eventId } = await params;
  const { error } = await searchParams;
  const e = state.events.find((x) => x.id === eventId);
  if (!e) notFound();
  const now = new Date();
  const r = routes.attendeeArea;
  const reviewing = reviewWindow(e, now);

  const aside = (
    <Panel title={TEXT.rulesTitle}>
      <ul className={ui.rows}>
        {TEXT.rules.map(([title, sub]) => (
          <li key={title} className={hiring.whiteRow}>
            <span className={attendee.tick} aria-hidden="true">
              ✓
            </span>
            <span className={ui.rowText}>
              <span className={ui.rowTitle}>{title}</span>
              <span className={hiring.sub}>{sub}</span>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );

  if (e.status !== "going" || !reviewing.open) {
    return (
      <Columns aside={aside}>
        <Link href={`${r.myEvents}?tab=past`} className={`${ui.rowButton} ${attendee.backButton}`}>
          {TEXT.back}
        </Link>
        <EmptyState title={TEXT.closedTitle} description={TEXT.closedText} />
        <Link href={r.reviews} className={`${ui.wideButton} ${attendee.backButton}`}>
          {TEXT.myReviews}
        </Link>
      </Columns>
    );
  }

  // what to fill in: the posted review being edited, then a saved draft, then middle scores
  const input = e.review?.input ?? e.draft;
  const scores = input?.scores ?? { organisation: 3, value: 3, overall: 3, facilities: 0 };
  const closesOn = day(reviewClosesOn(e));

  return (
    <Columns aside={aside}>
      <Link href={`${r.myEvents}?tab=past`} className={`${ui.rowButton} ${attendee.backButton}`}>
        {TEXT.back}
      </Link>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.lede(e.title, dayWithYear(eventDay(e), now))}</p>
      </header>
      <div className={attendee.windowNote}>
        <span className={provider.dot} aria-hidden="true" />
        <span className={ui.rowText}>
          <span className={ui.rowTitle}>{reviewing.daysLeft === 0 ? TEXT.closesToday(closesOn) : TEXT.closes(reviewing.daysLeft, closesOn)}</span>
          <span className={hiring.sub}>{e.review ? TEXT.editing : e.draft ? TEXT.draft : TEXT.oneEach}</span>
        </span>
      </div>

      <form action={submitReview.bind(null, e.id)} className={forms.form}>
        <section className={attendee.reviewCard} aria-labelledby="review-event">
          <h2 id="review-event" className={ui.rowTitle}>
            {TEXT.organiser(e.organiser)}
          </h2>
          {EVENT_PARTS.map((part) => (
            <ScoreSlider key={part.key} name={part.key} label={part.label} defaultValue={scores[part.key]} optional={part.optional} />
          ))}
          <label className={forms.field}>
            <span className={forms.label}>{TEXT.write}</span>
            <textarea name="text" rows={4} maxLength={1000} defaultValue={input?.text ?? e.review?.text ?? ""} placeholder={TEXT.writeHint} className={forms.input} />
          </label>
        </section>

        <section className={attendee.reviewCard} aria-labelledby="review-stalls">
          <div className={attendee.reviewCardHead}>
            <h2 id="review-stalls" className={ui.rowTitle}>
              {TEXT.stalls}
            </h2>
            {/* picking stalls from the venue map (C35) is a later slice */}
            <MaybeLink className={ui.rowButton}>{TEXT.addStall}</MaybeLink>
          </div>
          {e.stalls.length === 0 && <p className={ui.muted}>{TEXT.noStalls}</p>}
          {e.stalls.map((stall) => (
            <fieldset key={stall.id} className={`${hiring.plainFieldset} ${provider.stack}`}>
              <legend className={provider.greyRow}>
                <Thumb size={32} radius={6} />
                <span className={ui.rowText}>
                  <span className={ui.rowTitle}>{stall.name}</span>
                  <span className={hiring.sub}>{stall.detail}</span>
                </span>
              </legend>
              {STALL_PARTS.map((part) => (
                <ScoreSlider key={part.key} name={`stall-${stall.id}-${part.key}`} label={part.label} defaultValue={input?.stalls[stall.id]?.[part.key] ?? 3} />
              ))}
            </fieldset>
          ))}
        </section>

        {error === "scores" && <p className={forms.error}>{TEXT.scoresError}</p>}
        <div className={attendee.pairButtons}>
          {/* a second button sends the same form to the draft action (no forms inside forms) */}
          {!e.review && (
            <button type="submit" formAction={saveReviewForLater.bind(null, e.id)} className={forms.bigButton}>
              {TEXT.later}
            </button>
          )}
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {e.review ? TEXT.update : TEXT.submit}
          </button>
        </div>
      </form>
    </Columns>
  );
}
