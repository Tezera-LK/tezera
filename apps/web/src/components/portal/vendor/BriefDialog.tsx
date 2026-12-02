import Link from "next/link";
import type { BookingRequest, EventOrganiser, ManagedEvent } from "@/lib/data/portal-types";
import Dialog from "../events/Dialog";
import MaybeLink from "../MaybeLink";
import shell from "../PortalShell.module.css";
import styles from "./Work.module.css";
import { Facts } from "./WorkBits";
import { dateAndTimes } from "./workText";

const TEXT = {
  title: "The brief",
  subtitle: (name: string, event: string) => `Sent by ${name} · ${event}`,
  heading: (service: string, event: string) => `${service || "Brief"} · ${event}`,
  dateTimes: "Date and times",
  venue: "Venue",
  rows: [
    ["service", "Service"],
    ["duration", "Duration"],
    ["audience", "Expected audience"],
    ["deliverables", "Deliverables"],
    ["runOfShow", "Run of show"],
    ["equipment", "Equipment provided"],
  ] as const,
  download: "Download",
  page: "Page 1 of 1",
  close: "Close",
} as const;

// "Open the brief" (Figma F56), from a request (F08) or a booking's event page (F07). Files need
// storage (EN-03), so the brief the organiser filled in is drawn as the page instead of their PDF,
// and "Download" waits for storage too.
export default function BriefDialog({
  request,
  event,
  organiser,
  close,
}: {
  request: BookingRequest;
  event: ManagedEvent;
  organiser: EventOrganiser;
  close: string;
}) {
  return (
    <Dialog title={TEXT.title} subtitle={TEXT.subtitle(organiser.name, event.title)} closeHref={close} closeLabel={TEXT.close} width={640}>
      <div className={styles.preview}>
        <p className={styles.previewTitle}>{TEXT.heading(request.brief.service, event.title)}</p>
        <Facts
          rows={[
            [TEXT.dateTimes, dateAndTimes(request)],
            [TEXT.venue, request.location || event.venueName],
            ...TEXT.rows.map(([key, label]): [string, string] => [label, request.brief[key]]),
          ]}
        />
      </div>
      <div className={styles.previewFoot}>
        <MaybeLink className={`${shell.button} ${styles.greyButton}`}>{TEXT.download}</MaybeLink>
        <p>{TEXT.page}</p>
        <Link href={close} scroll={false} className={`${shell.button} ${shell.buttonPrimary}`}>
          {TEXT.close}
        </Link>
      </div>
    </Dialog>
  );
}
