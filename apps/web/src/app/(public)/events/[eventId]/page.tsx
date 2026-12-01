import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import shell from "@/components/portal/PortalShell.module.css";
import styles from "@/components/public/Events.module.css";
import GoingButton from "@/components/public/GoingButton";
import PhotoPlaceholder from "@/components/public/PhotoPlaceholder";
import { EVENT_STATUS_TAG } from "@/components/public/text";
import { getPublicEvent, listPublicEvents } from "@/lib/data/public";
import type { PublicEvent } from "@/lib/data/types";
import { formatDayMonth, formatTime } from "@/lib/format";
import { routes } from "@/lib/routes";

// Same HTML for every visitor, so it can be cached: Next builds it on the first visit, serves that
// copy to everyone, and rebuilds it in the background at most once a minute (Decision 4b).
// Both lines are needed: revalidate alone silently turns into "render on every request".
export const dynamic = "force-static";
export const revalidate = 60;

type EventPageProps = { params: Promise<{ eventId: string }> };

const TEXT = {
  back: "‹  Back",
  backLabel: "Back to Explore",
  verified: "✓ Verified organiser",
  verifiedMark: " ✓",
  organiser: "Organiser",
  follow: "Follow",
  soon: "coming soon",
  // the date line under the title (C75, C39, C40)
  now: "Now ",
  was: "Was ",
  postponedTitle: (when: string) => `Postponed to ${when}`,
  postponedBody: "Check the new date before you go. If you said you're going, you stay marked Going.",
  cancelledTitle: "This event is cancelled",
  cancelledBody: "The organiser cancelled this event. It won't go ahead.",
  // the row of buttons
  interested: "Interested",
  share: "Share",
  addToCalendar: "Add to calendar",
  cantMakeIt: "Can’t make it",
  updateCalendar: "Update calendar",
  seeSimilar: "See similar events",
  messageOrganiser: "Message the organiser",
  tabsLabel: "Event sections",
  tabs: ["About", "Know before you go", "Line-up", "Stalls", "Q&A", "Board"],
  // the cards
  about: "About",
  price: "Price",
  priceNote: "The organiser hasn't added prices yet.",
  schedule: "Schedule",
  scheduleNote: "The organiser hasn't added a schedule yet.",
  album: "Promo album",
  albumNote: (name: string) => `Photos and posters from ${name} show up here`,
  whatChanged: "What changed",
  date: "Date",
  time: "Time",
  venue: "Venue",
  refunds: "Refunds are handled by the organiser’s ticket seller, not Tezera.",
  // the panels
  friendsGoing: "Friends going",
  friendsEmpty: "Friends who mark Going show up here.",
  groupChat: "Event group chat",
  groupChatBody: "Only people marked Going can join the group chat.",
  groupChatPostponed: "People who are going chat here. Only people marked Going can join.",
  joinChat: "Mark Going to join",
  openChat: "Open group chat",
  ages: "Age limit not set",
  counts: "Going and interested counts show up here soon.",
  venueMap: "Venue map",
  openMap: "Open map",
  stalls: "Stalls at this event",
  stallsEmpty: "Stalls show up here once the organiser places them.",
  similar: "Similar events",
  similarEmpty: "No other upcoming events right now.",
  failed: "This event couldn't load. Please try again in a minute.",
} as const;

// Title and description for search results and WhatsApp or Instagram link previews.
// The preview image belongs to US-C15-T4.
export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const event = await loadEvent((await params).eventId);
  return event && event !== "failed" ? { title: event.title, description: event.summary } : {};
}

// The event, null when there's no such event, or "failed" when the API is down or answers with an
// error. As on /events, a failed read shows a message instead of the error page; the page is built
// again within a minute (revalidate) and picks the event up then.
async function loadEvent(eventId: string): Promise<PublicEvent | null | "failed"> {
  try {
    return await getPublicEvent(eventId);
  } catch (error) {
    console.error(error);
    return "failed";
  }
}

// One event's public page (SP-14), drawn from the attendee high-fid: C75 for an event that's on,
// C39 postponed, C40 cancelled. Postponed and cancelled pages get a tinted banner under the organiser
// and their own buttons and panels; the status tag shows on every page.
// The parts that need data or stories that don't exist yet are drawn as in Figma but do nothing:
// Follow, Interested, Share, Add to calendar, the tabs, Can't make it, Update calendar, Message the
// organiser, the group chat and the map are disabled; price, schedule, the promo album, friends going,
// the age limit and the going counts show a placeholder line instead of Figma's sample values.
// Figma's Going button is the Going switch (SP-53, kept by decision), in the same place.
// C38 ("You're going to …", the dialog that opens after Going) isn't built: its choices (who sees it,
// the group chat, reminders) have nothing to save to yet.
export default async function EventPage({ params }: EventPageProps) {
  const event = await loadEvent((await params).eventId);
  if (!event) notFound();
  if (event === "failed") {
    return (
      <div className={`${shell.columns} ${styles.page}`}>
        <div className={styles.main}>
          <Link href={routes.events} className={styles.back} aria-label={TEXT.backLabel}>
            {TEXT.back}
          </Link>
          <p className={styles.hint} role="alert">
            {TEXT.failed}
          </p>
        </div>
      </div>
    );
  }

  const tag = EVENT_STATUS_TAG[event.status];
  const postponed = event.status === "postponed";
  const cancelled = event.status === "cancelled";
  // "About" on an event that's on (C75); "Know before you go" once it has moved or is off (C39, C40)
  const currentTab = event.status === "published" ? 0 : 1;

  return (
    <div className={`${shell.columns} ${styles.page}`}>
      <article className={styles.main}>
        <Link href={routes.events} className={styles.back} aria-label={TEXT.backLabel}>
          {TEXT.back}
        </Link>

        <PhotoPlaceholder className={styles.cover} />

        <div className={styles.tags}>
          {event.category && <span className={styles.chip}>{event.category}</span>}
          <span className={styles.tag} data-tone={tag.tone}>
            <span className={styles.dot} aria-hidden="true" />
            {tag.label}
          </span>
          {event.organiser.verified && (
            <span className={styles.tag} data-tone="plain">
              {TEXT.verified}
            </span>
          )}
        </div>

        <div className={styles.titleBlock}>
          <h1 className={styles.pageTitle}>{event.title}</h1>
          <DateLine event={event} />
        </div>

        <div className={styles.organiser}>
          <Link href={routes.organiser(event.organiser.id)} className={styles.organiserLink}>
            <span className={styles.organiserAvatar} aria-hidden="true" />
            <span className={styles.organiserText}>
              <span className={styles.organiserName}>
                {event.organiser.name}
                {event.organiser.verified && TEXT.verifiedMark}
              </span>
              {/* Figma adds the rating and followers ("★ 4.6 · 1.2k followers"), which need reviews and follows */}
              <span className={styles.organiserRole}>{TEXT.organiser}</span>
            </span>
          </Link>
          {/* waits for the follow story; Figma shows the coral "Following ✓" */}
          <button type="button" className={styles.smallButton} disabled>
            {TEXT.follow}
          </button>
        </div>

        {postponed && (
          <div className={styles.banner} data-tone="warn" role="note">
            <div className={styles.bannerText}>
              <p className={styles.bannerTitle}>
                {TEXT.postponedTitle(`${formatDayMonth(event.startsAt)}, ${formatTime(event.startsAt)}`)}
              </p>
              <p className={styles.bannerBody}>{TEXT.postponedBody}</p>
            </div>
          </div>
        )}
        {cancelled && (
          <div className={styles.banner} data-tone="bad" role="note">
            <div className={styles.bannerText}>
              <p className={styles.bannerTitle}>{TEXT.cancelledTitle}</p>
              <p className={styles.bannerBody}>{TEXT.cancelledBody}</p>
            </div>
          </div>
        )}

        <Actions event={event} />

        {/* the sections wait for their stories (line-up, stalls, Q&A, board); for now each page shows
            the one Figma has open */}
        <div className={styles.tabs} role="group" aria-label={TEXT.tabsLabel}>
          {TEXT.tabs.map((label, index) =>
            index === currentTab ? (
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

        {event.status === "published" && <AboutSections event={event} />}

        {/* What changed (C39). Figma also gives the old values ("Fri 18 Dec → Fri 8 Jan", "7:30 PM,
            same") and the tickets line, which need the postponement's history and the organiser's note. */}
        {postponed && (
          <section className={styles.card} aria-labelledby="what-changed">
            <h2 id="what-changed" className={styles.cardTitle}>
              {TEXT.whatChanged}
            </h2>
            <dl className={styles.facts}>
              <dt>{TEXT.date}</dt>
              <dd>{formatDayMonth(event.startsAt)}</dd>
              <dt>{TEXT.time}</dt>
              <dd>{formatTime(event.startsAt)}</dd>
              {place(event) && (
                <>
                  <dt>{TEXT.venue}</dt>
                  <dd>{place(event)}</dd>
                </>
              )}
            </dl>
          </section>
        )}

        {cancelled && <p className={styles.hint}>{TEXT.refunds}</p>}
      </article>

      <aside className={styles.aside}>
        {event.status === "published" && <OnPanels />}
        {postponed && <PostponedPanels />}
        {cancelled && <SimilarEvents event={event} />}
      </aside>
    </div>
  );
}

// The row of buttons under the organiser: four on an event that's on (C75), three once it has moved
// (C39), two once it's off (C40). Only Going and "See similar events" work so far.
function Actions({ event }: { event: PublicEvent }) {
  if (event.status === "cancelled") {
    return (
      <div className={styles.actions} style={{ "--count": 2 } as React.CSSProperties}>
        {/* Figma links it to Explore (C06); similar ones are in the panel on the right */}
        <Link href={routes.events} className={styles.button} data-tone="accent">
          {TEXT.seeSimilar}
        </Link>
        {/* waits for attendee messages (EP-09) */}
        <button type="button" className={styles.button} disabled>
          {TEXT.messageOrganiser}
        </button>
      </div>
    );
  }
  const postponed = event.status === "postponed";
  // Interested, Share and the calendar wait for their stories (Figma links the calendar to C37)
  const others = postponed ? [TEXT.cantMakeIt, TEXT.updateCalendar] : [TEXT.interested, TEXT.share, TEXT.addToCalendar];
  return (
    <div className={styles.actions} style={{ "--count": others.length + 1 } as React.CSSProperties}>
      {/* nobody can go to a cancelled event, so only these two pages have it */}
      <GoingButton eventId={event.id} postponed={postponed} />
      {others.map((label) => (
        <button key={label} type="button" className={styles.button} disabled>
          {label}
        </button>
      ))}
    </div>
  );
}

// The "About" tab of an event that's on (C75): About, Price, Schedule and the promo album
function AboutSections({ event }: { event: PublicEvent }) {
  return (
    <>
      {event.summary && (
        <section className={styles.card} aria-labelledby="about">
          <h2 id="about" className={styles.cardTitle}>
            {TEXT.about}
          </h2>
          <p className={styles.cardText}>{event.summary}</p>
        </section>
      )}

      {/* events have no price yet (Figma: "Free" on the right, then what the ticket covers) */}
      <section className={styles.card} aria-labelledby="price">
        <div className={styles.cardHead}>
          <h2 id="price" className={styles.cardTitle}>
            {TEXT.price}
          </h2>
        </div>
        <p className={styles.cardNote}>{TEXT.priceNote}</p>
      </section>

      {/* nor a schedule (Figma: a time and a step per line, "3:30 PM  Gates open") */}
      <section className={styles.card} aria-labelledby="schedule">
        <h2 id="schedule" className={styles.cardTitle}>
          {TEXT.schedule}
        </h2>
        <p className={styles.cardNote}>{TEXT.scheduleNote}</p>
      </section>

      {/* the album needs event photos (EN-03 storage); the four tiles stand where its pictures go
          (Figma labels them "Photos · last year", "Poster"… and links the first to C77) */}
      <section className={styles.album} aria-labelledby="album">
        <div className={styles.albumHead}>
          <h2 id="album" className={styles.albumTitle}>
            {TEXT.album}
          </h2>
          <p className={styles.albumNote}>{TEXT.albumNote(event.organiser.name)}</p>
        </div>
        <div className={styles.albumTiles}>
          {[0, 1, 2, 3].map((tile) => (
            <PhotoPlaceholder key={tile} className={styles.albumTile} />
          ))}
        </div>
      </section>
    </>
  );
}

// The panels beside an event that's on (C75)
function OnPanels() {
  return (
    <>
      {/* needs friends (Figma: one white row per friend, "Ravindu · Going") */}
      <section className={styles.panel} aria-labelledby="friends-going">
        <h2 id="friends-going" className={styles.panelTitle}>
          {TEXT.friendsGoing}
        </h2>
        <p className={styles.panelEmpty}>{TEXT.friendsEmpty}</p>
      </section>

      {/* the group chat waits for messages (EP-09); Figma's button opens the Going dialog (C38) */}
      <section className={styles.panel} aria-labelledby="group-chat">
        <h2 id="group-chat" className={styles.panelTitle}>
          {TEXT.groupChat}
        </h2>
        <p className={styles.panelText}>{TEXT.groupChatBody}</p>
        <button type="button" className={styles.button} data-tone="accent" disabled>
          {TEXT.joinChat}
        </button>
      </section>

      {/* events have no age limit or counts yet (Figma: "All ages", "642 going · 1,880 interested") */}
      <section className={`${styles.panel} ${styles.factPanel}`} data-tone="pale">
        <p className={styles.fact}>{TEXT.ages}</p>
        <p className={styles.panelText}>{TEXT.counts}</p>
      </section>
    </>
  );
}

// Where Figma puts the four stall dots on the venue map (C39): left and top in the 308 x 150 box
const MAP_DOTS = [
  { left: 40, top: 50, colour: "#d77e70" },
  { left: 180, top: 30, colour: "#255a84" },
  { left: 120, top: 100, colour: "#2b6b38" },
  { left: 230, top: 90, colour: "#7a5200" },
];

// The panels beside a postponed event (C39). The map is Figma's sample drawing until venue maps
// exist (O13's stall map); "Open map" (C08) and the group chat (EP-09) wait for their stories.
function PostponedPanels() {
  return (
    <>
      <section className={styles.panel} aria-labelledby="venue-map">
        <h2 id="venue-map" className={styles.panelTitle}>
          {TEXT.venueMap}
        </h2>
        <div className={styles.map} aria-hidden="true">
          {MAP_DOTS.map((dot) => (
            <span
              key={dot.colour}
              className={styles.mapDot}
              style={{ left: `${(dot.left / 308) * 100}%`, top: dot.top, background: dot.colour }}
            />
          ))}
        </div>
        <button type="button" className={styles.button} disabled>
          {TEXT.openMap}
        </button>
      </section>

      <section className={styles.panel} aria-labelledby="group-chat">
        <h2 id="group-chat" className={styles.panelTitle}>
          {TEXT.groupChat}
        </h2>
        <p className={styles.panelText}>{TEXT.groupChatPostponed}</p>
        <button type="button" className={styles.button} data-tone="accent" disabled>
          {TEXT.openChat}
        </button>
      </section>

      {/* needs stall bookings (Figma: "All 14" and a row per stall, "B-14 · Spice Route Catering") */}
      <section className={styles.panel} aria-labelledby="stalls">
        <h2 id="stalls" className={styles.panelTitle}>
          {TEXT.stalls}
        </h2>
        <p className={styles.panelEmpty}>{TEXT.stallsEmpty}</p>
      </section>
    </>
  );
}

// "Similar events" beside a cancelled event (C40): for now the next two other upcoming events,
// soonest first, until there is a way to tell which events are alike
async function SimilarEvents({ event }: { event: PublicEvent }) {
  let similar: PublicEvent[] = [];
  try {
    similar = (await listPublicEvents())
      .filter((other) => other.id !== event.id && other.status !== "cancelled")
      .slice(0, 2);
  } catch (error) {
    // the panel is extra: the page still works without it
    console.error(error);
  }
  return (
    <section className={styles.panel} aria-labelledby="similar">
      <h2 id="similar" className={styles.panelTitle}>
        {TEXT.similar}
      </h2>
      {similar.length === 0 ? (
        <p className={styles.panelEmpty}>{TEXT.similarEmpty}</p>
      ) : (
        similar.map((other) => (
          <Link key={other.id} href={routes.event(other.id)} className={styles.panelRow}>
            <span className={styles.avatar} data-shape="square" data-size="40" aria-hidden="true" />
            <span className={styles.panelRowText}>
              <span className={styles.panelRowTitle}>{other.title}</span>
              <span className={styles.panelRowMeta}>
                {[formatDayMonth(other.startsAt), other.venueName].filter(Boolean).join(" · ")}
              </span>
            </span>
          </Link>
        ))
      )}
    </section>
  );
}

// The line under the title: "Sat 12 Dec · 5:00 PM · Galle Face Green, Colombo" (C75),
// "Now Sat 9 Jan · 6:30 PM · …" once postponed (C39), "Was Sun 20 Dec · …" once cancelled (C40).
// Figma's postponed line starts with the old date ("Was Fri 18 Dec · now …"), which the event doesn't keep.
function DateLine({ event }: { event: PublicEvent }) {
  const cancelled = event.status === "cancelled";
  const prefix = cancelled ? TEXT.was : event.status === "postponed" ? TEXT.now : "";
  const rest = cancelled ? [place(event)] : [formatTime(event.startsAt), place(event)];
  return (
    <p className={styles.meta}>
      {prefix}
      <time dateTime={event.startsAt}>{formatDayMonth(event.startsAt)}</time>
      {rest
        .filter(Boolean)
        .map((part) => ` · ${part}`)
        .join("")}
    </p>
  );
}

// "Race Course Grounds, Colombo"; just one of them when the other is missing
function place(event: PublicEvent): string {
  return [event.venueName, event.district].filter(Boolean).join(", ");
}
