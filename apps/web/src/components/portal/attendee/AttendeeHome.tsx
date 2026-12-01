import Link from "next/link";
import { markFromFeed, removeHomeInterest } from "@/app/(portal)/attendee/home-actions";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import { FEED_CATEGORIES, FEED_DATES, FEED_DISTRICTS, FEED_PRICES, eventDay, feedMatches, myEventsTab, readFeedFilters, type FeedFilters } from "@/lib/attendee";
import type { AttendeeState, FeedEvent, MyEvent } from "@/lib/data/attendee-types";
import { clock, daysUntil, day, lkr } from "@/lib/provider";
import { routes } from "@/lib/routes";
import { ViewSwitch, feedHref, type HomeQuery } from "./FeedBits";
import PromoViewer from "./PromoViewer";
import ShareEventDialog from "./ShareEventDialog";
import styles from "./Attendee.module.css";

const TEXT = {
  title: "Discover events",
  lede: (district: string) => `Curated from your interests · ${district}`,
  filters: "Filters",
  tonight: (title: string) => `${title} · tonight`,
  lateNow: (time: string) => `Running late · now starts ${time}`,
  startsAt: (time: string) => `Starts ${time}`,
  map: "Map",
  chat: "Chat ›",
  yourInterests: "Your interests",
  remove: (tag: string) => `Remove ${tag} from your interests`,
  editInterests: "+ Edit interests",
  chips: { date: "Date", district: "District", price: "Price", category: "Category" },
  freeOnly: "Free only",
  free: "Free",
  friendsGoing: (n: number) => (n === 0 ? "Be the first of your friends" : `${n} ${n === 1 ? "friend" : "friends"} going`),
  going: "Going",
  goingOn: "Going ✓",
  interested: "Interested",
  interestedOn: "Interested ✓",
  share: "Share",
  undo: (what: string, title: string) => `${what}: ${title}. Press again to take it back`,
  none: "No events match these filters.",
  clearAll: "Clear all",
  // side panels
  upcoming: "My upcoming events",
  seeAll: "See all",
  tonightAt: (time: string) => `Tonight · ${time}`,
  late: (time: string) => `Running late · ${time}`,
  onTime: "On time",
  nothingUpcoming: "Mark Going on an event and it shows here.",
  friendsTitle: "Friends going",
  noFriends: "No friends going to your events yet.",
  communities: "Your communities",
  afterLaunch: "Communities come after launch.",
  browse: "Browse communities",
  // C23
  close: "Close",
  filtersSub: "Narrow the feed. Your interests stay on.",
  date: "Date",
  district: "District",
  anyDistrict: "Any district",
  price: "Price",
  anyPrice: "Any price",
  category: "Category",
  show: "Show events",
} as const;

// The attendee's home (Figma C05): events picked from their interests, with Going, Interested and
// Share on each, what's on tonight, and filters (C23). ?view=promos shows promos one at a time
// (C26, C77). Share (C24, C81), comments (C25) and report (C58) open as dialogs with ?dialog=.
export default function AttendeeHome({ state, now, query }: { state: AttendeeState; now: Date; query: HomeQuery }) {
  const here = feedHref(query, {});
  const shareEvent = query.dialog === "share" && typeof query.event === "string" ? state.feed.find((e) => e.id === query.event) : undefined;
  const closeShare = feedHref(query, {});

  if (query.view === "promos") {
    return (
      <>
        <PromoViewer state={state} now={now} query={query} />
        {shareEvent && <ShareEventDialog event={shareEvent} closeHref={closeShare} />}
      </>
    );
  }

  const filters = readFeedFilters(query);
  const mine = new Map(state.events.map((e) => [e.id, e]));
  // events matching the attendee's interests first, then soonest first
  const interests = new Set(state.profile.interests);
  const shown = state.feed
    .filter((e) => feedMatches(e, filters, now))
    .sort((a, b) => Number(interests.has(b.category)) - Number(interests.has(a.category)) || a.date.localeCompare(b.date));
  const upcoming = state.events.filter((e) => e.status === "going" && myEventsTab(e, now) === "upcoming" && e.change?.kind !== "cancelled").sort((a, b) => eventDay(a).localeCompare(eventDay(b)));
  const tonight = upcoming.find((e) => daysUntil(eventDay(e), now) === 0);
  const tonightChat = tonight ? state.conversations.find((c) => c.kind === "group" && c.withId === tonight.id) : undefined;
  const goingIds = new Set(upcoming.map((e) => e.id));
  const friendsGoing = state.people.flatMap((p) => {
    const ev = p.relation === "friend" && !state.blocked.some((b) => b.id === p.id) ? p.going.find((g) => goingIds.has(g.eventId)) : undefined;
    return ev ? [{ person: p, event: ev }] : [];
  });
  const filtersHref = feedHref(query, { dialog: "filters" });

  const aside = (
    <>
      <Panel title={TEXT.upcoming} link={{ label: TEXT.seeAll, href: routes.attendeeArea.myEvents }}>
        {upcoming.length === 0 ? (
          <p className={provider.foot}>{TEXT.nothingUpcoming}</p>
        ) : (
          <ul className={ui.rows}>
            {upcoming.slice(0, 2).map((e) => (
              <li key={e.id}>
                <UpcomingRow event={e} now={now} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={TEXT.friendsTitle}>
        {friendsGoing.length === 0 ? (
          <p className={provider.foot}>{TEXT.noFriends}</p>
        ) : (
          <ul className={ui.rows}>
            {friendsGoing.map(({ person, event }) => (
              <li key={person.id}>
                <Link href={routes.attendeeArea.friend(person.id)} className={`${hiring.whiteRow} ${styles.tileLink}`}>
                  <Thumb size={32} shape="round" />
                  <span className={ui.rowText}>
                    <span className={ui.rowTitle}>{person.name.split(" ")[0]}</span>
                    <span className={hiring.sub}>{event.title}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {/* communities come after launch (Figma draws this faded) */}
      <div className={styles.faded}>
        <Panel title={TEXT.communities}>
          <p className={provider.foot}>{TEXT.afterLaunch}</p>
          <MaybeLink className={ui.wideButton}>{TEXT.browse}</MaybeLink>
        </Panel>
      </div>
    </>
  );

  return (
    <Columns aside={aside}>
      <header className={hiring.pageHead}>
        <div className={hiring.pageHeadText}>
          <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
          <p className={hiring.lede}>{TEXT.lede(state.profile.district)}</p>
        </div>
        <div className={styles.rowActions}>
          <ViewSwitch query={query} current="posts" />
          <Link href={filtersHref} scroll={false} className={`${ui.rowButton} ${ui.rowButtonWhite}`}>
            {TEXT.filters}
          </Link>
        </div>
      </header>

      {tonight && (
        <div className={`${provider.banner} ${tonight.change?.kind === "late" ? provider.warnBanner : ""}`}>
          <span className={provider.dot} aria-hidden="true" />
          <span className={provider.bannerText}>
            <span className={ui.rowTitle}>{TEXT.tonight(tonight.title)}</span>
            <span className={hiring.sub}>
              {tonight.change?.kind === "late" ? TEXT.lateNow(clock(tonight.change.newTime)) : tonight.startTime ? TEXT.startsAt(clock(tonight.startTime)) : ""}
            </span>
          </span>
          <span className={styles.rowActions}>
            <Link href={routes.attendeeArea.venueMap(tonight.id)} className={ui.textLink}>
              {TEXT.map}
            </Link>
            <MaybeLink href={tonightChat ? `${routes.attendeeArea.messages}?c=${encodeURIComponent(tonightChat.id)}` : undefined} className={ui.textLink}>
              {TEXT.chat}
            </MaybeLink>
          </span>
        </div>
      )}

      <div className={styles.interests}>
        <span className={hiring.sub}>{TEXT.yourInterests}</span>
        {state.profile.interests.map((tag) => (
          <form key={tag} action={removeHomeInterest.bind(null, tag, here)}>
            <button type="submit" className={`${hiring.whiteChip} ${styles.interest}`} aria-label={TEXT.remove(tag)}>
              {tag}
              <span aria-hidden="true">&nbsp;×</span>
            </button>
          </form>
        ))}
        <Link href={routes.attendeeArea.interests} className={ui.textLink}>
          {TEXT.editInterests}
        </Link>
      </div>

      <div className={styles.choicePills}>
        <Link href={filtersHref} scroll={false} className={`${styles.choicePill} ${styles.whitePill} ${filters.date !== "any" ? styles.choicePillOn : ""}`}>
          {`${filters.date !== "any" ? FEED_DATES[filters.date] : TEXT.chips.date} ▾`}
        </Link>
        <Link href={filtersHref} scroll={false} className={`${styles.choicePill} ${styles.whitePill} ${filters.district ? styles.choicePillOn : ""}`}>
          {`${filters.district ?? TEXT.chips.district} ▾`}
        </Link>
        <Link href={filtersHref} scroll={false} className={`${styles.choicePill} ${styles.whitePill} ${filters.price ? styles.choicePillOn : ""}`}>
          {`${filters.price ? FEED_PRICES[filters.price] : TEXT.chips.price} ▾`}
        </Link>
        <Link href={filtersHref} scroll={false} className={`${styles.choicePill} ${styles.whitePill} ${filters.categories.length ? styles.choicePillOn : ""}`}>
          {`${filters.categories.length ? filters.categories.join(", ") : TEXT.chips.category} ▾`}
        </Link>
        <Link
          href={feedHref(query, { price: filters.price === "free" ? null : "free" })}
          aria-pressed={filters.price === "free"}
          className={`${styles.choicePill} ${styles.whitePill} ${filters.price === "free" ? styles.choicePillOn : ""}`}
        >
          {TEXT.freeOnly}
        </Link>
      </div>

      {shown.length === 0 ? (
        <p className={ui.muted}>
          {`${TEXT.none} `}
          <Link href={routes.dashboard} className={ui.textLink}>
            {TEXT.clearAll}
          </Link>
        </p>
      ) : (
        <ul className={styles.feedGrid}>
          {shown.map((e) => (
            <li key={e.id}>
              <FeedCard event={e} mine={mine.get(e.id)} query={query} here={here} />
            </li>
          ))}
        </ul>
      )}

      {query.dialog === "filters" && <FiltersDialog filters={filters} closeHref={here} />}
      {shareEvent && <ShareEventDialog event={shareEvent} closeHref={closeShare} />}
    </Columns>
  );
}

// One event card (C05): picture with its kind, name, day and place, organiser and price, friends
// going, and Going, Interested and Share. Going or Interested pressed again takes it back.
function FeedCard({ event: e, mine, query, here }: { event: FeedEvent; mine: MyEvent | undefined; query: HomeQuery; here: string }) {
  const going = mine?.status === "going";
  const interested = mine?.status === "interested";
  return (
    <article className={styles.feedCard} aria-labelledby={`feed-${e.id}`}>
      <div className={styles.feedPicture}>
        <span className={`${ui.chip} ${styles.pictureChip}`}>{e.label}</span>
      </div>
      <h2 id={`feed-${e.id}`} className={styles.feedTitle}>
        <Link href={routes.attendeeArea.event(e.id)} className={styles.nameLink}>
          {e.title}
        </Link>
      </h2>
      <p className={hiring.sub}>{`${day(e.date)} · ${e.venue}`}</p>
      <p className={`${styles.reviewCardHead} ${ui.rowTitle}`}>
        <span>{e.verified ? `✓ ${e.organiser}` : e.organiser}</span>
        <span>{e.priceLkr === 0 ? TEXT.free : lkr(e.priceLkr)}</span>
      </p>
      <p className={hiring.sub}>{TEXT.friendsGoing(e.friendsGoing)}</p>
      <div className={styles.cardButtons}>
        <form action={markFromFeed.bind(null, e.id, going ? null : "going", here)}>
          <button
            type="submit"
            aria-pressed={going}
            aria-label={going ? TEXT.undo(TEXT.going, e.title) : `${TEXT.going}: ${e.title}`}
            className={`${ui.rowButton} ${going ? ui.rowButtonPrimary : ui.rowButtonWhite} ${styles.fill}`}
          >
            {going ? TEXT.goingOn : TEXT.going}
          </button>
        </form>
        <form action={markFromFeed.bind(null, e.id, interested ? null : "interested", here)}>
          <button
            type="submit"
            aria-pressed={interested}
            aria-label={interested ? TEXT.undo(TEXT.interested, e.title) : `${TEXT.interested}: ${e.title}`}
            className={`${ui.rowButton} ${ui.rowButtonWhite} ${styles.fill}`}
          >
            {interested ? TEXT.interestedOn : TEXT.interested}
          </button>
        </form>
        <Link href={feedHref(query, { dialog: "share", event: e.id })} scroll={false} className={`${ui.rowButton} ${ui.rowButtonWhite}`} aria-label={`${TEXT.share} ${e.title}`}>
          {TEXT.share}
        </Link>
      </div>
    </article>
  );
}

// One of "My upcoming events" (C05): when, and whether it's on time.
function UpcomingRow({ event: e, now }: { event: MyEvent; now: Date }) {
  const today = daysUntil(eventDay(e), now) === 0;
  const time = e.startTime ? clock(e.startTime) : "";
  return (
    <div className={hiring.whiteRow}>
      <Thumb size={40} radius={8} />
      <span className={ui.rowText}>
        <span className={ui.rowTitle}>{e.title}</span>
        <span className={hiring.sub}>{today ? TEXT.tonightAt(time) : [day(eventDay(e)), time].filter(Boolean).join(" · ")}</span>
        {e.change?.kind === "late" ? <Chip tone="warn">{TEXT.late(clock(e.change.newTime))}</Chip> : !e.change && <Chip tone="good">{TEXT.onTime}</Chip>}
      </span>
    </div>
  );
}

// Filters (Figma C23): one date, district and price, and any number of categories. A plain GET form,
// so the feed's address keeps the filters and Back undoes them.
function FiltersDialog({ filters: f, closeHref }: { filters: FeedFilters; closeHref: string }) {
  return (
    <Dialog title={TEXT.filters} subtitle={TEXT.filtersSub} closeHref={closeHref} closeLabel={TEXT.close} narrow>
      <form action={routes.dashboard} className={tables.dialogForm}>
        <Group legend={TEXT.date}>
          {(Object.keys(FEED_DATES) as (keyof typeof FEED_DATES)[]).map((k) => (
            <Pill key={k} type="radio" name="date" value={k === "any" ? "" : k} label={FEED_DATES[k]} checked={f.date === k} />
          ))}
        </Group>
        <Group legend={TEXT.district}>
          {FEED_DISTRICTS.map((d) => (
            <Pill key={d} type="radio" name="district" value={d} label={d} checked={f.district === d} />
          ))}
          <Pill type="radio" name="district" value="" label={TEXT.anyDistrict} checked={!f.district} />
        </Group>
        <Group legend={TEXT.price}>
          {(Object.keys(FEED_PRICES) as (keyof typeof FEED_PRICES)[]).map((k) => (
            <Pill key={k} type="radio" name="price" value={k} label={FEED_PRICES[k]} checked={f.price === k} />
          ))}
          <Pill type="radio" name="price" value="" label={TEXT.anyPrice} checked={!f.price} />
        </Group>
        <Group legend={TEXT.category}>
          {FEED_CATEGORIES.map((c) => (
            <Pill key={c} type="checkbox" name="category" value={c} label={c} checked={f.categories.includes(c)} />
          ))}
        </Group>
        <div className={tables.dialogActions}>
          <Link href={routes.dashboard} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.clearAll}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.show}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className={hiring.plainFieldset}>
      <legend className={forms.label}>{legend}</legend>
      <div className={styles.choicePills}>{children}</div>
    </fieldset>
  );
}

function Pill({ type, name, value, label, checked }: { type: "radio" | "checkbox"; name: string; value: string; label: string; checked: boolean }) {
  return (
    <label className={styles.choicePill}>
      <input type={type} name={name} value={value} defaultChecked={checked} />
      {label}
    </label>
  );
}
