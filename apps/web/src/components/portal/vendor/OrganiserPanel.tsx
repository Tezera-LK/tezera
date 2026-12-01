import Link from "next/link";
import type { EventOrganiser } from "@/lib/data/portal-types";
import { routes } from "@/lib/routes";
import Chip from "../Chip";
import Panel from "../Panel";
import Thumb from "../Thumb";
import ui from "../ui.module.css";
import styles from "./Vendor.module.css";

const TEXT = {
  title: "Check the organiser",
  verified: "Verified organiser",
  notVerified: "Not verified yet",
  checked: "Checked by Tezera admins",
  notChecked: "Tezera admins haven't checked this organiser",
  pastEvents: (n: number) => `${n} past ${n === 1 ? "event" : "events"}`,
  since: (year: string) => `Since ${year}`,
  noneYet: "Their first event on Tezera",
  rating: (r: number) => `★ ${r} from providers`,
  reviews: (n: number) => `${n} reviews · payment, communication, planning`,
  verifiedShort: "Verified",
} as const;

// "Check the organiser" (V07, F07): verified or not, past events and the providers' rating, as
// 58px white rows 8px apart. `compact` is V76's single row: a 40px circle, the name and one line.
// Figma's fourth row ("92% paid on time") has no records behind it yet, so it isn't shown.
export default function OrganiserPanel({ organiser, compact = false }: { organiser: EventOrganiser; compact?: boolean }) {
  if (compact) {
    const line = [
      organiser.verified && TEXT.verifiedShort,
      TEXT.pastEvents(organiser.pastEvents),
      organiser.rating !== null && `★ ${organiser.rating}`,
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <Panel title={TEXT.title}>
        <Link href={routes.organiser(organiser.id)} className={`${ui.row} ${styles.organiserCard}`}>
          <Thumb size={40} shape="round" />
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{organiser.name}</span>
            <span className={ui.muted}>{line}</span>
          </span>
        </Link>
      </Panel>
    );
  }

  return (
    <Panel title={TEXT.title}>
      <ul className={ui.rows}>
        <li className={`${ui.row} ${styles.row}`}>
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{organiser.verified ? TEXT.verified : TEXT.notVerified}</span>
            <span className={ui.muted}>{organiser.verified ? TEXT.checked : TEXT.notChecked}</span>
          </span>
          {/* Figma's plain tag: 26 x 22, #d4e9da, "✓" */}
          {organiser.verified && <Chip tone="good">✓</Chip>}
        </li>
        <li className={`${ui.row} ${styles.row}`}>
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{TEXT.pastEvents(organiser.pastEvents)}</span>
            <span className={ui.muted}>{organiser.since ? TEXT.since(organiser.since) : TEXT.noneYet}</span>
          </span>
        </li>
        {organiser.rating !== null && (
          <li className={`${ui.row} ${styles.row}`}>
            <span className={ui.rowText}>
              <span className={ui.rowTitle}>{TEXT.rating(organiser.rating)}</span>
              {organiser.reviews !== null && <span className={ui.muted}>{TEXT.reviews(organiser.reviews)}</span>}
            </span>
          </li>
        )}
      </ul>
    </Panel>
  );
}
