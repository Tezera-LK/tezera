import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import shell from "@/components/portal/PortalShell.module.css";
import Thumb from "@/components/portal/Thumb";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import AudienceSelect from "@/components/portal/attendee/AudienceSelect";
import ProfileAside from "@/components/portal/attendee/ProfileAside";
import ProfileTop from "@/components/portal/attendee/ProfileTop";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import { AutoSaveForm } from "@/components/portal/settings/SettingsBits";
import profileStyles from "@/components/portal/profile/Profile.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { dayWithYear, eventDay, myEventsTab, reviewWindow } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { Audience, MyEvent } from "@/lib/data/attendee-types";
import { formatCount } from "@/lib/format";
import { clock, day } from "@/lib/provider";
import { routes } from "@/lib/routes";
import { saveWhoCanSee } from "./actions";

export const metadata: Metadata = { title: "Profile" };

const TEXT = {
  saved: "Your profile is saved.",
  going: "Going",
  seenBy: { everyone: "everyone", friends: "friends can see", "only-me": "only me" } satisfies Record<Audience, string>,
  noUpcoming: "Nothing coming up. Events you mark Going show here.",
  attended: (n: number, who: string) => `${formatCount(n)} event${n === 1 ? "" : "s"} attended · ${who}`,
  visibleTo: { everyone: "visible to everyone", friends: "visible to friends", "only-me": "only you can see this" } satisfies Record<Audience, string>,
  changeWho: "Change who can see this",
  event: "Event",
  date: "Date",
  yourReview: "Your review",
  writeOne: (days: number) => `Write one · ${days} day${days === 1 ? "" : "s"} left ›`,
  stars: (n: number) => `★ ${n}`,
  starsLabel: (n: number) => `${n} out of 5 stars`,
  none: "—",
  noReview: "No review",
  noPast: "No past events yet.",
  emptyTitle: "Your profile isn't available yet",
  emptyText: "It needs the backend (EN-03), which isn't connected yet.",
} as const;

type Props = { searchParams: Promise<{ tab?: string; saved?: string }> };

// The attendee's own profile (Figma C10 upcoming, C73 past events): who they are, what they're
// going to or went to, and who can see what on the right.
export default async function AttendeeProfilePage({ searchParams }: Props) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const query = await searchParams;
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const now = new Date();
  const past = query.tab === "past";
  const from = past ? routes.attendeeArea.profilePast : routes.attendeeArea.profile;

  return (
    <Columns aside={<ProfileAside state={state} from={from} />}>
      {query.saved && (
        <p className={profileStyles.notice} role="status">
          {TEXT.saved}
        </p>
      )}
      <ProfileTop state={state} now={now} tab={past ? "past" : "upcoming"} from={from} />
      {past ? <PastEvents events={state.events} now={now} who={state.privacy.eventsAttended} /> : <Upcoming events={state.events} now={now} />}
    </Columns>
  );
}

// Going events still to come, with who can see each one (C10).
function Upcoming({ events, now }: { events: MyEvent[]; now: Date }) {
  const list = events
    .filter((e) => myEventsTab(e, now) === "upcoming" && e.change?.kind !== "cancelled")
    .sort((a, b) => eventDay(a).localeCompare(eventDay(b)));
  if (list.length === 0) return <p className={ui.muted}>{TEXT.noUpcoming}</p>;
  return (
    <ul className={ui.rows}>
      {list.map((e) => (
        <li key={e.id} className={styles.bigRow}>
          <Thumb size={80} height={56} shape="image" />
          <span className={ui.rowText}>
            <Link href={routes.attendeeArea.event(e.id)} className={`${ui.rowTitle} ${styles.plainLink}`}>
              {e.title}
            </Link>
            <span className={hiring.sub}>
              {[day(eventDay(e)), e.startTime ? clock(e.startTime) : null, TEXT.going, TEXT.seenBy[e.visibility]].filter(Boolean).join(" · ")}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// Events they went to, newest first, with their review or the chance to write one (C73).
function PastEvents({ events, now, who }: { events: MyEvent[]; now: Date; who: Audience }) {
  const list = events.filter((e) => myEventsTab(e, now) === "past").sort((a, b) => eventDay(b).localeCompare(eventDay(a)));
  const heading = TEXT.attended(list.length, TEXT.visibleTo[who]);
  return (
    <section className={styles.stack} aria-label={heading}>
      <div className={hiring.cardHead}>
        <h2 className={hiring.cardTitle}>{heading}</h2>
        {/* the same setting as "Events attended" in the panel on the right */}
        <AutoSaveForm action={saveWhoCanSee.bind(null, routes.attendeeArea.profilePast)} saveLabel={TEXT.changeWho}>
          <label className={attendee.choiceRow}>
            <span className={shell.srOnly}>{TEXT.changeWho}</span>
            <AudienceSelect name="eventsAttended" value={who} />
          </label>
        </AutoSaveForm>
      </div>
      {list.length === 0 ? (
        <p className={ui.muted}>{TEXT.noPast}</p>
      ) : (
        <div className={tables.tableCard}>
          <table className={`${tables.table} ${profileStyles.pastTable}`}>
            <thead>
              <tr>
                <th scope="col">{TEXT.event}</th>
                <th scope="col">{TEXT.date}</th>
                <th scope="col">{TEXT.yourReview}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((e) => {
                const reviewing = reviewWindow(e, now);
                return (
                  <tr key={e.id}>
                    <th scope="row">
                      <span className={tables.strong}>{e.title}</span>
                      <span className={tables.small}>{e.organiser}</span>
                    </th>
                    <td>{dayWithYear(e.date, now)}</td>
                    <td>
                      {e.review ? (
                        <>
                          <span aria-hidden="true">{TEXT.stars(e.review.stars)}</span>
                          <span className={shell.srOnly}>{TEXT.starsLabel(e.review.stars)}</span>
                        </>
                      ) : reviewing.open ? (
                        <MaybeLink href={routes.attendeeArea.writeReview(e.id)} className={ui.textLink}>
                          {TEXT.writeOne(reviewing.daysLeft)}
                        </MaybeLink>
                      ) : (
                        <>
                          <span aria-hidden="true">{TEXT.none}</span>
                          <span className={shell.srOnly}>{TEXT.noReview}</span>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
