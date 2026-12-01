import Link from "next/link";
import { saveWhoCanSee } from "@/app/(portal)/attendee/profile/actions";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import { AutoSaveForm } from "@/components/portal/settings/SettingsBits";
import ui from "@/components/portal/ui.module.css";
import { PRIVACY_KEYS } from "@/lib/attendee";
import type { AttendeeState, Privacy } from "@/lib/data/attendee-types";
import { routes } from "@/lib/routes";
import AudienceSelect from "./AudienceSelect";
import styles from "./Attendee.module.css";

const TEXT = {
  whoCanSee: "Who can see what",
  settings: "Settings",
  save: "Save who can see what",
  rows: {
    profile: "Profile",
    going: "Going and Interested",
    friendsList: "Friends list",
    eventsAttended: "Events attended",
    messages: "Who can message me",
  } satisfies Record<keyof Privacy, string>,
  following: "Following",
  all: "All",
  organiser: "Organiser",
  verified: "verified",
  none: "You don't follow any organisers yet.",
} as const;

// The right-hand column of the attendee's profile pages (Figma C10, C73, C74, C63): who can see
// what, saved as each dropdown changes, and the first organisers they follow.
export default function ProfileAside({ state, from }: { state: AttendeeState; from: string }) {
  const organisers = state.following.filter((f) => f.kind === "organiser").slice(0, 2);
  return (
    <>
      <Panel title={TEXT.whoCanSee} link={{ label: TEXT.settings, href: routes.attendeeArea.settings }}>
        <AutoSaveForm action={saveWhoCanSee.bind(null, from)} saveLabel={TEXT.save}>
          <div className={provider.stack}>
            {PRIVACY_KEYS.map((key) => (
              <label key={key} className={styles.choiceRow}>
                <span className={ui.rowTitle}>{TEXT.rows[key]}</span>
                <AudienceSelect name={key} value={state.privacy[key]} />
              </label>
            ))}
          </div>
        </AutoSaveForm>
      </Panel>
      <Panel title={TEXT.following} link={{ label: TEXT.all, href: routes.attendeeArea.following }}>
        <ul className={ui.rows}>
          {organisers.map((o) => (
            <li key={o.id} className={provider.greyRow}>
              <Thumb size={36} shape="round" />
              <span className={ui.rowText}>
                <Link href={routes.attendeeArea.organiser(o.id)} className={`${ui.rowTitle} ${styles.nameLink}`}>
                  {o.name}
                  {o.verified && <span aria-label={TEXT.verified}> ✓</span>}
                </Link>
                <span className={hiring.sub}>{[TEXT.organiser, o.rating ? `★ ${o.rating}` : null].filter(Boolean).join(" · ")}</span>
              </span>
            </li>
          ))}
        </ul>
        {organisers.length === 0 && <p className={provider.foot}>{TEXT.none}</p>}
      </Panel>
    </>
  );
}
