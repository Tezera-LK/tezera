import type { Metadata } from "next";
import Link from "next/link";
import shell from "@/components/portal/PortalShell.module.css";
import styles from "@/components/public/Events.module.css";
import GoingButton from "@/components/public/GoingButton";
import PhotoPlaceholder from "@/components/public/PhotoPlaceholder";
import { EVENT_STATUS_TAG } from "@/components/public/text";
import { listPublicEvents } from "@/lib/data/public";
import type { PublicEvent } from "@/lib/data/types";
import { formatDayMonth, formatTime } from "@/lib/format";
import { routes } from "@/lib/routes";

// Cached like the event page (Decision 4b): built once, rebuilt in the background at most once a minute.
export const dynamic = "force-static";
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Explore events",
  description: "Upcoming events across Sri Lanka on Tezera.",
};

const TEXT = {
  title: "Explore",
  lede: "Search every published event and organiser",
  search: "Search",
  searchHint: "Search events and organisers",
  soon: "coming soon",
  tabsLabel: "Show",
  events: (count: number) => `Events (${count})`,
  organisers: (count: number) => `Organisers (${count})`,
  sort: "Sort: Soonest ▾",
  filtersLabel: "Filters",
  filters: ["This weekend", "District: Colombo ▾", "Price ▾", "Free only"],
  listLabel: "Upcoming events",
  postponed: (when: string) => `Postponed to ${when}`,
  by: (name: string) => `by ${name}`,
  hint: "No results? Clear filters or try another word, like “concert” or “Kandy”.",
  empty: "No upcoming events yet. When organisers publish events, they'll show up here.",
  failed: "Events couldn't load. Please try again in a minute.",
  // Figma: 'Organisers matching “music”', the search's query in quotes; there's no query until search exists
  organisersTitle: "Organisers",
  verified: " ✓",
  upcoming: (count: number) => (count === 1 ? "1 upcoming event" : `${count} upcoming events`),
  follow: "Follow",
  hotTitle: "Hot this week",
  recommended: "Rec.",
  organisersEmpty: "Organisers show up here once they publish an event.",
} as const;

// Every upcoming public event, soonest first (SP-16), drawn as Explore (Figma C06).
// Anyone can open it without logging in. Only the list works so far: the search box, the tabs, the
// filter chips and the Follow buttons are drawn as in Figma but disabled, waiting for the search and
// follow stories. Postponed and cancelled events keep their pill and coloured border, and cancelled
// ones stay in the list with no Going switch (decided 1 Dec, not in Figma).
export default async function EventsPage() {
  // This page is first built during `next build`, so with EVENTS_API=1 the API is called while the
  // site builds. If it's down, show a message instead of failing the whole build; the page is built
  // again within a minute (revalidate) and picks the events up then.
  let events: PublicEvent[] | null;
  try {
    events = await listPublicEvents();
  } catch (error) {
    console.error(error);
    events = null;
  }
  const organisers = organisersOf(events ?? []);

  return (
    <div className={`${shell.columns} ${styles.page}`}>
      <div className={styles.main}>
        <header className={styles.head}>
          <h1 className={styles.pageTitle}>{TEXT.title}</h1>
          <p className={styles.lede}>{TEXT.lede}</p>
        </header>

        {/* disabled until search exists (Figma shows a query, "music ×", in the box) */}
        <div role="search" className={styles.searchRow}>
          <input
            type="search"
            className={styles.searchField}
            placeholder={TEXT.searchHint}
            aria-label={TEXT.search}
            disabled
          />
          <button type="button" className={styles.button} data-tone="accent" disabled>
            {TEXT.search}
          </button>
        </div>

        <div className={styles.toolbar}>
          {/* Events is the only list so far; Organisers waits for the organiser search (Figma links it to C22) */}
          <div className={styles.tabs} role="group" aria-label={TEXT.tabsLabel}>
            <span className={styles.tab} data-current="true">
              {TEXT.events(events?.length ?? 0)}
            </span>
            <span className={styles.tab} title={`${TEXT.organisers(organisers.length)}: ${TEXT.soon}`}>
              {TEXT.organisers(organisers.length)}
              <span className={shell.srOnly}>{`, ${TEXT.soon}`}</span>
            </span>
          </div>
          {/* the list is already soonest first; other orders wait for search */}
          <button type="button" className={styles.chip} disabled>
            {TEXT.sort}
          </button>
        </div>

        {/* The filters wait for search. None is switched on, so none is coral (Figma shows "This
            weekend" switched on). */}
        <div className={styles.chips} role="group" aria-label={TEXT.filtersLabel}>
          {TEXT.filters.map((filter) => (
            <button key={filter} type="button" className={styles.chip} disabled>
              {filter}
            </button>
          ))}
        </div>

        {events === null ? (
          <p className={styles.hint} role="alert">
            {TEXT.failed}
          </p>
        ) : events.length === 0 ? (
          <p className={styles.hint}>{TEXT.empty}</p>
        ) : (
          <>
            <ul className={styles.rows} aria-label={TEXT.listLabel}>
              {events.map((event) => {
                // postponed and cancelled rows get a pill and a coloured border; "On time" needs neither
                const tag = event.status === "published" ? null : EVENT_STATUS_TAG[event.status];
                return (
                  <li key={event.id} className={styles.row} data-tone={tag?.tone}>
                    <Link href={routes.event(event.id)} className={styles.rowLink}>
                      <PhotoPlaceholder className={styles.rowPhoto} />
                      <span className={styles.rowText}>
                        {tag && (
                          <span className={styles.tag} data-tone={tag.tone}>
                            <span className={styles.dot} aria-hidden="true" />
                            {tag.label}
                          </span>
                        )}
                        <span className={styles.rowTitle}>{event.title}</span>
                        <span className={styles.rowMeta}>{meta(event)}</span>
                        {/* Figma's third line is friends going ("4 friends going"), which needs friends */}
                        <span className={styles.rowMeta}>{TEXT.by(event.organiser.name)}</span>
                      </span>
                    </Link>
                    {/* nobody can go to a cancelled event */}
                    {event.status !== "cancelled" && (
                      <GoingButton eventId={event.id} size="row" postponed={event.status === "postponed"} />
                    )}
                  </li>
                );
              })}
            </ul>
            <p className={styles.hint}>{TEXT.hint}</p>
          </>
        )}
      </div>

      <aside className={styles.aside}>
        <section className={styles.panel} aria-labelledby="explore-organisers">
          <h2 id="explore-organisers" className={styles.panelTitle}>
            {TEXT.organisersTitle}
          </h2>
          {organisers.length === 0 ? (
            <p className={styles.panelEmpty}>{TEXT.organisersEmpty}</p>
          ) : (
            organisers.slice(0, 2).map(({ organiser, count }) => (
              <div key={organiser.id} className={styles.panelRow}>
                <Link href={routes.organiser(organiser.id)} className={styles.panelRowLink}>
                  <span className={styles.avatar} aria-hidden="true" />
                  <span className={styles.panelRowText}>
                    <span className={styles.panelRowTitle}>
                      {organiser.name}
                      {organiser.verified && TEXT.verified}
                    </span>
                    <span className={styles.panelRowMeta}>{TEXT.upcoming(count)}</span>
                  </span>
                </Link>
                {/* waits for the follow story; Figma's "Following" is the coral one */}
                <button type="button" className={styles.smallButton} disabled>
                  {TEXT.follow}
                </button>
              </div>
            ))
          )}
        </section>

        {/* "Hot this week" ranks events by how many are going, which needs the going counts (SP-51).
            Until then it shows the next two events, with their date where Figma has the count. */}
        {events && events.length > 0 && (
          <section className={styles.panel} aria-labelledby="explore-hot">
            <div className={styles.panelHead}>
              <h2 id="explore-hot" className={styles.panelTitle}>
                {TEXT.hotTitle}
              </h2>
              <span className={styles.recPill}>{TEXT.recommended}</span>
            </div>
            {events
              .filter((event) => event.status !== "cancelled")
              .slice(0, 2)
              .map((event) => (
                <Link key={event.id} href={routes.event(event.id)} className={styles.panelRow}>
                  <span className={styles.avatar} data-shape="square" aria-hidden="true" />
                  <span className={styles.panelRowText}>
                    <span className={styles.panelRowTitle}>{event.title}</span>
                    <span className={styles.panelRowMeta}>{formatDayMonth(event.startsAt)}</span>
                  </span>
                </Link>
              ))}
          </section>
        )}
      </aside>
    </div>
  );
}

// "Sat 12 Dec · 6:00 PM · Viharamahadevi Park, Colombo", or "Postponed to Fri 8 Jan · …" (C06)
function meta(event: PublicEvent): string {
  const day = formatDayMonth(event.startsAt);
  const when = event.status === "postponed" ? TEXT.postponed(day) : day;
  const place = [event.venueName, event.district].filter(Boolean).join(", ");
  return [when, formatTime(event.startsAt), place].filter(Boolean).join(" · ");
}

// The organisers behind the listed events, with how many upcoming events each has, most first.
// Stands in for the organiser search's results in the "Organisers matching" panel (C06).
function organisersOf(events: PublicEvent[]) {
  const byId = new Map<string, { organiser: PublicEvent["organiser"]; count: number }>();
  for (const event of events) {
    const entry = byId.get(event.organiser.id) ?? { organiser: event.organiser, count: 0 };
    entry.count += event.status === "cancelled" ? 0 : 1;
    byId.set(event.organiser.id, entry);
  }
  return [...byId.values()].sort((a, b) => b.count - a.count);
}
