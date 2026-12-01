import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Chip, { type ChipTone } from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import ReportDialog from "@/components/portal/attendee/ReportDialog";
import ForumThreadRow from "@/components/portal/attendee/ForumThreadRow";
import ShareEventDialog from "@/components/portal/attendee/ShareEventDialog";
import VenueMap from "@/components/portal/attendee/VenueMap";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import Dialog from "@/components/portal/events/Dialog";
import events from "@/components/portal/events/EventPages.module.css";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import Choice from "@/components/portal/provider/Choice";
import styles from "@/components/portal/provider/Provider.module.css";
import CountedTextarea from "@/components/portal/reviews/CountedTextarea";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import { EVENT_TABS, calendarLinks, catalogueDay, compactCount, isUpcoming, price, startTime, type EventTab } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { AttendeeEvent, AttendeeState, EventQuestion } from "@/lib/data/attendee-types";
import { formatCount, formatList, formatWhen } from "@/lib/format";
import { clock, day, lkr } from "@/lib/provider";
import { routes } from "@/lib/routes";
import { markEvent, markGoing, postQuestion, setFollowing } from "../actions";

export const metadata: Metadata = { title: "Event" };

const TEXT = {
  when: (d: string, from: string, to: string, venue: string) => `${d} · ${from} – ${to} · ${venue}`,
  movedWhen: (was: string, now: string, time: string, venue: string) => `Was ${was} · now ${now} · ${time} · ${venue}`,
  cancelledWhen: (was: string, venue: string) => `Was ${was} · ${venue}`,
  chip: { late: (t: string) => `Running late · ${t}`, onTime: "On time", postponed: "Postponed", cancelled: "Cancelled" },
  verifiedOrganiser: "✓ Verified organiser",
  organiserLine: (rating: number, followers: string) => `Organiser · ★ ${rating} · ${followers} followers`,
  follow: "Follow",
  following: "Following ✓",
  going: "Going",
  goingOn: "Going ✓",
  interested: "Interested",
  interestedOn: "Interested ✓",
  share: "Share",
  calendar: "Add to calendar",
  stillGoing: "Still going ✓",
  cantMakeIt: "Can’t make it",
  updateCalendar: "Update calendar",
  similar: "See similar events",
  messageOrganiser: "Message the organiser",
  // the banner over the tabs (C07, C39, C40)
  lateTitle: (t: string) => `Running late · now starts ${t}`,
  from: (who: string, note: string) => `From ${who}: “${note}”`,
  postponedTitle: (d: string, t: string) => `Postponed to ${d}, ${t}`,
  fromOrganiser: (note: string) => `From the organiser: “${note}”`,
  stayGoing: " You stay marked Going.",
  cancelledTitle: "This event is cancelled",
  smsToo: " We sent you an SMS too.",
  refunds: "Refunds are handled by the organiser’s ticket seller, not Tezera.",
  gone: "That didn’t save. Try again.",
  tabsLabel: "About the event",
  // About (C30)
  about: "About",
  price: "Price",
  ticketsText: "Tickets are sold by the organiser. Tezera links to their ticket page.",
  freeText: "Free entry. No ticket needed, but mark Going so the organiser knows how many to expect.",
  getTickets: "Get tickets on the organiser’s site",
  schedule: "Schedule",
  movedFrom: (t: string) => ` (moved from ${t})`,
  venue: "Venue",
  map: "Map ›",
  album: "Promo album",
  albumCount: (n: number, who: string) => `${n} items from ${who}`,
  more: (n: number) => `+${n} more`,
  // Know before you go (C07) and What changed (C39)
  know: "Know before you go",
  fromWho: (who: string) => `From ${who}`,
  knowParts: { dressCode: "Dress code", parking: "Parking and transport", rules: "Rules", bring: "What to bring", foodPrices: "Food and drink", ifRains: "If it rains" },
  noKnow: "The organiser hasn’t added this yet.",
  changed: "What changed",
  date: "Date",
  time: "Time",
  same: (what: string) => `${what}, same`,
  tickets: "Tickets",
  // Line-up (C31)
  lineup: "Line-up and schedule",
  was: (t: string) => `Was ${t}`,
  movedNote: (mins: number) => `Every act moved ${mins} minutes later tonight because the event is running late.`,
  noLineup: "The organiser hasn’t posted a line-up yet.",
  // Stalls (C32)
  stalls: (n: number) => `${n} stall${n === 1 ? "" : "s"}`,
  stallTypes: { all: "All", Food: "Food", Drinks: "Drinks", Merch: "Merch" },
  findItem: "Search an item, like “kottu” or “iced coffee”",
  find: "Find",
  stallHead: { stall: "Stall", vendor: "Vendor", prices: "Prices", rating: "Rating" },
  range: (a: number, b: number) => `${lkr(a)} – ${formatCount(b)}`,
  view: "View ›",
  noStalls: "No stalls match.",
  // Q&A (C33)
  qa: "Questions and answers",
  ask: "Ask a question",
  qaIntro: "Ask the organiser. Answers are public, so check earlier ones first. Admins moderate.",
  answeredBy: (who: string, a: string) => `Answered by ${who}: ${a}`,
  answered: (a: string) => `Answered: ${a}`,
  waiting: "Waiting for the organiser",
  asked: (who: string, when: string) => `${who} · ${when}`,
  you: "You",
  yourQuestion: "Your question",
  report: "Report",
  noQuestions: "No questions yet.",
  // Board (C34)
  board: "Event board",
  newPost: "New post",
  boardIntro: "Meetups, carpools and tips from people going. Organisers and stall vendors post here too.",
  noThreads: "Nothing on the board yet.",
  // the right-hand column
  yourNight: "Your night",
  venueMap: "Venue map",
  openMap: "Open map",
  noMap: "The organiser hasn’t published a map yet.",
  areGoing: (names: string[]) => `${formatList(names)} ${names.length === 1 ? "is" : "are"} going`,
  isInterested: (names: string[]) => `${formatList(names)} ${names.length === 1 ? "is" : "are"} interested`,
  groupChat: "Event group chat",
  chatText: (n: number) => `${formatCount(n)} people who are going are chatting here. Only people marked Going can join.`,
  openChat: "Open group chat",
  joinChat: "Join group chat",
  onlyGoing: "Only people marked Going can join the group chat.",
  markToJoin: "Mark Going to join",
  stallsHere: "Stalls at this event",
  all: (n: number) => `All ${n}`,
  stallLine: (type: string, rating: number) => `${type} · ★ ${rating}`,
  friendsGoing: "Friends going",
  noFriends: "None of your friends yet.",
  counts: (going: number, interested: number) => `${formatCount(going)} going · ${formatCount(interested)} interested`,
  similarEvents: "Similar events",
  noSimilar: "Nothing similar coming up.",
  // dialogs
  close: "Close",
  cancel: "Cancel",
  // Mark Going (C38)
  goingTitle: (t: string) => `You’re going to ${t}`,
  whoSees: "Who sees that you’re going?",
  audience: {
    "only-me": ["Only me", "Private"],
    friends: ["Friends", ""],
    everyone: ["Everyone", "Shows on the event page and your profile"],
  },
  friendsCount: (n: number) => `${formatCount(n)} friends`,
  yourDefault: ", your default",
  joinTheChat: "Join the event group chat",
  chatting: (n: number) => `${formatCount(n)} people going are chatting`,
  inChat: "You’re in the group chat",
  goingFree: "Going also lets you review the event after it ends. Entry is free, so there’s no ticket to buy.",
  goingPaid: "Going also lets you review the event after it ends. Tickets are sold on the organiser’s site.",
  done: "Done",
  notGoing: "I’m not going any more",
  // Add to calendar (C37)
  google: "Google Calendar",
  ics: "Apple or Outlook (.ics file)",
  calendarNote: "If the time changes, we update your Tezera reminder. Calendar copies don’t update.",
  // Leaving for tickets (C41)
  leaving: "You’re leaving Tezera",
  leavingSub: (t: string) => `Tickets for ${t} are sold on the organiser’s site`,
  linkBy: (who: string, verified: boolean) => `Link added by ${who}${verified ? " · Verified organiser" : ""}`,
  leavingNote: "Tezera doesn’t sell tickets or see your payment. Come back and mark Going so friends know and you get live updates.",
  stay: "Stay here",
  openTickets: "Open ticket site",
  // Ask a question (C36)
  askTitle: (who: string) => `Ask ${who}`,
  askSub: "Your question and the answer are public on the event page",
  yourQ: "Your question",
  similarQs: "Similar questions already answered",
  postQ: "Post question",
  questionError: "Write a question first, up to 300 characters.",
  // Promo album (C79)
  albumTitle: (t: string, who: string, n: number, total: number) => `${t} · from ${who} · ${n} of ${total}`,
  previous: "Previous",
  next: "Next",
  saveImage: "Save image",
} as const;

type Props = {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ tab?: string; dialog?: string; item?: string; type?: string; q?: string; error?: string }>;
};

// An event as attendees see it (Figma C07 know before you go, C30 about, C31 line-up, C32 stalls,
// C33 Q&A, C34 board; C75 not going yet, C39 postponed, C40 cancelled). Going opens Mark Going
// (C38); Share (C80), Add to calendar (C37), tickets (C41), Ask (C36), a promo photo (C79) and
// Report (C58) open as dialogs with ?dialog=.
export default async function AttendeeEventPage({ params, searchParams }: Props) {
  const session = await requireRole("attendee");
  const { eventId } = await params;
  const state = await getAttendeeState(session);
  const e = state?.catalogue.find((x) => x.id === eventId);
  if (!state || !e) notFound();
  const q = await searchParams;
  const now = new Date();
  const r = routes.attendeeArea;

  const mine = state.events.find((x) => x.id === e.id);
  const going = mine?.status === "going";
  const interested = mine?.status === "interested";
  const org = state.organisers.find((o) => o.id === e.organiserId);
  const who = org?.name ?? "";
  const following = state.following.some((f) => f.id === e.organiserId);
  const cancelled = e.change?.kind === "cancelled";
  const newDate = e.change?.kind === "postponed" ? e.change.newDate : null;

  const first: EventTab = going ? "know" : "about";
  const tab: EventTab = (Object.keys(EVENT_TABS) as EventTab[]).find((t) => t === q.tab) ?? first;
  const here = r.event(e.id);
  const tabHref = (t: EventTab) => (t === first ? here : `${here}?tab=${t}`);
  const current = tabHref(tab);
  const dialog = (d: string, more = "") => `${current}${current.includes("?") ? "&" : "?"}dialog=${d}${more}`;

  const friends = state.people.filter((p) => p.relation === "friend");
  const friendsGoing = friends.filter((p) => p.going.some((g) => g.eventId === e.id));
  const friendsInterested = friends.filter((p) => p.interested.includes(e.id));
  const firstName = (name: string) => name.split(" ")[0];
  const chat = state.conversations.find((c) => c.kind === "group" && c.withId === e.id);
  const organiserChat = state.conversations.find((c) => c.kind === "organiser" && c.withId === e.organiserId);
  const topStalls = [...e.stalls].sort((a, b) => b.rating - a.rating).slice(0, 2);

  // the line under the title, and the status chip beside the category
  let when = TEXT.when(day(e.date), clock(e.startTime), clock(e.endTime), `${e.venue}, ${e.district}`);
  let chip: [ChipTone, string] = ["good", TEXT.chip.onTime];
  if (e.change?.kind === "late") chip = ["warn", TEXT.chip.late(clock(e.change.newTime))];
  if (newDate) {
    when = TEXT.movedWhen(day(e.date), day(newDate), clock(e.startTime), e.venue);
    chip = ["warn", TEXT.chip.postponed];
  }
  if (cancelled) {
    when = TEXT.cancelledWhen(day(e.date), e.venue);
    chip = ["danger", TEXT.chip.cancelled];
  }

  const banner =
    e.change?.kind === "late" ? (
      <Banner tone="warn" title={TEXT.lateTitle(clock(e.change.newTime))} text={TEXT.from(who, e.changeNote)} />
    ) : newDate ? (
      <Banner tone="warn" title={TEXT.postponedTitle(day(newDate), clock(e.startTime))} text={TEXT.fromOrganiser(e.changeNote) + (going ? TEXT.stayGoing : "")} />
    ) : cancelled ? (
      <Banner tone="danger" title={TEXT.cancelledTitle} text={TEXT.fromOrganiser(e.changeNote) + (going && state.settings.channels.sms ? TEXT.smsToo : "")} />
    ) : null;

  const buttons = cancelled ? (
    <div className={styles.pair}>
      <Link href={routes.searchFor(e.category)} className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
        {TEXT.similar}
      </Link>
      <MaybeLink href={organiserChat ? `${r.messages}?c=${organiserChat.id}` : undefined} className={forms.bigButton}>
        {TEXT.messageOrganiser}
      </MaybeLink>
    </div>
  ) : newDate && going ? (
    <div className={styles.buttonRow}>
      <Link href={r.myEvents} className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
        {TEXT.stillGoing}
      </Link>
      <form action={markEvent.bind(null, e.id, null, current)} className={styles.formFill}>
        <button type="submit" className={forms.bigButton}>
          {TEXT.cantMakeIt}
        </button>
      </form>
      <Link href={dialog("calendar")} scroll={false} className={forms.bigButton}>
        {TEXT.updateCalendar}
      </Link>
    </div>
  ) : (
    <div className={attendee.eventButtons}>
      <Link href={dialog("going")} scroll={false} className={`${forms.bigButton} ${going ? forms.bigButtonPrimary : attendee.softButton}`}>
        {going ? TEXT.goingOn : TEXT.going}
      </Link>
      <form action={markEvent.bind(null, e.id, interested ? null : "interested", current)}>
        <button type="submit" className={`${forms.bigButton} ${attendee.softButton}`} aria-pressed={interested}>
          {interested ? TEXT.interestedOn : TEXT.interested}
        </button>
      </form>
      <Link href={dialog("share")} scroll={false} className={`${forms.bigButton} ${attendee.softButton}`}>
        {TEXT.share}
      </Link>
      <Link href={dialog("calendar")} scroll={false} className={`${forms.bigButton} ${attendee.softButton}`}>
        {TEXT.calendar}
      </Link>
    </div>
  );

  const friendsLine = (friendsGoing.length > 0 || friendsInterested.length > 0) && (
    <div className={styles.greyRow}>
      <span className={attendee.faces} aria-hidden="true">
        {[...friendsGoing, ...friendsInterested].slice(0, 3).map((p) => (
          <Thumb key={p.id} size={28} shape="round" />
        ))}
      </span>
      <span className={hiring.sub}>
        {[
          friendsGoing.length ? TEXT.areGoing(friendsGoing.map((p) => firstName(p.name))) : "",
          friendsInterested.length ? TEXT.isInterested(friendsInterested.map((p) => firstName(p.name))) : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </div>
  );

  const stallsPanel = e.stalls.length > 0 && (
    <Panel title={TEXT.stallsHere} link={{ label: TEXT.all(e.stalls.length), href: tabHref("stalls") }}>
      {topStalls.map((s) => (
        <Link key={s.id} href={r.stall(e.id, s.id)} className={hiring.whiteRow}>
          <Thumb size={36} />
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{`${s.number} · ${s.name}`}</span>
            <span className={hiring.sub}>{TEXT.stallLine(s.type, s.rating)}</span>
          </span>
        </Link>
      ))}
    </Panel>
  );

  const similar = state.catalogue.filter((x) => x.id !== e.id && x.category === e.category && isUpcoming(x, now)).slice(0, 2);

  const aside = cancelled ? (
    <Panel title={TEXT.similarEvents} empty={similar.length === 0 ? TEXT.noSimilar : undefined}>
      {similar.length > 0 &&
        similar.map((x) => (
          <Link key={x.id} href={r.event(x.id)} className={hiring.whiteRow}>
            <Thumb size={40} />
            <span className={ui.rowText}>
              <span className={ui.rowTitle}>{x.title}</span>
              <span className={hiring.sub}>{[day(catalogueDay(x)), x.venue, x.priceLkr === 0 ? price(0) : ""].filter(Boolean).join(" · ")}</span>
            </span>
          </Link>
        ))}
    </Panel>
  ) : going ? (
    <>
      <Panel title={newDate ? TEXT.venueMap : TEXT.yourNight}>
        {e.zones.length + e.pins.length > 0 ? (
          <>
            <VenueMap zones={e.zones} pins={e.pins} small />
            <Link href={r.venueMap(e.id)} className={ui.wideButton}>
              {TEXT.openMap}
            </Link>
          </>
        ) : (
          <p className={styles.foot}>{TEXT.noMap}</p>
        )}
        {friendsLine}
        <div className={`${styles.post} ${styles.stack}`}>
          <span className={ui.rowTitle}>{TEXT.groupChat}</span>
          <span className={hiring.sub}>{TEXT.chatText(e.chatMembers)}</span>
          {chat ? (
            <Link href={`${r.messages}?c=${chat.id}`} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
              {TEXT.openChat}
            </Link>
          ) : (
            <Link href={dialog("going")} scroll={false} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
              {TEXT.joinChat}
            </Link>
          )}
        </div>
      </Panel>
      {stallsPanel}
    </>
  ) : (
    <>
      <Panel title={TEXT.friendsGoing} empty={friendsGoing.length + friendsInterested.length === 0 ? TEXT.noFriends : undefined}>
        {[...friendsGoing, ...friendsInterested].map((p) => (
          <Link key={p.id} href={r.friend(p.id)} className={hiring.whiteRow}>
            <Thumb size={36} shape="round" />
            <span className={ui.rowText}>
              <span className={ui.rowTitle}>{firstName(p.name)}</span>
              <span className={hiring.sub}>{friendsGoing.includes(p) ? TEXT.going : TEXT.interested}</span>
            </span>
          </Link>
        ))}
      </Panel>
      <Panel title={TEXT.groupChat}>
        <p className={styles.foot}>{TEXT.onlyGoing}</p>
        <Link href={dialog("going")} scroll={false} className={`${ui.wideButton} ${styles.primaryWide}`}>
          {TEXT.markToJoin}
        </Link>
      </Panel>
      <Panel title={e.ageRating}>
        <p className={styles.foot}>{TEXT.counts(e.going, e.interested)}</p>
      </Panel>
      {stallsPanel}
    </>
  );

  return (
    <>
      {/* the header and live banner run across both columns, as in C07 */}
      <div className={attendee.eventPage}>
        <article className={attendee.eventHead} aria-labelledby="event-title">
          <span className={styles.fluid}>
            <Thumb size={300} height={260} shape="image" />
          </span>
          <div className={attendee.eventHeadText}>
            <span className={styles.inline}>
              <span className={attendee.tag}>{e.kind}</span>
              <Chip tone={chip[0]}>{chip[1]}</Chip>
              {org?.verified && <Chip tone="soft">{TEXT.verifiedOrganiser}</Chip>}
            </span>
            <h1 id="event-title" className={attendee.eventTitle}>
              {e.title}
            </h1>
            <p className={hiring.lede}>{when}</p>
            {org && (
              <div className={attendee.organiserStrip}>
                <Thumb size={40} shape="round" />
                <Link href={r.organiser(org.id)} className={`${ui.rowText} ${styles.plainLink}`}>
                  <span className={ui.rowTitle}>{org.verified ? `${org.name} ✓` : org.name}</span>
                  <span className={hiring.sub}>{TEXT.organiserLine(org.rating, compactCount(org.followers))}</span>
                </Link>
                <form action={setFollowing.bind(null, org.id, !following, current)}>
                  <button type="submit" className={`${ui.rowButton} ${following ? ui.rowButtonPrimary : ui.rowButtonWhite}`} aria-pressed={following}>
                    {following ? TEXT.following : TEXT.follow}
                  </button>
                </form>
              </div>
            )}
            {buttons}
          </div>
        </article>
        {banner}
        {q.error === "gone" && (
          <p role="alert" className={`${styles.banner} ${styles.warnBanner}`}>
            {TEXT.gone}
          </p>
        )}
        <Columns aside={aside}>
        <Tabs label={TEXT.tabsLabel} current={tab} tabs={(Object.keys(EVENT_TABS) as EventTab[]).map((t) => ({ key: t, label: EVENT_TABS[t], href: tabHref(t) }))} />
        {cancelled && <p className={ui.muted}>{TEXT.refunds}</p>}

        {tab === "about" && <AboutTab event={e} who={who} albumHref={(i) => dialog("album", `&item=${i}`)} ticketsHref={dialog("tickets")} />}
        {tab === "know" && (
          <>
            {newDate && (
              <section className={events.card} aria-labelledby="changed-title">
                <h2 id="changed-title" className={hiring.cardTitle}>
                  {TEXT.changed}
                </h2>
                <dl className={events.facts}>
                  <dt>{TEXT.date}</dt>
                  <dd>{`${day(e.date)} → ${day(newDate)}`}</dd>
                  <dt>{TEXT.time}</dt>
                  <dd>{TEXT.same(clock(e.startTime))}</dd>
                  <dt>{TEXT.venue}</dt>
                  <dd>{TEXT.same(e.venue)}</dd>
                  {e.ticketsNote && (
                    <>
                      <dt>{TEXT.tickets}</dt>
                      <dd>{e.ticketsNote}</dd>
                    </>
                  )}
                </dl>
              </section>
            )}
            {!cancelled && <KnowCard event={e} who={who} />}
            {!cancelled && <QuestionsCard questions={e.questions.slice(0, 3)} who={who} askHref={`${tabHref("qa")}&dialog=ask`} now={now} />}
          </>
        )}
        {tab === "lineup" && <LineupCard event={e} />}
        {tab === "stalls" && <StallsTab event={e} type={q.type} query={q.q} here={tabHref("stalls")} />}
        {tab === "qa" && (
          <>
            <div className={hiring.cardHead}>
              <h2 className={hiring.cardTitle}>{TEXT.qa}</h2>
              <Link href={dialog("ask")} scroll={false} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
                {TEXT.ask}
              </Link>
            </div>
            <p className={ui.muted}>{TEXT.qaIntro}</p>
            {e.questions.length === 0 && <p className={ui.muted}>{TEXT.noQuestions}</p>}
            {e.questions.map((x) => (
              <section key={x.id} className={events.card} aria-label={x.text}>
                <div className={hiring.cardHead}>
                  <h3 className={ui.rowTitle}>{x.text}</h3>
                  {!x.answer && !x.by && <Chip tone="soft">{TEXT.yourQuestion}</Chip>}
                  {!x.answer && x.by && (
                    <Link href={dialog("report", `&item=${x.id}`)} scroll={false} className={ui.rowButton}>
                      {TEXT.report}
                    </Link>
                  )}
                </div>
                <p className={ui.muted}>{[TEXT.asked(x.by ?? TEXT.you, formatWhen(x.at, now)), x.answer ? "" : TEXT.waiting.toLowerCase()].filter(Boolean).join(" · ")}</p>
                {x.answer && (
                  <div className={styles.greyRow}>
                    <Thumb size={32} shape="round" />
                    <span className={ui.rowText}>
                      <span className={ui.rowTitle}>{org?.verified ? `${who} ✓` : who}</span>
                      <span className={hiring.sub}>{x.answer}</span>
                    </span>
                  </div>
                )}
              </section>
            ))}
          </>
        )}
        {tab === "board" && (
          <>
            <div className={hiring.cardHead}>
              <h2 className={hiring.cardTitle}>{TEXT.board}</h2>
              {/* New post (C51) is for the boards of events the attendee is going to */}
              {state.boards.some((b) => b.eventId === e.id) && (
                <Link href={`${r.community}?dialog=new&board=${e.id}`} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
                  {TEXT.newPost}
                </Link>
              )}
            </div>
            <p className={ui.muted}>{TEXT.boardIntro}</p>
            {state.threads.filter((t) => t.eventId === e.id).length === 0 ? (
              <p className={ui.muted}>{TEXT.noThreads}</p>
            ) : (
              <ul className={ui.rows}>
                {state.threads
                  .filter((t) => t.eventId === e.id)
                  .sort((a, b) => b.upvotes - a.upvotes)
                  .map((t) => (
                    <li key={t.id}>
                      <ForumThreadRow thread={t} back={current} />
                    </li>
                  ))}
              </ul>
            )}
          </>
        )}
        </Columns>
      </div>

      <Dialogs event={e} dialog={q.dialog} item={q.item} error={q.error} who={who} verified={Boolean(org?.verified)} current={current} dialogHref={dialog} state={state} going={going} />
    </>
  );
}

// The coloured line under the header: running late, postponed or cancelled (C07, C39, C40).
function Banner({ tone, title, text }: { tone: "warn" | "danger"; title: string; text: string }) {
  return (
    <div className={`${styles.banner} ${tone === "warn" ? styles.warnBanner : styles.dangerBanner}`} role="status">
      <span className={styles.dot} aria-hidden="true" />
      <span className={styles.bannerText}>
        <span className={ui.rowTitle}>{title}</span>
        <span className={hiring.sub}>{text}</span>
      </span>
    </div>
  );
}

// About (C30, C75): the description, price and tickets, schedule, venue and promo album.
function AboutTab({ event: e, who, albumHref, ticketsHref }: { event: AttendeeEvent; who: string; albumHref: (i: number) => string; ticketsHref: string }) {
  // Figma shows seven tiles and "+5 more" when there are more than eight
  const shown = e.albumTotal > e.album.length || e.album.length > 8 ? e.album.slice(0, 7) : e.album;
  const more = e.albumTotal - shown.length;
  return (
    <>
      <section className={events.card} aria-labelledby="about-title">
        <h2 id="about-title" className={hiring.cardTitle}>
          {TEXT.about}
        </h2>
        <p className={styles.foot}>{e.about}</p>
      </section>
      <section className={events.card} aria-labelledby="price-title">
        <div className={hiring.cardHead}>
          <h2 id="price-title" className={hiring.cardTitle}>
            {TEXT.price}
          </h2>
          <span className={styles.bigScore}>{price(e.priceLkr)}</span>
        </div>
        <p className={styles.foot}>{e.ticketUrl ? TEXT.ticketsText : TEXT.freeText}</p>
        {e.ticketUrl && (
          <Link href={ticketsHref} scroll={false} className={`${ui.wideButton} ${styles.primaryWide}`}>
            {TEXT.getTickets}
          </Link>
        )}
      </section>
      {e.schedule.length > 0 && (
        <section className={events.card} aria-labelledby="schedule-title">
          <h2 id="schedule-title" className={hiring.cardTitle}>
            {TEXT.schedule}
          </h2>
          <dl className={events.facts}>
            {e.schedule.map((s) => (
              <Fact key={s.time} label={clock(s.time)} value={s.what + (s.was ? TEXT.movedFrom(clock(s.was)) : "")} />
            ))}
          </dl>
        </section>
      )}
      <section className={events.card} aria-labelledby="venue-title">
        <h2 id="venue-title" className={hiring.cardTitle}>
          {TEXT.venue}
        </h2>
        <div className={styles.greyRow}>
          <Thumb size={36} />
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{e.address}</span>
            {e.venueNote && <span className={hiring.sub}>{e.venueNote}</span>}
          </span>
          {e.zones.length + e.pins.length > 0 && (
            <Link href={routes.attendeeArea.venueMap(e.id)} className={ui.textLink}>
              {TEXT.map}
            </Link>
          )}
        </div>
      </section>
      {shown.length > 0 && (
        <section className={styles.stack} aria-labelledby="album-title">
          <div className={hiring.cardHead}>
            <h2 id="album-title" className={hiring.cardTitle}>
              {TEXT.album}
            </h2>
            <span className={hiring.sub}>{TEXT.albumCount(e.albumTotal, who)}</span>
          </div>
          <ul className={attendee.album}>
            {shown.map((a, i) => (
              <li key={a.label}>
                <Link href={albumHref(i + 1)} scroll={false} className={`${attendee.albumTile} ${styles.fluid}`}>
                  <Thumb size={175} height={150} shape="image" />
                  <span className={attendee.tag}>{a.video ? `▶ ${a.label}` : a.label}</span>
                </Link>
              </li>
            ))}
            {more > 0 && (
              <li>
                <Link href={albumHref(shown.length + 1)} scroll={false} className={`${attendee.albumTile} ${styles.fluid}`}>
                  <Thumb size={175} height={150} shape="image" />
                  <span className={attendee.tag}>{TEXT.more(more)}</span>
                </Link>
              </li>
            )}
          </ul>
        </section>
      )}
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

// Know before you go (C07): six tiles from the organiser.
function KnowCard({ event: e, who }: { event: AttendeeEvent; who: string }) {
  const know = e.know;
  const parts = Object.entries(TEXT.knowParts) as [keyof typeof TEXT.knowParts, string][];
  return (
    <section className={events.card} aria-labelledby="know-title">
      <div className={hiring.cardHead}>
        <h2 id="know-title" className={hiring.cardTitle}>
          {TEXT.know}
        </h2>
        <span className={hiring.sub}>{TEXT.fromWho(who)}</span>
      </div>
      {know ? (
        <div className={attendee.knowGrid}>
          {parts
            .filter(([key]) => know[key])
            .map(([key, label]) => (
              <div key={key} className={attendee.knowTile}>
                <Thumb size={32} radius={8} />
                <span className={ui.rowTitle}>{label}</span>
                <span className={hiring.sub}>{know[key]}</span>
              </div>
            ))}
        </div>
      ) : (
        <p className={ui.muted}>{TEXT.noKnow}</p>
      )}
    </section>
  );
}

// The first questions under Know before you go (C07), with a link to ask one.
function QuestionsCard({ questions, who, askHref, now }: { questions: EventQuestion[]; who: string; askHref: string; now: Date }) {
  return (
    <section className={events.card} aria-labelledby="questions-title">
      <div className={hiring.cardHead}>
        <h2 id="questions-title" className={hiring.cardTitle}>
          {TEXT.qa}
        </h2>
        <Link href={askHref} scroll={false} className={ui.textLink}>
          {TEXT.ask}
        </Link>
      </div>
      {questions.length === 0 && <p className={ui.muted}>{TEXT.noQuestions}</p>}
      {questions.map((x) => (
        <div key={x.id} className={styles.greyRow}>
          <span className={x.answer ? styles.tick : `${styles.tick} ${ui.chipSoft}`} aria-hidden="true">
            {x.answer ? "✓" : "?"}
          </span>
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{x.text}</span>
            <span className={hiring.sub}>{x.answer ? (x.by ? TEXT.answeredBy(who, x.answer) : TEXT.answered(x.answer)) : x.by ? TEXT.waiting : `${TEXT.waiting} · ${formatWhen(x.at, now)}`}</span>
          </span>
        </div>
      ))}
    </section>
  );
}

// Line-up (C31): each act, and the time it had before the event ran late.
function LineupCard({ event: e }: { event: AttendeeEvent }) {
  const moved = e.lineup.find((l) => l.was);
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return (
    <section className={events.card} aria-labelledby="lineup-title">
      <div className={hiring.cardHead}>
        <h2 id="lineup-title" className={hiring.cardTitle}>
          {TEXT.lineup}
        </h2>
        {e.lineup[0] && <span className={hiring.sub}>{e.lineup[0].stage}</span>}
      </div>
      {e.lineup.length === 0 && <p className={ui.muted}>{TEXT.noLineup}</p>}
      {e.lineup.map((l) => (
        <div key={`${l.stage}-${l.time}`} className={styles.greyRow}>
          <span className={ui.rowTitle}>{clock(l.time)}</span>
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{l.act}</span>
            {l.was && <span className={hiring.sub}>{TEXT.was(clock(l.was))}</span>}
          </span>
        </div>
      ))}
      {moved?.was && <p className={ui.muted}>{TEXT.movedNote(minutes(moved.time) - minutes(moved.was))}</p>}
    </section>
  );
}

// Stalls (C32): filter by type, search an item, and open a stall (C35).
function StallsTab({ event: e, type, query, here }: { event: AttendeeEvent; type?: string; query?: string; here: string }) {
  const types = Object.keys(TEXT.stallTypes) as (keyof typeof TEXT.stallTypes)[];
  const picked = types.find((t) => t === type) ?? "all";
  const words = (query ?? "").trim().toLowerCase();
  const shown = e.stalls
    .filter((s) => picked === "all" || s.type === picked)
    .filter((s) => !words || [s.name, s.detail, ...s.menu.map((m) => m.item)].some((x) => x.toLowerCase().includes(words)));
  const typeHref = (t: string) => (t === "all" ? here : `${here}&type=${t}`);
  return (
    <section className={tables.section} aria-labelledby="stalls-title">
      <div className={tables.sectionHead}>
        <h2 id="stalls-title" className={hiring.cardTitle}>
          {TEXT.stalls(e.stalls.length)}
        </h2>
        <span className={styles.pills}>
          {types.map((t) => (
            <Link key={t} href={typeHref(t)} scroll={false} className={`${styles.pill} ${t === picked ? styles.pillOn : ""}`} aria-current={t === picked ? "page" : undefined}>
              {TEXT.stallTypes[t]}
            </Link>
          ))}
        </span>
      </div>
      <form className={styles.searchRow} role="search">
        <input type="hidden" name="tab" value="stalls" />
        {picked !== "all" && <input type="hidden" name="type" value={picked} />}
        <input name="q" defaultValue={query ?? ""} placeholder={TEXT.findItem} aria-label={TEXT.findItem} className={`${forms.input} ${styles.whiteField}`} />
        <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
          {TEXT.find}
        </button>
      </form>
      {shown.length === 0 ? (
        <p className={ui.muted}>{TEXT.noStalls}</p>
      ) : (
        <div className={tables.tableCard}>
          <table className={tables.table}>
            <thead>
              <tr>
                <th scope="col">{TEXT.stallHead.stall}</th>
                <th scope="col">{TEXT.stallHead.vendor}</th>
                <th scope="col">{TEXT.stallHead.prices}</th>
                <th scope="col">{TEXT.stallHead.rating}</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td className={tables.strong}>{s.number}</td>
                  <td>
                    <span className={ui.rowText}>
                      <span className={ui.rowTitle}>{s.name}</span>
                      <span className={hiring.sub}>{s.detail}</span>
                    </span>
                  </td>
                  <td>{TEXT.range(s.minLkr, s.maxLkr)}</td>
                  <td>{`★ ${s.rating}`}</td>
                  <td className={tables.end}>
                    <Link href={routes.attendeeArea.stall(e.id, s.id)} className={ui.textLink}>
                      {TEXT.view}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type DialogsProps = {
  event: AttendeeEvent;
  dialog?: string;
  item?: string;
  error?: string;
  who: string;
  verified: boolean;
  current: string;
  dialogHref: (d: string, more?: string) => string;
  state: AttendeeState;
  going: boolean;
};

// The dialogs over the event page, by ?dialog=.
function Dialogs({ event: e, dialog, item, error, who, verified, current, dialogHref, state, going }: DialogsProps) {
  const mine = state.events.find((x) => x.id === e.id);
  const inChat = state.conversations.some((c) => c.kind === "group" && c.withId === e.id);

  if (dialog === "share") return <ShareEventDialog event={{ title: e.title, date: catalogueDay(e), venue: e.venue, shortLink: e.link }} closeHref={current} />;

  if (dialog === "going" && e.change?.kind !== "cancelled") {
    const chosen = mine?.status === "going" ? mine.visibility : state.privacy.going;
    return (
      <Dialog title={TEXT.goingTitle(e.title)} subtitle={`${day(catalogueDay(e))} · ${clock(startTime(e))} · ${e.venue}`} closeHref={current} closeLabel={TEXT.close} narrow>
        <form action={markGoing.bind(null, e.id, current)} className={tables.dialogForm}>
          <fieldset className={hiring.plainFieldset}>
            <legend className={forms.label}>{TEXT.whoSees}</legend>
            {(Object.keys(TEXT.audience) as (keyof typeof TEXT.audience)[]).map((a) => {
              const [title, hint] = TEXT.audience[a];
              const fullHint = (a === "friends" ? TEXT.friendsCount(state.profile.friendsCount) : hint) + (a === state.privacy.going ? TEXT.yourDefault : "");
              return <Choice key={a} type="radio" name="audience" value={a} title={title} hint={fullHint} defaultChecked={a === chosen} />;
            })}
          </fieldset>
          {inChat ? (
            <p className={ui.muted}>{TEXT.inChat}</p>
          ) : (
            <Choice type="checkbox" name="chat" value="yes" title={TEXT.joinTheChat} hint={TEXT.chatting(e.chatMembers)} defaultChecked />
          )}
          <p className={ui.muted}>{e.ticketUrl ? TEXT.goingPaid : TEXT.goingFree}</p>
          <div className={tables.dialogActions}>
            <Link href={current} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
              {TEXT.cancel}
            </Link>
            <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
              {TEXT.done}
            </button>
          </div>
        </form>
        {going && (
          <form action={markEvent.bind(null, e.id, null, current)}>
            <button type="submit" className={forms.textButton}>
              {TEXT.notGoing}
            </button>
          </form>
        )}
      </Dialog>
    );
  }

  if (dialog === "calendar") {
    const links = calendarLinks(e, `https://tezera.lk${routes.event(e.id)}`);
    return (
      <Dialog title={TEXT.calendar} subtitle={e.title} closeHref={current} closeLabel={TEXT.close} narrow>
        <a href={links.google} target="_blank" rel="noopener noreferrer" className={styles.greyRow}>
          <Thumb size={32} radius={8} />
          <span className={ui.rowTitle}>{TEXT.google}</span>
        </a>
        <a href={links.ics} download={`${e.id}.ics`} className={styles.greyRow}>
          <Thumb size={32} radius={8} />
          <span className={ui.rowTitle}>{TEXT.ics}</span>
        </a>
        <p className={ui.muted}>{TEXT.calendarNote}</p>
      </Dialog>
    );
  }

  if (dialog === "tickets" && e.ticketUrl) {
    return (
      <Dialog title={TEXT.leaving} subtitle={TEXT.leavingSub(e.title)} closeHref={current} closeLabel={TEXT.close} narrow>
        <div className={styles.greyRow}>
          <Thumb size={36} radius={8} />
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{e.ticketUrl.replace(/^https?:\/\//, "")}</span>
            <span className={hiring.sub}>{TEXT.linkBy(who, verified)}</span>
          </span>
        </div>
        <p className={ui.muted}>{TEXT.leavingNote}</p>
        <div className={tables.dialogActions}>
          <Link href={current} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.stay}
          </Link>
          <a href={e.ticketUrl} target="_blank" rel="noopener noreferrer" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.openTickets}
          </a>
        </div>
      </Dialog>
    );
  }

  if (dialog === "ask") {
    const answered = e.questions.filter((x) => x.answer).slice(0, 2);
    return (
      <Dialog title={TEXT.askTitle(who)} subtitle={TEXT.askSub} closeHref={current} closeLabel={TEXT.close} narrow>
        <form action={postQuestion.bind(null, e.id)} className={tables.dialogForm}>
          <CountedTextarea name="question" max={300} label={TEXT.yourQ} />
          {error === "question" && <p className={forms.error}>{TEXT.questionError}</p>}
          {answered.length > 0 && (
            <div className={styles.stack}>
              <span className={forms.label}>{TEXT.similarQs}</span>
              {answered.map((x) => (
                <div key={x.id} className={styles.greyRow}>
                  <span className={styles.tick} aria-hidden="true">
                    ✓
                  </span>
                  <span className={ui.rowText}>
                    <span className={ui.rowTitle}>{x.text}</span>
                    <span className={hiring.sub}>{x.answer}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className={tables.dialogActions}>
            <Link href={current} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
              {TEXT.cancel}
            </Link>
            <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
              {TEXT.postQ}
            </button>
          </div>
        </form>
      </Dialog>
    );
  }

  if (dialog === "album" && e.albumTotal > 0) {
    const n = Math.min(Math.max(1, Number(item) || 1), e.albumTotal);
    const label = e.album[n - 1]?.label ?? "";
    return (
      <Dialog title={TEXT.albumTitle(e.title, who, n, e.albumTotal)} closeHref={current} closeLabel={TEXT.close}>
        <span className={styles.fluid}>
          <Thumb size={540} height={360} shape="image" />
        </span>
        <div className={hiring.cardHead}>
          <span className={styles.inline}>
            <MaybeLink href={n > 1 ? dialogHref("album", `&item=${n - 1}`) : undefined} className={ui.rowButton}>
              {`‹ ${TEXT.previous}`}
            </MaybeLink>
            <MaybeLink href={n < e.albumTotal ? dialogHref("album", `&item=${n + 1}`) : undefined} className={ui.rowButton}>
              {`${TEXT.next} ›`}
            </MaybeLink>
          </span>
          <span className={ui.rowTitle}>{label}</span>
          <MaybeLink className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>{TEXT.saveImage}</MaybeLink>
        </div>
      </Dialog>
    );
  }

  if (dialog === "report") {
    const question = e.questions.find((x) => x.id === item);
    return (
      <ReportDialog
        subject={{ what: question ? `Question on ${e.title}: “${question.text}”` : e.title }}
        here={dialogHref("report", item ? `&item=${item}` : "")}
        closeHref={current}
        kind={question ? "post" : "event"}
        canBlock={false}
        error={error}
      />
    );
  }

  return null;
}
