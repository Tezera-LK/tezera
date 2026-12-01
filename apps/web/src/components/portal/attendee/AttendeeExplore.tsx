import Link from "next/link";
import { setFollowing } from "@/app/(portal)/attendee/events/actions";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import { catalogueDay, compactCount, feedMatches, isUpcoming, price, readFeedFilters, type FeedFilters } from "@/lib/attendee";
import type { AttendeeEvent, AttendeeOrganiser, AttendeeState } from "@/lib/data/attendee-types";
import { formatCount } from "@/lib/format";
import { day, daysUntil } from "@/lib/provider";
import { routes } from "@/lib/routes";
import attendee from "./Attendee.module.css";

const TEXT = {
  title: "Explore",
  lede: "Search every published event and organiser",
  placeholder: "Search events, organisers…",
  clearFilters: "Clear filters",
  search: "Search",
  tabsLabel: "Result types",
  tabs: { events: (n: number) => `Events (${formatCount(n)})`, organisers: (n: number) => `Organisers (${formatCount(n)})` },
  sort: { soonest: "Sort: Soonest", popular: "Sort: Most going" },
  weekend: "This weekend",
  district: (d: string) => `District: ${d}`,
  free: "Free only",
  postponedTo: (d: string) => `Postponed to ${d}`,
  friendsGoing: (n: number) => `${formatCount(n)} friend${n === 1 ? "" : "s"} going`,
  youreGoing: "You’re going",
  going: "Going",
  goingOn: "Going ✓",
  upcoming: (n: number) => `${n} upcoming event${n === 1 ? "" : "s"}`,
  follow: "Follow",
  following: "Following",
  none: "No results? Clear filters or try another word, like “concert” or “Kandy”.",
  matching: (q: string) => `Organisers matching “${q}”`,
  topOrganisers: "Organisers to follow",
  hot: "Hot this week",
  rec: "Rec.",
  goingThisWeek: (n: number) => `${compactCount(n)} going this week`,
  goingCount: (n: number) => `${compactCount(n)} going`,
} as const;

// the feed's filters (readFeedFilters: ?date=, ?district=, ?price=, ?category=) plus the tab and sort
type ExploreQuery = Record<string, string | string[] | undefined> & { tab?: string; sort?: string };

// Explore and search for attendees (Figma C06): events and organisers matching the top bar's
// search, with quick filters, plus matching organisers and what's hot this week.
export default function AttendeeExplore({ state, query, params, now }: { state: AttendeeState; query: string; params: ExploreQuery; now: Date }) {
  const r = routes.attendeeArea;
  const tab = params.tab === "organisers" ? "organisers" : "events";
  const sort = params.sort === "popular" ? "popular" : "soonest";
  const filters = readFeedFilters(params);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const orgName = (id: string) => state.organisers.find((o) => o.id === id)?.name ?? "";
  const matches = (text: string[]) => words.every((w) => text.some((t) => t.toLowerCase().includes(w)));

  const events = state.catalogue
    .filter((e) => isUpcoming(e, now) && feedMatches({ ...e, date: catalogueDay(e) }, filters, now))
    .filter((e) => matches([e.title, e.kind, e.venue, e.district, orgName(e.organiserId), ...e.tags]))
    .sort((a, b) => (sort === "popular" ? b.going - a.going : catalogueDay(a).localeCompare(catalogueDay(b))));
  const upcomingBy = (id: string) => state.catalogue.filter((e) => e.organiserId === id && isUpcoming(e, now)).length;
  const organisers = state.organisers.filter((o) => matches([o.name, o.kind, o.district]));

  // the URL for this page with some parameters changed
  const link = (change: Partial<FeedFilters> & { tab?: string; sort?: string }) => {
    const f = { ...filters, ...change };
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (f.date !== "any") p.set("date", f.date);
    if (f.district) p.set("district", f.district);
    if (f.price) p.set("price", f.price);
    for (const c of f.categories) p.append("category", c);
    const nextTab = change.tab ?? tab;
    const nextSort = change.sort ?? sort;
    if (nextTab !== "events") p.set("tab", nextTab);
    if (nextSort !== "soonest") p.set("sort", nextSort);
    return `${routes.search}?${p}`;
  };
  const here = link({});
  const weekend = filters.date === "weekend";
  const inDistrict = filters.district === state.profile.district;
  const freeOnly = filters.price === "free";

  const mine = new Map(state.events.map((e) => [e.id, e.status]));
  const friends = state.people.filter((p) => p.relation === "friend");
  const friendsAt = (id: string) => friends.filter((p) => p.going.some((g) => g.eventId === id)).length;
  const following = new Set(state.following.map((f) => f.id));
  const hot = state.catalogue.filter((e) => isUpcoming(e, now) && daysUntil(catalogueDay(e), now) <= 14).sort((a, b) => b.going - a.going).slice(0, 2);

  const followButton = (o: AttendeeOrganiser) => (
    <form action={setFollowing.bind(null, o.id, !following.has(o.id), here)}>
      <button type="submit" className={`${ui.rowButton} ${following.has(o.id) ? ui.rowButtonPrimary : ""}`} aria-pressed={following.has(o.id)}>
        {following.has(o.id) ? TEXT.following : TEXT.follow}
      </button>
    </form>
  );
  const organiserRow = (o: AttendeeOrganiser, white: boolean) => (
    <div key={o.id} className={white ? hiring.whiteRow : `${styles.bigRow} ${attendee.eventRow}`}>
      <Thumb size={40} shape="round" />
      <Link href={r.organiser(o.id)} className={`${ui.rowText} ${styles.plainLink}`}>
        <span className={ui.rowTitle}>{o.verified ? `${o.name} ✓` : o.name}</span>
        <span className={hiring.sub}>{TEXT.upcoming(upcomingBy(o.id))}</span>
      </Link>
      {followButton(o)}
    </div>
  );

  const aside = (
    <>
      <Panel title={query ? TEXT.matching(query) : TEXT.topOrganisers}>
        {(query ? organisers : [...state.organisers].sort((a, b) => a.rank - b.rank)).slice(0, 2).map((o) => organiserRow(o, true))}
      </Panel>
      {hot.length > 0 && (
        <Panel title={TEXT.hot}>
          {hot.map((e) => (
            <Link key={e.id} href={r.event(e.id)} className={hiring.whiteRow}>
              <Thumb size={36} radius={8} />
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{e.title}</span>
                <span className={hiring.sub}>{daysUntil(catalogueDay(e), now) <= 7 ? TEXT.goingThisWeek(e.going) : TEXT.goingCount(e.going)}</span>
              </span>
              <Chip tone="soft">{TEXT.rec}</Chip>
            </Link>
          ))}
        </Panel>
      )}
    </>
  );

  return (
    <Columns aside={aside}>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.lede}</p>
      </header>
      <form action={routes.search} className={styles.searchRow} role="search">
        <input name="q" type="search" defaultValue={query} placeholder={TEXT.placeholder} aria-label={TEXT.placeholder} className={`${forms.input} ${styles.whiteField}`} />
        <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
          {TEXT.search}
        </button>
      </form>
      <div className={hiring.cardHead}>
        <Tabs
          label={TEXT.tabsLabel}
          current={tab}
          tabs={[
            { key: "events", label: TEXT.tabs.events(events.length), href: link({ tab: "events" }) },
            { key: "organisers", label: TEXT.tabs.organisers(organisers.length), href: link({ tab: "organisers" }) },
          ]}
        />
        {tab === "events" && (
          <Link href={link({ sort: sort === "soonest" ? "popular" : "soonest" })} scroll={false} className={styles.pill}>
            {TEXT.sort[sort]}
          </Link>
        )}
      </div>
      {tab === "events" && (
        <>
          <div className={styles.pills}>
            <Link href={link({ date: weekend ? "any" : "weekend" })} scroll={false} className={`${styles.pill} ${weekend ? styles.pillOn : ""}`} aria-pressed={weekend}>
              {TEXT.weekend}
            </Link>
            <Link href={link({ district: inDistrict ? null : state.profile.district })} scroll={false} className={`${styles.pill} ${inDistrict ? styles.pillOn : ""}`} aria-pressed={inDistrict}>
              {TEXT.district(state.profile.district)}
            </Link>
            <Link href={link({ price: freeOnly ? null : "free" })} scroll={false} className={`${styles.pill} ${freeOnly ? styles.pillOn : ""}`} aria-pressed={freeOnly}>
              {TEXT.free}
            </Link>
          </div>
          {events.length > 0 && (
            <ul className={ui.rows}>
              {events.map((e) => (
                <li key={e.id}>
                  <EventResult event={e} status={mine.get(e.id)} friends={friendsAt(e.id)} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {tab === "organisers" && organisers.length > 0 && <ul className={ui.rows}>{organisers.map((o) => <li key={o.id}>{organiserRow(o, false)}</li>)}</ul>}
      {(tab === "events" ? events.length : organisers.length) === 0 && (
        <p className={ui.muted}>
          {`${TEXT.none} `}
          <Link href={query ? routes.searchFor(query) : routes.search} className={ui.textLink}>
            {TEXT.clearFilters}
          </Link>
        </p>
      )}
      {(tab === "events" ? events.length : organisers.length) > 0 && <p className={ui.muted}>{TEXT.none}</p>}
    </Columns>
  );
}

// One event in the results (C06): photo, title, when and where and the price, friends going, and Going.
function EventResult({ event: e, status, friends }: { event: AttendeeEvent; status?: string; friends: number }) {
  const r = routes.attendeeArea;
  const going = status === "going";
  const when = e.change?.kind === "postponed" ? TEXT.postponedTo(day(e.change.newDate)) : day(e.date);
  return (
    <div className={`${styles.bigRow} ${attendee.eventRow}`}>
      <Thumb size={96} height={64} shape="image" />
      <Link href={r.event(e.id)} className={`${ui.rowText} ${styles.plainLink}`}>
        <span className={ui.rowTitle}>{e.title}</span>
        <span className={hiring.sub}>{[when, e.venue, price(e.priceLkr)].join(" · ")}</span>
        {(going || friends > 0) && <span className={hiring.sub}>{going ? TEXT.youreGoing : TEXT.friendsGoing(friends)}</span>}
      </Link>
      <Link href={going ? r.event(e.id) : `${r.event(e.id)}?dialog=going`} className={`${ui.rowButton} ${going ? ui.rowButtonPrimary : ""}`}>
        {going ? TEXT.goingOn : TEXT.going}
      </Link>
    </div>
  );
}
