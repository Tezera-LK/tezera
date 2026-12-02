import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import Thumb from "@/components/portal/Thumb";
import ProfileAside from "@/components/portal/attendee/ProfileAside";
import ProfileTop from "@/components/portal/attendee/ProfileTop";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { Followed } from "@/lib/data/attendee-types";
import { routes } from "@/lib/routes";
import { stopFollowing } from "../actions";

export const metadata: Metadata = { title: "Following" };

const TEXT = {
  organiser: "Organiser",
  attendee: "Attendee",
  verified: "verified",
  following: "Following",
  unfollow: (name: string) => `Stop following ${name}`,
  none: "You don't follow anyone yet. Follow organisers to see their new events first.",
  emptyTitle: "Your profile isn't available yet",
  emptyText: "It needs the backend (EN-03), which isn't connected yet.",
} as const;

// Who the attendee follows (Figma C74): organisers with what they run and their rating, and people.
// Pressing "Following" stops following them.
export default async function FollowingPage() {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const from = routes.attendeeArea.following;

  return (
    <Columns aside={<ProfileAside state={state} from={from} />}>
      <ProfileTop state={state} now={new Date()} tab="following" from={from} />
      {state.following.length === 0 ? (
        <p className={ui.muted}>{TEXT.none}</p>
      ) : (
        <ul className={ui.rows}>
          {state.following.map((f) => (
            <li key={f.id}>
              <FollowedRow followed={f} />
            </li>
          ))}
        </ul>
      )}
    </Columns>
  );
}

// "Islander Events Lanka ✓ / Organiser · Concerts · Colombo · ★ 4.6" and the Following button (C74).
// The name opens the organiser's page (C22) or the person's profile (C56).
function FollowedRow({ followed: f }: { followed: Followed }) {
  const detail = [f.kind === "organiser" ? TEXT.organiser : TEXT.attendee, f.detail, f.rating ? `★ ${f.rating}` : null].filter(Boolean).join(" · ");
  return (
    <div className={styles.bigRow}>
      <Thumb size={40} shape="round" />
      <span className={ui.rowText}>
        <Link href={f.kind === "organiser" ? routes.attendeeArea.organiser(f.id) : routes.attendeeArea.friend(f.id)} className={`${ui.rowTitle} ${styles.plainLink}`}>
          {f.name}
          {f.verified && <span aria-label={TEXT.verified}> ✓</span>}
        </Link>
        <span className={hiring.sub}>{detail}</span>
      </span>
      <form action={stopFollowing.bind(null, f.id)}>
        <button type="submit" className={ui.rowButton} aria-label={TEXT.unfollow(f.name)}>
          {TEXT.following}
        </button>
      </form>
    </div>
  );
}
