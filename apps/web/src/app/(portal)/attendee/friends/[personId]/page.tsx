import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import { mutual } from "@/components/portal/attendee/PersonRow";
import ReportDialog from "@/components/portal/attendee/ReportDialog";
import Dialog from "@/components/portal/events/Dialog";
import events from "@/components/portal/events/EventPages.module.css";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { Person, PersonEvent } from "@/lib/data/attendee-types";
import { formatCount } from "@/lib/format";
import { day } from "@/lib/provider";
import { routes } from "@/lib/routes";
import { addFriend, answerRequest, blockFriend } from "../actions";

export const metadata: Metadata = { title: "Profile" };

const TEXT = {
  back: "‹ Back",
  meta: (p: Person) => `@${p.handle} · ${p.district} · ${mutual(p.mutualFriends)}`,
  friends: "Friends ✓",
  message: "Message",
  add: "Add friend",
  accept: "Accept",
  decline: "Decline",
  requested: "Requested",
  eventsAttended: "events attended",
  friendsCount: "friends",
  following: "following",
  tabsLabel: "Their profile",
  tabs: { going: "Going", past: "Past events", friends: "Friends" },
  going: (date: string) => `${date} · Going`,
  went: (date: string) => `${date} · Went`,
  youToo: "You’re going too",
  noGoing: "Nothing coming up that they share.",
  noPast: "No past events they share.",
  seenAsFriend: (first: string) => `You see what ${first} shares with friends. Anything they keep to themselves doesn’t show.`,
  seenAsOther: (first: string) => `You see what ${first} shares with everyone.`,
  shared: "Shared interests",
  noShared: "No interests in common yet.",
  problem: "Problem with this person?",
  block: "Block",
  report: "Report",
  // C59
  close: "Close",
  blockTitle: (name: string) => `Block ${name}?`,
  blockText: "They can’t message you, see your profile or find you in search. They aren’t told.",
  blockFriend: "You also stop being friends.",
  cancel: "Cancel",
  emptyTitle: "Profiles aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

type Query = { tab?: string; dialog?: string; error?: string };

// Another attendee's profile (Figma C56): who they are, what they're going to and went to, and what
// you share. Block (C59) and Report (C58) open as dialogs with ?dialog=.
export default async function PersonPage({ params, searchParams }: { params: Promise<{ personId: string }>; searchParams: Promise<Query> }) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const { personId } = await params;
  const query = await searchParams;
  const p = state.people.find((x) => x.id === personId);
  // a blocked person's profile doesn't open (C59: they can't see yours either)
  if (!p || state.blocked.some((b) => b.id === p.id)) notFound();

  const r = routes.attendeeArea;
  const tab = query.tab === "past" ? "past" : "going";
  const base = r.friend(p.id);
  const here = tab === "past" ? `${base}?tab=past` : base;
  const withDialog = (d: string) => `${here}${here.includes("?") ? "&" : "?"}dialog=${d}`;
  const first = p.name.split(" ")[0];
  const myGoing = new Set(state.events.filter((e) => e.status === "going").map((e) => e.id));
  const shared = p.interests.filter((i) => state.profile.interests.includes(i));
  const list = tab === "past" ? p.past : p.going;

  const aside = (
    <>
      <Panel title={TEXT.shared}>
        {shared.length === 0 ? (
          <p className={provider.foot}>{TEXT.noShared}</p>
        ) : (
          <div className={attendee.interests}>
            {shared.map((i) => (
              <span key={i} className={hiring.whiteChip}>
                {i}
              </span>
            ))}
          </div>
        )}
      </Panel>
      <Panel title={TEXT.problem}>
        <div className={attendee.rowActions}>
          <Link href={withDialog("block")} scroll={false} className={`${ui.rowButton} ${ui.rowButtonWhite}`}>
            {TEXT.block}
          </Link>
          <Link href={withDialog("report")} scroll={false} className={`${ui.rowButton} ${ui.rowButtonWhite}`}>
            {TEXT.report}
          </Link>
        </div>
      </Panel>
    </>
  );

  return (
    <Columns aside={aside}>
      <Link href={r.friends} className={`${ui.rowButton} ${attendee.backButton}`}>
        {TEXT.back}
      </Link>
      <section className={hiring.profileCard} aria-labelledby="person-name">
        <div className={`${hiring.profileTop} ${attendee.profileTop}`}>
          <Thumb size={88} shape="round" />
          <div className={hiring.providerText}>
            <h1 id="person-name" className={hiring.profileName}>
              {p.name}
            </h1>
            <span className={hiring.meta}>{TEXT.meta(p)}</span>
          </div>
          <div className={`${attendee.editButton} ${attendee.stackButtons}`}>
            <RelationButtons person={p} from={here} />
          </div>
        </div>
        {p.bio && <p className={hiring.bio}>{p.bio}</p>}
        <dl className={`${hiring.profileTiles} ${attendee.threeTiles}`}>
          {(
            [
              [p.counts.attended, TEXT.eventsAttended],
              [p.counts.friends, TEXT.friendsCount],
              [p.counts.following, TEXT.following],
            ] as const
          ).map(([value, label]) => (
            <div key={label} className={events.tile}>
              <dt className={`${ui.muted} ${events.tileLabel}`}>{label}</dt>
              <dd className={events.tileValue}>{formatCount(value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Tabs
        label={TEXT.tabsLabel}
        current={tab}
        tabs={[
          { key: "going", label: TEXT.tabs.going, href: base },
          { key: "past", label: TEXT.tabs.past, href: `${base}?tab=past` },
          // their friends list depends on their privacy settings and the backend (EN-03)
          { key: "friends", label: TEXT.tabs.friends },
        ]}
      />
      {list.length === 0 ? (
        <p className={ui.muted}>{tab === "past" ? TEXT.noPast : TEXT.noGoing}</p>
      ) : (
        <ul className={ui.rows}>
          {list.map((e) => (
            <li key={e.eventId}>
              <EventRow event={e} past={tab === "past"} youToo={tab === "going" && myGoing.has(e.eventId)} />
            </li>
          ))}
        </ul>
      )}
      <p className={provider.foot}>{p.relation === "friend" ? TEXT.seenAsFriend(first) : TEXT.seenAsOther(first)}</p>

      {query.dialog === "block" && (
        <Dialog title={TEXT.blockTitle(p.name)} closeHref={here} closeLabel={TEXT.close} narrow>
          <p className={tables.panelText}>{TEXT.blockText}</p>
          {p.relation === "friend" && <p className={tables.panelText}>{TEXT.blockFriend}</p>}
          <form action={blockFriend.bind(null, p.id)} className={tables.dialogActions}>
            <Link href={here} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
              {TEXT.cancel}
            </Link>
            <button type="submit" className={`${forms.bigButton} ${forms.bigButtonDanger}`}>
              {TEXT.block}
            </button>
          </form>
        </Dialog>
      )}
      {query.dialog === "report" && (
        <ReportDialog
          subject={{ what: `${p.name} (@${p.handle})`, personId: p.id }}
          here={withDialog("report")}
          closeHref={here}
          kind="user"
          canBlock
          error={query.error}
        />
      )}
    </Columns>
  );
}

// "Friends ✓" and "Message" for a friend (C56); otherwise what fits how they stand with you.
function RelationButtons({ person: p, from }: { person: Person; from: string }) {
  if (p.relation === "friend") {
    return (
      <>
        <span className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>{TEXT.friends}</span>
        <Link href={`${routes.attendeeArea.messages}?to=${encodeURIComponent(p.id)}`} className={`${ui.rowButton} ${ui.rowButtonWhite}`}>
          {TEXT.message}
        </Link>
      </>
    );
  }
  if (p.relation === "request") {
    return (
      <>
        <form action={answerRequest.bind(null, p.id, true, from)}>
          <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
            {TEXT.accept}
          </button>
        </form>
        <form action={answerRequest.bind(null, p.id, false, routes.attendeeArea.friends)}>
          <button type="submit" className={`${ui.rowButton} ${ui.rowButtonWhite}`}>
            {TEXT.decline}
          </button>
        </form>
      </>
    );
  }
  if (p.relation === "sent") return <span className={`${ui.rowButton} ${ui.rowButtonWhite}`}>{TEXT.requested}</span>;
  return (
    <form action={addFriend.bind(null, p.id, from)}>
      <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
        {TEXT.add}
      </button>
    </form>
  );
}

// One event on their profile: picture, name, the day, and "You're going too" when you are (C56).
// The name opens the event page (C07).
function EventRow({ event: e, past, youToo }: { event: PersonEvent; past: boolean; youToo: boolean }) {
  return (
    <div className={`${provider.bigRow} ${attendee.eventRow}`}>
      <Thumb size={56} height={40} radius={8} />
      <span className={ui.rowText}>
        <MaybeLink href={routes.attendeeArea.event(e.eventId)} className={`${ui.rowTitle} ${attendee.nameLink}`}>
          {e.title}
        </MaybeLink>
        <span className={hiring.sub}>{past ? TEXT.went(day(e.date)) : TEXT.going(day(e.date))}</span>
      </span>
      {youToo && <Chip tone="good">{TEXT.youToo}</Chip>}
    </div>
  );
}
