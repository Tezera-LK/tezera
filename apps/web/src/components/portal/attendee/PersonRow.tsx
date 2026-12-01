import Link from "next/link";
import Thumb from "@/components/portal/Thumb";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import type { Person } from "@/lib/data/attendee-types";
import { routes } from "@/lib/routes";
import styles from "./Attendee.module.css";

// "3 mutual friends", "1 mutual friend"
export const mutual = (n: number) => `${n} mutual ${n === 1 ? "friend" : "friends"}`;

// One person on Friends (Figma C13): photo, name (opens their profile, C56), a grey line and the
// buttons on the right. `white` draws the smaller row used inside a side panel.
export default function PersonRow({ person, detail, white, children }: { person: Person; detail: string; white?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`${white ? hiring.whiteRow : provider.bigRow} ${styles.eventRow}`}>
      <Thumb size={white ? 32 : 40} shape="round" />
      <span className={ui.rowText}>
        <Link href={routes.attendeeArea.friend(person.id)} className={`${ui.rowTitle} ${styles.nameLink}`}>
          {person.name}
        </Link>
        <span className={hiring.sub}>{detail}</span>
      </span>
      {children && <span className={styles.rowActions}>{children}</span>}
    </div>
  );
}
