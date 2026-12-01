import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import shell from "@/components/portal/PortalShell.module.css";
import styles from "@/components/public/Events.module.css";
import GoingButton from "@/components/public/GoingButton";
import PhotoPlaceholder from "@/components/public/PhotoPlaceholder";
import { EVENT_STATUS_TAG } from "@/components/public/text";
import EmptyState from "@/components/states/EmptyState";
import { getPublicOrganiser } from "@/lib/data/public";
import type { EventSummary } from "@/lib/data/types";
import { formatDayMonth, formatTime } from "@/lib/format";
import { routes } from "@/lib/routes";

// cached like the event page: same HTML for everyone, rebuilt at most once a minute (Decision 4b)
export const dynamic = "force-static";
export const revalidate = 60;

type OrganiserPageProps = { params: Promise<{ organiserId: string }> };

const TEXT = {
  back: "‹  Back",
  backLabel: "Back to Explore",
  verified: "Verified",
  meta: (district: string) => ["Organiser", district].filter(Boolean).join(" · "),
  follow: "Follow",
  message: "Message",
  statsLabel: "In numbers",
  noValue: "—",
  reviews: "reviews",
  rank: "among organisers",
  followers: "followers",
  upcoming: "upcoming events",
  soon: "coming soon",
  tabsLabel: "Profile sections",
  tabs: ["Upcoming", "Posts and promos", "Past events", "Reviews"],
  listLabel: "Upcoming events",
  postponed: (when: string) => `Postponed to ${when}`,
  noEvents: "No upcoming events",
  reviewsTitle: "Reviews from attendees",
  organisation: "Organisation",
  value: "Value",
  reviewsEmpty: "No reviews yet.",
  friendsTitle: "Friends who follow",
  friendsEmpty: "Friends who follow this organiser show up here.",
  report: "Something wrong with this organiser?",
  reportButton: "Report",
} as const;

export async function generateMetadata({ params }: OrganiserPageProps): Promise<Metadata> {
  const organiser = await getPublicOrganiser((await params).organiserId);
  return organiser ? { title: organiser.name, description: organiser.description } : {};
}

// An organiser's public profile, drawn from the attendee high-fid (C22): the header card, the tabs,
// their upcoming events and the panels on the right. US-P04-T3 finishes it.
// Follow, Message (C53), the tabs, Report (C58) and the panels' reviews and friends need stories that
// don't exist yet: they are drawn as in Figma but disabled, or show a placeholder line. The numbers
// Figma shows (rating, rank, followers, events run) need reviews and follows, so they show a dash,
// except the count of upcoming events, which is real.
// Contact details are for people who are logged in (decided 3 Nov); C22 has none on the page, so the
// "Log in to see" box (ContactDetails.tsx) is no longer shown here. Figma's way in is "Message".
export default async function OrganiserPage({ params }: OrganiserPageProps) {
  const organiser = await getPublicOrganiser((await params).organiserId);
  if (!organiser) notFound();

  const stats = [
    { label: TEXT.reviews, value: TEXT.noValue },
    { label: TEXT.rank, value: TEXT.noValue },
    { label: TEXT.followers, value: TEXT.noValue },
    { label: TEXT.upcoming, value: String(organiser.upcomingEvents.length) },
  ];

  return (
    <div className={`${shell.columns} ${styles.page}`}>
      <article className={styles.main}>
        <Link href={routes.events} className={styles.back} aria-label={TEXT.backLabel}>
          {TEXT.back}
        </Link>

        <section className={styles.profile} aria-labelledby="organiser-name">
          <div className={styles.profileTop}>
            <span className={styles.profileAvatar} aria-hidden="true" />
            <div className={styles.profileWho}>
              <div className={styles.profileName}>
                <h1 id="organiser-name" className={styles.pageTitle}>
                  {organiser.name}
                </h1>
                {organiser.verified && (
                  <span className={styles.tag} data-tone="good">
                    <span className={styles.dot} aria-hidden="true" />
                    {TEXT.verified}
                  </span>
                )}
                {/* Figma's "Top Rated" tag (#fbe8eb) needs reviews */}
              </div>
              {/* Figma: "Organiser · Concerts and festivals · Colombo"; organisers have no category yet */}
              <p className={styles.profileMeta}>{TEXT.meta(organiser.district)}</p>
            </div>
            <div className={styles.profileButtons}>
              {/* the follow story; Figma shows the coral "Following ✓" */}
              <button type="button" className={styles.button} data-tone="accent" disabled>
                {TEXT.follow}
              </button>
              {/* attendee messages (EP-09) */}
              <button type="button" className={styles.button} disabled>
                {TEXT.message}
              </button>
            </div>
          </div>
          <p className={styles.profileAbout}>{organiser.description}</p>
          <dl className={styles.stats} aria-label={TEXT.statsLabel}>
            {stats.map((stat) => (
              <div key={stat.label} className={styles.stat}>
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* posts, past events and reviews wait for their stories */}
        <div className={styles.tabs} role="group" aria-label={TEXT.tabsLabel}>
          {TEXT.tabs.map((label, index) =>
            index === 0 ? (
              <span key={label} className={styles.tab} data-current="true">
                {label}
              </span>
            ) : (
              <span key={label} className={styles.tab} title={`${label}: ${TEXT.soon}`}>
                {label}
                <span className={shell.srOnly}>{`, ${TEXT.soon}`}</span>
              </span>
            ),
          )}
        </div>

        {organiser.upcomingEvents.length === 0 ? (
          <EmptyState headingLevel={2} title={TEXT.noEvents} />
        ) : (
          <ul className={styles.rows} aria-label={TEXT.listLabel}>
            {organiser.upcomingEvents.map((event) => (
              <EventRow key={event.id} event={event} />
            ))}
          </ul>
        )}
      </article>

      <aside className={styles.aside}>
        <section className={styles.panel} aria-labelledby="organiser-reviews">
          <h2 id="organiser-reviews" className={styles.panelTitle}>
            {TEXT.reviewsTitle}
          </h2>
          {/* Figma: "★ 4.7 Organisation", "★ 4.4 Value", then the latest review */}
          <dl className={styles.stats} style={{ "--count": 2 } as React.CSSProperties}>
            <div className={styles.stat}>
              <dt>{TEXT.organisation}</dt>
              <dd>{TEXT.noValue}</dd>
            </div>
            <div className={styles.stat}>
              <dt>{TEXT.value}</dt>
              <dd>{TEXT.noValue}</dd>
            </div>
          </dl>
          <p className={styles.panelEmpty}>{TEXT.reviewsEmpty}</p>
        </section>

        {/* needs friends (Figma: "Sanduni, Ravindu and 6 more") */}
        <section className={styles.panel} aria-labelledby="organiser-friends">
          <h2 id="organiser-friends" className={styles.panelTitle}>
            {TEXT.friendsTitle}
          </h2>
          <p className={styles.panelEmpty}>{TEXT.friendsEmpty}</p>
        </section>

        {/* reporting (C58) waits for moderation */}
        <section className={`${styles.panel} ${styles.factPanel}`} data-tone="pale">
          <p className={styles.fact}>{TEXT.report}</p>
          <button type="button" className={styles.smallButton} data-wide="true" disabled>
            {TEXT.reportButton}
          </button>
        </section>
      </aside>
    </div>
  );
}

// One upcoming event (C22): photo, title and date; on the right the Going switch, or the yellow or
// red pill once it has moved or is off (nobody can go to a cancelled event)
function EventRow({ event }: { event: EventSummary }) {
  const day = formatDayMonth(event.startsAt);
  const when = event.status === "postponed" ? TEXT.postponed(day) : day;
  return (
    <li className={`${styles.row} ${styles.profileRow}`}>
      <Link href={routes.event(event.id)} className={styles.rowLink}>
        <PhotoPlaceholder className={styles.profileRowPhoto} />
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>{event.title}</span>
          {/* Figma adds the venue and the going count ("Viharamahadevi Park · 1,284 going") */}
          <span className={styles.rowMeta}>{`${when} · ${formatTime(event.startsAt)}`}</span>
        </span>
      </Link>
      {event.status === "published" ? (
        <GoingButton eventId={event.id} size="row" />
      ) : (
        <span className={styles.tag} data-tone={EVENT_STATUS_TAG[event.status].tone}>
          <span className={styles.dot} aria-hidden="true" />
          {EVENT_STATUS_TAG[event.status].label}
        </span>
      )}
    </li>
  );
}
