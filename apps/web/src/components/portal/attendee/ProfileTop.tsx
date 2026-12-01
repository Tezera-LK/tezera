import Link from "next/link";
import { removeInterest } from "@/app/(portal)/attendee/profile/actions";
import MaybeLink from "@/components/portal/MaybeLink";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import events from "@/components/portal/events/EventPages.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import ui from "@/components/portal/ui.module.css";
import { myEventsTab } from "@/lib/attendee";
import type { AttendeeState } from "@/lib/data/attendee-types";
import { formatCount } from "@/lib/format";
import { routes } from "@/lib/routes";
import styles from "./Attendee.module.css";

const TEXT = {
  edit: "Edit profile",
  handle: (handle: string, district: string) => `@${handle} · ${district}`,
  eventsAttended: "events attended",
  friends: "friends",
  following: "following",
  friendsOnly: " · friends only",
  onlyMe: " · only me",
  yourInterests: "Your interests",
  remove: (tag: string) => `Remove ${tag} from your interests`,
  editInterests: "+ Edit interests",
  tabsLabel: "Your profile",
  tabs: { upcoming: "Upcoming", past: "Past events", reviews: "Reviews", following: "Following", friends: "Friends" },
} as const;

export type ProfileTab = keyof typeof TEXT.tabs;

// The top of the attendee's own profile (Figma C10, C73, C74): photo, name, bio, the three counts,
// their interests and the tabs. `from` is the page it's on, so removing an interest comes back there.
export default function ProfileTop({ state, now, tab, from }: { state: AttendeeState; now: Date; tab: ProfileTab; from: string }) {
  const { profile, privacy } = state;
  const r = routes.attendeeArea;
  const attended = state.events.filter((e) => myEventsTab(e, now) === "past").length;
  // "· friends only" under a count that not everyone can see
  const seenBy = (who: string) => (who === "friends" ? TEXT.friendsOnly : who === "only-me" ? TEXT.onlyMe : "");

  return (
    <>
      <section className={hiring.profileCard} aria-labelledby="profile-name">
        <div className={`${hiring.profileTop} ${styles.profileTop}`}>
          <Thumb size={88} shape="round" />
          <div className={hiring.providerText}>
            <h1 id="profile-name" className={hiring.profileName}>
              {profile.name}
            </h1>
            <span className={hiring.meta}>{TEXT.handle(profile.handle, profile.district)}</span>
          </div>
          <Link href={r.editProfile} className={`${ui.rowButton} ${ui.rowButtonWhite} ${styles.editButton}`}>
            {TEXT.edit}
          </Link>
        </div>
        {profile.bio && <p className={hiring.bio}>{profile.bio}</p>}
        <dl className={`${hiring.profileTiles} ${styles.threeTiles}`}>
          <Tile value={formatCount(attended)} label={`${TEXT.eventsAttended}${seenBy(privacy.eventsAttended)}`} href={r.profilePast} />
          <Tile value={formatCount(profile.friendsCount)} label={`${TEXT.friends}${seenBy(privacy.friendsList)}`} />
          <Tile value={formatCount(state.following.length)} label={TEXT.following} href={r.following} />
        </dl>
        <div className={styles.interests}>
          <span className={ui.rowTitle}>{TEXT.yourInterests}</span>
          {profile.interests.map((tag) => (
            <form key={tag} action={removeInterest.bind(null, tag, from)}>
              <button type="submit" className={`${hiring.whiteChip} ${styles.interest}`} aria-label={TEXT.remove(tag)}>
                {tag}
                <span aria-hidden="true">&nbsp;×</span>
              </button>
            </form>
          ))}
          {/* the Interests page (C29) is a later slice */}
          <MaybeLink className={ui.textLink}>{TEXT.editInterests}</MaybeLink>
        </div>
      </section>
      <Tabs
        label={TEXT.tabsLabel}
        current={tab}
        tabs={[
          { key: "upcoming", label: TEXT.tabs.upcoming, href: r.profile },
          { key: "past", label: TEXT.tabs.past, href: r.profilePast },
          // My reviews (C47) and Friends (C13) are later slices
          { key: "reviews", label: TEXT.tabs.reviews },
          { key: "following", label: TEXT.tabs.following, href: r.following },
          { key: "friends", label: TEXT.tabs.friends },
        ]}
      />
    </>
  );
}

// One count: the number big, what it counts under it; a link when there's a page for it.
function Tile({ value, label, href }: { value: string; label: string; href?: string }) {
  const inside = (
    <>
      <dt className={`${ui.muted} ${events.tileLabel}`}>{label}</dt>
      <dd className={events.tileValue}>{value}</dd>
    </>
  );
  return href ? (
    <Link href={href} className={`${events.tile} ${styles.tileLink}`}>
      {inside}
    </Link>
  ) : (
    <div className={events.tile}>{inside}</div>
  );
}
