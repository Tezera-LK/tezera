import Link from "next/link";
import type { EventOrganiser } from "@/lib/data/portal-types";
import { routes } from "@/lib/routes";
import BackLink from "../events/BackLink";
import Panel from "../Panel";
import Thumb from "../Thumb";
import shell from "../PortalShell.module.css";
import ui from "../ui.module.css";
import vendor from "./Vendor.module.css";
import styles from "./Work.module.css";

// Pieces the vendor's and freelancer's work pages share (Figma F47–F73, V08–V17).

export type TagTone = "blue" | "good" | "warn" | "danger" | "plain";

const TAG: Record<TagTone, string> = {
  blue: styles.tagBlue,
  good: styles.tagGood,
  warn: styles.tagWarn,
  danger: styles.tagDanger,
  plain: styles.tagPlain,
};

// Figma's 22px Tag in the vendor file's colours: "● New" (#d3dce4), "● Booked" (#d4e9da),
// "● Due" (#f1e2b9), "● Declined" (#f3d6d2), and the plain "Waiting" with no dot.
export function Tag({ tone, dot = tone !== "plain", children }: { tone: TagTone; dot?: boolean; children: React.ReactNode }) {
  return <span className={`${ui.chip} ${dot ? ui.chipDot : ""} ${TAG[tone]}`}>{children}</span>;
}

// Back, the 26px title with its tag on the right, and the 14px line under it (F08, F13, F51…).
export function WorkHead({ back, title, lede, tag }: { back: string; title: string; lede?: string; tag?: React.ReactNode }) {
  return (
    <>
      <BackLink href={back} className={vendor.back} />
      <header className={styles.head}>
        <div className={styles.headText}>
          <h1 className={shell.pageTitle}>{title}</h1>
          {lede && <p className={`${shell.lede} ${styles.ledeWide}`}>{lede}</p>}
        </div>
        {tag && <span className={styles.headTag}>{tag}</span>}
      </header>
    </>
  );
}

// A list page's title and grey line (F47, F10, F12, F17), the line as wide as the column, with
// buttons or a tag on the right.
export function PageTitle({ title, lede, end }: { title: string; lede: string; end?: React.ReactNode }) {
  return (
    <header className={styles.head}>
      <div className={styles.headText}>
        <h1 className={shell.pageTitle}>{title}</h1>
        <p className={`${shell.lede} ${styles.ledeWide}`}>{lede}</p>
      </div>
      {end}
    </header>
  );
}

const BANNER = { warn: styles.bannerWarn, info: styles.bannerInfo, good: styles.bannerGood };

// A 66px band with a dot, a bold line, a grey line and an optional link on the right (F46, F51…).
export function Banner({
  tone,
  title,
  detail,
  action,
}: {
  tone: keyof typeof BANNER;
  title: string;
  detail?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className={`${styles.banner} ${BANNER[tone]}`} role="status">
      <span className={styles.bannerDot} aria-hidden="true" />
      <span className={styles.bannerText}>
        <span className={styles.bannerTitle}>{title}</span>
        {detail && <span className={styles.bannerDetail}>{detail}</span>}
      </span>
      {action}
    </div>
  );
}

// Label and value rows, 162px labels (F08, F13, F51, F57). Rows with no value are left out, as
// the brief says ("Only the fields the organiser filled are shown").
export function Facts({ rows, className = "" }: { rows: [string, React.ReactNode][]; className?: string }) {
  const shown = rows.filter(([, value]) => value);
  return (
    <dl className={`${styles.facts} ${className}`}>
      {shown.map(([label, value]) => (
        <div key={label} style={{ display: "contents" }}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// A white card with a 16px title, an optional tag on its right, then its content.
export function Card({
  title,
  tag,
  note,
  tint = false,
  children,
  id,
}: {
  title: string;
  tag?: React.ReactNode;
  note?: string;
  tint?: boolean;
  children?: React.ReactNode;
  id?: string;
}) {
  const headId = id ?? `card-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section className={`${styles.card} ${tint ? styles.cardTint : ""}`} aria-labelledby={headId}>
      <div className={styles.cardHead}>
        <h2 id={headId} className={styles.cardTitle}>
          {title}
        </h2>
        {tag}
        {note && <p className={styles.cardNote}>{note}</p>}
      </div>
      {children}
    </section>
  );
}

// A 58px row: the title, a grey line and whatever goes on its right. `white` on a pale panel.
export function Row({
  title,
  sub,
  end,
  white = false,
  href,
  thumb = false,
}: {
  title: React.ReactNode;
  sub?: React.ReactNode;
  end?: React.ReactNode;
  white?: boolean;
  href?: string;
  thumb?: boolean;
}) {
  const body = (
    <>
      {thumb && <span className={styles.rowThumb} aria-hidden="true" />}
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>{title}</span>
        {sub && <span className={styles.rowSub}>{sub}</span>}
      </span>
      {end && <span className={styles.rowEnd}>{end}</span>}
    </>
  );
  const className = `${styles.payRow} ${white ? styles.payRowWhite : ""}`;
  return href ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

// A white row in a right-hand panel: title, grey line, and a tag, tick or button (F49, F51, F13).
export function PanelRow({ title, sub, end, href }: { title: string; sub?: string; end?: React.ReactNode; href?: string }) {
  const body = (
    <>
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>{title}</span>
        {sub && <span className={styles.rowSub}>{sub}</span>}
      </span>
      {end}
    </>
  );
  return href ? (
    <Link href={href} className={styles.panelRow}>
      {body}
    </Link>
  ) : (
    <div className={styles.panelRow}>{body}</div>
  );
}

// "✓" on a finished timeline step.
export const Tick = ({ label }: { label: string }) => (
  <span className={styles.tick} role="img" aria-label={label}>
    ✓
  </span>
);

// A pale blue-grey panel with a 14px title and a line (F09 "What happens next", F53, F61).
export function NotePanel({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <section className={`${shell.panel} ${styles.panelBlue}`}>
      <h2 className={styles.panelSmallTitle}>{title}</h2>
      {text && <p className={styles.panelText}>{text}</p>}
      {children}
    </section>
  );
}

// "Check the organiser first" (F08, F57, F11): their circle and name, then past events, rating and
// what's left. Figma's "92% paid on time" row has no records behind it yet, so it isn't shown.
export function OrganiserCheck({ organiser, title = "Check the organiser first", short = false }: { organiser: EventOrganiser; title?: string; short?: boolean }) {
  const line = organiser.verified ? "Verified organiser" : "Not verified yet";
  return (
    <Panel title={title}>
      <Link href={routes.organiser(organiser.id)} className={short ? styles.panelRow : styles.panelWho}>
        <Thumb size={short ? 40 : 52} shape="round" />
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>{`${organiser.name}${organiser.verified ? " ✓" : ""}`}</span>
          <span className={styles.rowSub}>
            {short
              ? [organiser.verified ? "Verified" : "Not verified", `${organiser.pastEvents} past events`, organiser.rating !== null && `★ ${organiser.rating} from providers`]
                  .filter(Boolean)
                  .join(" · ")
              : line}
          </span>
        </span>
      </Link>
      {!short && (
        <>
          <PanelRow title={`${organiser.pastEvents} past ${organiser.pastEvents === 1 ? "event" : "events"}`} sub={organiser.since ? `On Tezera since ${organiser.since}` : "Their first event on Tezera"} />
          {organiser.rating !== null && (
            <PanelRow title={`★ ${organiser.rating} from providers`} sub={organiser.reviews !== null ? `${organiser.reviews} reviews` : undefined} />
          )}
        </>
      )}
    </Panel>
  );
}
