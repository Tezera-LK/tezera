import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import ReportDialog from "@/components/portal/attendee/ReportDialog";
import events from "@/components/portal/events/EventPages.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import { formatCount } from "@/lib/format";
import { lkr } from "@/lib/provider";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Stall" };

const TEXT = {
  verified: "Verified",
  where: (n: string, zone: string, event: string) => `Stall ${n} · ${zone} · ${event}`,
  showOnMap: "Show on map",
  ratingsCount: (n: number) => `${formatCount(n)} ratings`,
  from: (n: number) => `${lkr(n)}+`,
  stallPrices: "stall prices",
  menu: "Menu and prices",
  item: "Item",
  price: "Price",
  noMenu: "This stall hasn’t posted its menu yet.",
  ratings: "Ratings from attendees",
  scores: { quality: "Quality", value: "Value", service: "Service" },
  rateNote: "You can rate this stall after the event if you marked Going.",
  wrong: "Something wrong?",
  report: "Report this stall",
  back: "Back to the event",
} as const;

type Props = { params: Promise<{ eventId: string; stallId: string }>; searchParams: Promise<{ dialog?: string; error?: string }> };

// One stall at an event (Figma C35): who runs it, its ratings, and its menu. Report (C58) opens
// with ?dialog=report.
export default async function StallPage({ params, searchParams }: Props) {
  const session = await requireRole("attendee");
  const { eventId, stallId } = await params;
  const state = await getAttendeeState(session);
  const e = state?.catalogue.find((x) => x.id === eventId);
  const s = e?.stalls.find((x) => x.id === stallId);
  if (!state || !e || !s) notFound();
  const q = await searchParams;
  const here = routes.attendeeArea.stall(e.id, s.id);
  const scores = Object.keys(TEXT.scores) as (keyof typeof TEXT.scores)[];

  const aside = (
    <>
      <Panel title={TEXT.ratings}>
        <dl className={`${events.tiles} ${events.tiles3}`}>
          {scores.map((k) => (
            <div key={k} className={events.tile}>
              <dt className={`${ui.muted} ${events.tileLabel}`}>{TEXT.scores[k]}</dt>
              <dd className={events.tileValue}>{s.scores[k].toFixed(1)}</dd>
            </div>
          ))}
        </dl>
        <p className={styles.foot}>{TEXT.rateNote}</p>
      </Panel>
      <Panel title={TEXT.wrong}>
        <Link href={`${here}?dialog=report`} scroll={false} className={ui.wideButton}>
          {TEXT.report}
        </Link>
      </Panel>
    </>
  );

  return (
    <>
      <Columns aside={aside}>
        <div className={hiring.pageHead}>
          <div className={styles.inline}>
            <Thumb size={72} radius={16} />
            <div className={hiring.pageHeadText}>
              <span className={styles.inline}>
                <h1 className={hiring.pageTitle}>{s.name}</h1>
                {s.verified && <Chip tone="good">{TEXT.verified}</Chip>}
              </span>
              <p className={hiring.lede}>{TEXT.where(s.number, s.zone, e.title)}</p>
            </div>
          </div>
          {e.zones.some((z) => z.stalls.includes(s.number)) && (
            <Link href={`${routes.attendeeArea.venueMap(e.id)}?pin=${encodeURIComponent(s.number)}`} className={ui.wideButton}>
              {TEXT.showOnMap}
            </Link>
          )}
        </div>
        <dl className={`${events.tiles} ${events.tiles2}`}>
          <div className={events.tile}>
            <dt className={`${ui.muted} ${events.tileLabel}`}>{TEXT.ratingsCount(s.ratings)}</dt>
            <dd className={events.tileValue}>{`★ ${s.rating}`}</dd>
          </div>
          <div className={events.tile}>
            <dt className={`${ui.muted} ${events.tileLabel}`}>{TEXT.stallPrices}</dt>
            <dd className={events.tileValue}>{TEXT.from(s.minLkr)}</dd>
          </div>
        </dl>
        <section className={tables.section} aria-labelledby="menu-title">
          <h2 id="menu-title" className={hiring.cardTitle}>
            {TEXT.menu}
          </h2>
          {s.menu.length === 0 ? (
            <p className={ui.muted}>{TEXT.noMenu}</p>
          ) : (
            <div className={tables.tableCard}>
              <table className={tables.table}>
                <thead>
                  <tr>
                    <th scope="col">{TEXT.item}</th>
                    <th scope="col">{TEXT.price}</th>
                  </tr>
                </thead>
                <tbody>
                  {s.menu.map((m) => (
                    <tr key={m.item}>
                      <td className={tables.strong}>{m.item}</td>
                      <td>{lkr(m.priceLkr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <Link href={`${routes.attendeeArea.event(e.id)}?tab=stalls`} className={ui.textLink}>
          {`‹ ${TEXT.back}`}
        </Link>
      </Columns>

      {q.dialog === "report" && (
        <ReportDialog subject={{ what: `Stall ${s.number} · ${s.name} at ${e.title}` }} here={`${here}?dialog=report`} closeHref={here} kind="user" canBlock={false} error={q.error} />
      )}
    </>
  );
}
