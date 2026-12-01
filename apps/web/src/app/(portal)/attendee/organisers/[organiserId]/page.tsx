import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import ReportDialog from "@/components/portal/attendee/ReportDialog";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import events from "@/components/portal/events/EventPages.module.css";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import { catalogueDay, compactCount, isUpcoming } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { AttendeeEvent } from "@/lib/data/attendee-types";
import { formatCount, formatList, formatWhen } from "@/lib/format";
import { day, stars } from "@/lib/provider";
import { routes } from "@/lib/routes";
import { setFollowing } from "../../events/actions";

export const metadata: Metadata = { title: "Organiser" };

const TEXT = {
  verified: "Verified",
  line: (kind: string, district: string) => `Organiser · ${kind} · ${district}`,
  follow: "Follow",
  following: "Following",
  message: "Message",
  tiles: { rating: (n: number) => `${formatCount(n)} reviews`, rank: "among organisers", followers: "followers", events: "events run" },
  tabsLabel: "About the organiser",
  tabs: { upcoming: "Upcoming", posts: "Posts and promos", past: "Past events", reviews: "Reviews" },
  going: "Going",
  postponed: "Postponed",
  postponedTo: (d: string) => `Postponed to ${d}`,
  goingCount: (n: number) => `${formatCount(n)} going`,
  noUpcoming: "Nothing coming up.",
  noPosts: "No posts yet.",
  noPast: "No past events on Tezera yet.",
  noReviews: "No reviews yet.",
  promo: (kind: string, title: string) => `${kind === "video" ? "Video" : "Photos"} · ${title}`,
  reviewsFrom: "Reviews from attendees",
  organisation: "Organisation",
  value: "Value",
  friendsFollow: "Friends who follow",
  friendsLine: (names: string[], more: number) => (more ? `${names.join(", ")} and ${more} more` : formatList(names)),
  noFriends: "None of your friends follow them yet.",
  wrong: "Something wrong with this organiser?",
  report: "Report",
} as const;

type Tab = keyof typeof TEXT.tabs;
const TABS = Object.keys(TEXT.tabs) as Tab[];

type Props = { params: Promise<{ organiserId: string }>; searchParams: Promise<{ tab?: string; dialog?: string; error?: string }> };

// An organiser as attendees see them (Figma C22): who they are, their scores, and their upcoming
// events, posts, past events and reviews. Report (C58) opens with ?dialog=report.
export default async function OrganiserPage({ params, searchParams }: Props) {
  const session = await requireRole("attendee");
  const { organiserId } = await params;
  const state = await getAttendeeState(session);
  const o = state?.organisers.find((x) => x.id === organiserId);
  if (!state || !o) notFound();
  const q = await searchParams;
  const now = new Date();
  const r = routes.attendeeArea;
  const tab: Tab = TABS.find((t) => t === q.tab) ?? "upcoming";
  const here = r.organiser(o.id);
  const tabHref = (t: Tab) => (t === "upcoming" ? here : `${here}?tab=${t}`);
  const following = state.following.some((f) => f.id === o.id);
  const chat = state.conversations.find((c) => c.kind === "organiser" && c.withId === o.id);
  const theirs = state.catalogue.filter((e) => e.organiserId === o.id);
  const upcoming = theirs.filter((e) => isUpcoming(e, now)).sort((a, b) => catalogueDay(a).localeCompare(catalogueDay(b)));
  const past = theirs.filter((e) => !isUpcoming(e, now) && e.change?.kind !== "cancelled").sort((a, b) => b.date.localeCompare(a.date));
  // promos name their organiser rather than point to them (Promo in attendee-types.ts)
  const posts = state.promos.filter((p) => p.organiser === o.name);
  const friendNames = o.friendIds.map((id) => state.people.find((p) => p.id === id)?.name.split(" ")[0]).filter((n): n is string => Boolean(n));
  const going = new Set(state.events.filter((e) => e.status === "going").map((e) => e.id));

  const aside = (
    <>
      <Panel title={TEXT.reviewsFrom}>
        <dl className={`${events.tiles} ${events.tiles2}`}>
          <div className={events.tile}>
            <dt className={`${ui.muted} ${events.tileLabel}`}>{TEXT.organisation}</dt>
            <dd className={events.tileValue}>{o.scores.organisation.toFixed(1)}</dd>
          </div>
          <div className={events.tile}>
            <dt className={`${ui.muted} ${events.tileLabel}`}>{TEXT.value}</dt>
            <dd className={events.tileValue}>{o.scores.value.toFixed(1)}</dd>
          </div>
        </dl>
        {o.reviewList[0] && (
          <div className={hiring.whiteRow}>
            <Thumb size={32} shape="round" />
            <span className={ui.rowText}>
              <span className={ui.rowTitle}>{o.reviewList[0].by}</span>
              <span className={hiring.sub}>{`★ ${o.reviewList[0].stars} · ${o.reviewList[0].text}`}</span>
            </span>
          </div>
        )}
      </Panel>
      <Panel title={TEXT.friendsFollow} empty={friendNames.length === 0 ? TEXT.noFriends : undefined}>
        {friendNames.length > 0 && (
          <div className={hiring.whiteRow}>
            <Thumb size={32} shape="round" />
            <span className={ui.rowTitle}>{TEXT.friendsLine(friendNames, o.moreFriends)}</span>
          </div>
        )}
      </Panel>
      <Panel title={TEXT.wrong}>
        <Link href={`${here}?dialog=report`} scroll={false} className={ui.wideButton}>
          {TEXT.report}
        </Link>
      </Panel>
    </>
  );

  return (
    <>
      <Columns aside={aside}>
        <section className={attendee.organiserHead} aria-labelledby="organiser-name">
          <div className={hiring.cardHead}>
            <span className={styles.inline}>
              <Thumb size={80} shape="round" />
              <span className={hiring.pageHeadText}>
                <span className={styles.inline}>
                  <h1 id="organiser-name" className={hiring.pageTitle}>
                    {o.name}
                  </h1>
                  {o.verified && <Chip tone="good">{TEXT.verified}</Chip>}
                  <Chip tone={o.tier === "Top Rated" ? "strong" : "soft"}>{o.tier}</Chip>
                </span>
                <span className={hiring.sub}>{TEXT.line(o.kind, o.district)}</span>
              </span>
            </span>
            <span className={attendee.stackButtons}>
              <form action={setFollowing.bind(null, o.id, !following, here)} className={styles.formFill}>
                <button type="submit" className={`${forms.bigButton} ${following ? forms.bigButtonPrimary : ""}`} aria-pressed={following}>
                  {following ? TEXT.following : TEXT.follow}
                </button>
              </form>
              <MaybeLink href={chat ? `${r.messages}?c=${chat.id}` : undefined} className={forms.bigButton}>
                {TEXT.message}
              </MaybeLink>
            </span>
          </div>
          {o.about && <p className={styles.foot}>{o.about}</p>}
          <dl className={`${events.tiles} ${attendee.fourTiles}`}>
            <Tile value={o.rating.toFixed(1)} label={TEXT.tiles.rating(o.reviews)} />
            <Tile value={`#${o.rank}`} label={TEXT.tiles.rank} />
            <Tile value={compactCount(o.followers)} label={TEXT.tiles.followers} />
            <Tile value={formatCount(o.eventsRun)} label={TEXT.tiles.events} />
          </dl>
        </section>
        <Tabs label={TEXT.tabsLabel} current={tab} tabs={TABS.map((t) => ({ key: t, label: TEXT.tabs[t], href: tabHref(t) }))} />

        {tab === "upcoming" && (upcoming.length === 0 ? <p className={ui.muted}>{TEXT.noUpcoming}</p> : <EventList list={upcoming} going={going} />)}
        {tab === "past" && (past.length === 0 ? <p className={ui.muted}>{TEXT.noPast}</p> : <EventList list={past} going={going} />)}
        {tab === "posts" &&
          (posts.length === 0 ? (
            <p className={ui.muted}>{TEXT.noPosts}</p>
          ) : (
            <ul className={ui.rows}>
              {posts.map((p) => (
                <li key={p.id}>
                  <Link href={`${routes.dashboard}?view=promos`} className={`${styles.bigRow} ${attendee.eventRow}`}>
                    <Thumb size={80} height={64} shape="image" />
                    <span className={ui.rowText}>
                      <span className={ui.rowTitle}>{TEXT.promo(p.kind, p.name)}</span>
                      <span className={hiring.sub}>{p.text}</span>
                      <span className={hiring.sub}>{formatWhen(p.at, now)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        {tab === "reviews" &&
          (o.reviewList.length === 0 ? (
            <p className={ui.muted}>{TEXT.noReviews}</p>
          ) : (
            <ul className={ui.rows}>
              {o.reviewList.map((x) => (
                <li key={x.id} className={styles.post}>
                  <span className={styles.inline}>
                    <span className={ui.rowTitle}>{x.by}</span>
                    <span aria-label={`${x.stars} out of 5 stars`}>{stars(x.stars)}</span>
                    <span className={hiring.sub}>{x.event}</span>
                  </span>
                  <p className={styles.foot}>{x.text}</p>
                </li>
              ))}
            </ul>
          ))}
      </Columns>

      {q.dialog === "report" && <ReportDialog subject={{ what: o.name }} here={`${here}?dialog=report`} closeHref={here} kind="user" canBlock={false} error={q.error} />}
    </>
  );
}

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className={events.tile}>
      <dt className={`${ui.muted} ${events.tileLabel}`}>{label}</dt>
      <dd className={events.tileValue}>{value}</dd>
    </div>
  );
}

// The organiser's events (C22's Upcoming and Past events): when, where and how many are going.
function EventList({ list, going }: { list: AttendeeEvent[]; going: Set<string> }) {
  return (
    <ul className={ui.rows}>
      {list.map((e) => (
        <li key={e.id}>
          <Link href={routes.attendeeArea.event(e.id)} className={`${styles.bigRow} ${attendee.eventRow}`}>
            <Thumb size={80} height={56} shape="image" />
            <span className={ui.rowText}>
              <span className={ui.rowTitle}>{e.title}</span>
              <span className={hiring.sub}>
                {e.change?.kind === "postponed" ? `${TEXT.postponedTo(day(e.change.newDate))} · ${e.venue}` : [day(e.date), e.venue, e.going ? TEXT.goingCount(e.going) : ""].filter(Boolean).join(" · ")}
              </span>
            </span>
            {e.change?.kind === "postponed" ? <Chip tone="warn">{TEXT.postponed}</Chip> : going.has(e.id) && <Chip tone="good">{TEXT.going}</Chip>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
