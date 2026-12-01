import type { ManagedEvent } from "@/lib/data/portal-types";
import { formatTime } from "@/lib/format";
import { routes } from "@/lib/routes";
import Chip from "../Chip";
import MaybeLink from "../MaybeLink";
import Tabs from "../Tabs";
import Thumb from "../Thumb";
import shell from "../PortalShell.module.css";
import ui from "../ui.module.css";
import BackLink from "./BackLink";
import styles from "./EventPages.module.css";
import { AGE_LABEL, EVENT_STATUS, hasEnded, whenLong } from "./eventText";

export type EventTab = "overview" | "map" | "stalls" | "hiring" | "qa" | "board";

const TEXT = {
  myEvents: "My events",
  viewPage: "View event page",
  edit: "Edit event",
  postponeOrCancel: "Postpone or cancel",
  runningLate: "Running late",
  ended: "Ended",
  changeBanner: "Change banner image",
  tabsLabel: "Event sections",
} as const;

type EventHeaderProps = {
  event: ManagedEvent;
  current: EventTab;
  // the overview's tall 300px banner with the photo on its right half (O09); the other tabs use
  // the 138px one (O13, O15, O16)
  big?: boolean;
};

// The top of every page for one event: Back, the slate banner with the title, when and where,
// status chips and buttons, and the six tabs (Figma O09, O13, O15, O16). A finished event keeps
// the plain header instead (O57). The Map tab belongs to a later slice, so it's drawn but isn't a
// link yet.
export default function EventHeader({ event, current, big = false }: EventHeaderProps) {
  const ended = hasEnded(event);
  const status = EVENT_STATUS[event.status];
  // a cancelled, unpublished or finished event can't be postponed or cancelled again
  const canChange = !ended && (event.status === "published" || event.status === "postponed");
  const isPublic = event.status === "published" || event.status === "postponed" || event.status === "cancelled";
  const when = [whenLong(event), event.address || event.venueName].filter(Boolean).join(" · ");
  // the overview goes back to My events; the other tabs go back to the overview
  const back = current === "overview" ? routes.myEvents : routes.manageEvent(event.id);

  const tabs = (
    <div className={styles.eventTabs}>
      <Tabs
        label={TEXT.tabsLabel}
        current={current}
        tabs={[
          { key: "overview", label: "Overview", href: routes.manageEvent(event.id) },
          // the venue map (O11–O71) is a later slice
          { key: "map", label: "Map" },
          { key: "stalls", label: "Stalls", href: routes.eventStalls(event.id) },
          { key: "hiring", label: "Hiring", href: routes.eventHiring(event.id) },
          { key: "qa", label: "Q&A", href: routes.eventQa(event.id) },
          { key: "board", label: "Board", href: routes.eventBoard(event.id) },
        ]}
      />
    </div>
  );

  // O57: the 110 x 76 photo, the 26px title, the when line, and "Ended" with three 32px white
  // buttons (12px, 10px corners) on the right of the same row
  if (ended) {
    return (
      <>
        <BackLink href={routes.myEvents} />
        <header className={styles.pastHead}>
          <Thumb size={110} height={76} shape="image" />
          <div className={styles.pastHeadText}>
            <h1 className={styles.eventTitle}>{event.title}</h1>
            <p className={styles.eventMeta}>{when}</p>
            <div className={styles.pastHeadRow}>
              <Chip tone="neutral">{TEXT.ended}</Chip>
              <div className={styles.eventActions}>
                <MaybeLink href={isPublic ? routes.event(event.id) : undefined} className={`${ui.rowButton} ${ui.rowButtonWhite} ${styles.btn10}`}>
                  {TEXT.viewPage}
                </MaybeLink>
                <MaybeLink href={routes.editEvent(event.id)} className={`${ui.rowButton} ${ui.rowButtonWhite} ${styles.btn10}`}>
                  {TEXT.edit}
                </MaybeLink>
                <MaybeLink className={`${ui.rowButton} ${ui.rowButtonWhite} ${styles.btn10}`}>{TEXT.postponeOrCancel}</MaybeLink>
              </div>
            </div>
          </div>
        </header>
        {tabs}
      </>
    );
  }

  // Figma's Tag: a 6px dot for the coloured states, plain for the grey ones
  const chips = (
    <div className={styles.bannerChips}>
      <Chip tone={status.tone} dot={status.tone !== "neutral" && status.tone !== "soft"}>
        {status.label}
      </Chip>
      {event.liveStatus?.kind === "late" && (
        <Chip tone="warn" dot>{`${TEXT.runningLate} · ${formatTime(event.liveStatus.newStartAt)}`}</Chip>
      )}
      <Chip tone="neutral">{AGE_LABEL[event.ageRating]}</Chip>
    </div>
  );

  // "View event page" (22% black), "Edit event" (white) and "⋯" for postpone or cancel (O10)
  const actions = (
    <div className={styles.bannerActions}>
      <MaybeLink href={isPublic ? routes.event(event.id) : undefined} className={styles.bannerButton}>
        {TEXT.viewPage}
      </MaybeLink>
      <MaybeLink href={routes.editEvent(event.id)} className={`${styles.bannerButton} ${styles.bannerButtonWhite}`}>
        {TEXT.edit}
      </MaybeLink>
      <MaybeLink href={canChange ? routes.eventDialog(event.id, "postpone") : undefined} className={`${styles.bannerButton} ${styles.bannerMore}`}>
        <span aria-hidden="true">⋯</span>
        <span className={shell.srOnly}>{TEXT.postponeOrCancel}</span>
      </MaybeLink>
    </div>
  );

  const crumb = (
    <MaybeLink href={routes.myEvents} className={styles.crumb}>
      {`${TEXT.myEvents} ›`}
    </MaybeLink>
  );

  return (
    <>
      <BackLink href={back} />
      {big ? (
        // O09: 1112 x 300, 24px corners; the text 32px in, sitting on the bottom of the slate half
        <header className={styles.bigBanner}>
          <div className={styles.bigBannerText}>
            {crumb}
            <h1 className={styles.bigBannerTitle}>{event.title}</h1>
            <p className={styles.bigBannerMeta}>{when}</p>
            {chips}
            {actions}
          </div>
          <div className={styles.bigBannerPhoto}>
            <Thumb size={556} height={300} shape="image" />
            {/* uploading a banner photo arrives with event photos (EN-03 storage) */}
            <MaybeLink className={styles.photoButton}>{TEXT.changeBanner}</MaybeLink>
          </div>
        </header>
      ) : (
        // O13, O15, O16: 1112 x 138, 20px corners, 22px title, 12px when line
        <header className={styles.banner}>
          <div className={styles.bannerText}>
            {crumb}
            <h1 className={styles.bannerTitle}>{event.title}</h1>
            <p className={styles.bannerMeta}>{when}</p>
            {chips}
          </div>
          {actions}
          <div className={styles.bannerPhoto}>
            <Thumb size={150} height={96} shape="image" />
          </div>
        </header>
      )}
      {tabs}
    </>
  );
}

// The layout under the banner: Back, banner and tabs across the page, then a 732px main column
// and a 360px right-hand column, 20px apart (O09, O13, O15, O16). A finished event (O57) keeps
// the usual 744 + 340 columns (Columns.tsx) with its header in the main column.
export function EventLayout({
  header,
  aside,
  asideClassName,
  children,
}: {
  header: React.ReactNode;
  aside: React.ReactNode;
  // O09's white cards sit 20px apart instead of the panels' 16px
  asideClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.eventPage}>
      {header}
      <div className={styles.eventColumns}>
        <div className={shell.column}>{children}</div>
        <div className={`${shell.column} ${shell.aside} ${asideClassName ?? ""}`}>{aside}</div>
      </div>
    </div>
  );
}
