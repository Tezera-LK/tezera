import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import VenueMap from "@/components/portal/attendee/VenueMap";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { EventStall, MapPinKind } from "@/lib/data/attendee-types";
import { formatCount } from "@/lib/format";
import { lkr } from "@/lib/provider";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Venue map" };

const TEXT = {
  title: "Venue map",
  updated: (title: string, ago: string) => `${title} · updated ${ago}`,
  ago: (hours: number) => (hours < 1 ? "just now" : hours === 1 ? "an hour ago" : hours < 24 ? `${hours} hours ago` : `${Math.round(hours / 24)} days ago`),
  back: "Back to event",
  kindsLabel: "Show on the map",
  kinds: { all: "All", stage: "Stages", stalls: "Stalls", toilets: "Toilets", entrance: "Entrances", parking: "Parking", firstAid: "First aid", registration: "Registration", water: "Water" },
  find: "Find an item or stall, like “kottu”",
  search: "Find",
  matches: (n: number) => `${n} stall${n === 1 ? "" : "s"} match`,
  noMatch: "No stall sells that. Try another word.",
  // Figma also says "Pinch or scroll to zoom, drag to pan"; this drawn map has no zoom yet
  note: "Tap a pin or stall for details.",
  noMap: "The organiser hasn’t published a map yet.",
  selected: "Selected pin",
  pickOne: "Tap a pin or stall for details.",
  stall: (n: string) => `Stall ${n}`,
  stallType: { Food: "Food and drink", Drinks: "Drinks", Merch: "Merchandise" } as Record<EventStall["type"], string>,
  range: (a: number, b: number) => `${lkr(a)} – ${formatCount(b)}`,
  viewStall: "View stall vendor",
  allPins: "All pins",
} as const;

type Kind = keyof typeof TEXT.kinds;

type Props = { params: Promise<{ eventId: string }>; searchParams: Promise<{ kind?: string; q?: string; pin?: string }> };

// The venue map (Figma C08): filter by kind, find an item, and tap a pin or stall for its details.
// ?pin= holds a pin's id or a stall's number.
export default async function VenueMapPage({ params, searchParams }: Props) {
  const session = await requireRole("attendee");
  const { eventId } = await params;
  const state = await getAttendeeState(session);
  const e = state?.catalogue.find((x) => x.id === eventId);
  if (!state || !e) notFound();
  const q = await searchParams;
  const kinds = Object.keys(TEXT.kinds) as Kind[];
  const kind: Kind = kinds.find((k) => k === q.kind) ?? "all";
  const words = (q.q ?? "").trim().toLowerCase();
  const here = routes.attendeeArea.venueMap(e.id);
  const withParams = (more: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ kind: kind === "all" ? undefined : kind, q: q.q || undefined, ...more })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `${here}?${s}` : here;
  };

  const pins = e.pins.filter((p) => kind === "all" || p.kind === (kind as MapPinKind));
  const zones = kind === "all" || kind === "stalls" ? e.zones : e.zones.filter((z) => z.stalls.length === 0 && kind === "stage");
  const matches = words ? e.stalls.filter((s) => [s.name, s.detail, s.number, ...s.menu.map((m) => m.item)].some((x) => x.toLowerCase().includes(words))) : [];
  const pickedStall = e.stalls.find((s) => s.number === q.pin) ?? (matches.length === 1 ? matches[0] : undefined);
  const pickedPin = e.pins.find((p) => p.id === q.pin);
  const now = new Date();
  const hours = e.mapUpdatedAt ? Math.floor((now.getTime() - Date.parse(e.mapUpdatedAt)) / 3_600_000) : null;

  const aside = (
    <>
      <Panel title={TEXT.selected}>
        {pickedStall ? (
          <>
            <span className={ui.rowTitle}>{TEXT.stall(pickedStall.number)}</span>
            <p className={styles.foot}>{`${pickedStall.name} · ${TEXT.stallType[pickedStall.type]}`}</p>
            <p className={styles.foot}>{`${pickedStall.detail} · ${TEXT.range(pickedStall.minLkr, pickedStall.maxLkr)}`}</p>
            <Link href={routes.attendeeArea.stall(e.id, pickedStall.id)} className={`${ui.wideButton} ${styles.primaryWide}`}>
              {TEXT.viewStall}
            </Link>
          </>
        ) : pickedPin ? (
          <>
            <span className={ui.rowTitle}>{pickedPin.label}</span>
            <p className={styles.foot}>{pickedPin.detail}</p>
          </>
        ) : (
          <p className={styles.foot}>{TEXT.pickOne}</p>
        )}
      </Panel>
      {pins.length > 0 && (
        <Panel title={TEXT.allPins}>
          {pins.map((p) => (
            <Link key={p.id} href={withParams({ pin: p.id })} scroll={false} className={hiring.whiteRow} aria-current={p.id === q.pin ? "true" : undefined}>
              <Thumb size={28} radius={6} />
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{p.label}</span>
                <span className={hiring.sub}>{p.detail}</span>
              </span>
            </Link>
          ))}
        </Panel>
      )}
    </>
  );

  return (
    <Columns aside={aside}>
      <header className={hiring.pageHead}>
        <div className={hiring.pageHeadText}>
          <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
          <p className={hiring.lede}>{hours === null ? e.title : TEXT.updated(e.title, TEXT.ago(hours))}</p>
        </div>
        <Link href={routes.attendeeArea.event(e.id)} className={ui.wideButton}>
          {TEXT.back}
        </Link>
      </header>
      {e.zones.length + e.pins.length === 0 ? (
        <p className={ui.muted}>{TEXT.noMap}</p>
      ) : (
        <>
          <nav className={styles.pills} aria-label={TEXT.kindsLabel}>
            {kinds.map((k) => (
              <Link key={k} href={withParams({ kind: k === "all" ? undefined : k, pin: undefined })} scroll={false} className={`${styles.pill} ${k === kind ? styles.pillOn : ""}`} aria-current={k === kind ? "page" : undefined}>
                {TEXT.kinds[k]}
              </Link>
            ))}
          </nav>
          <form className={styles.searchRow} role="search">
            {kind !== "all" && <input type="hidden" name="kind" value={kind} />}
            <input name="q" defaultValue={q.q ?? ""} placeholder={TEXT.find} aria-label={TEXT.find} className={`${forms.input} ${styles.whiteField}`} />
            <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
              {TEXT.search}
            </button>
          </form>
          {words && <p className={ui.muted}>{matches.length ? TEXT.matches(matches.length) : TEXT.noMatch}</p>}
          <VenueMap
            zones={zones}
            pins={pins}
            pinHref={(id) => withParams({ pin: id })}
            stallHref={(n) => withParams({ pin: n })}
            selected={pickedStall?.number ?? pickedPin?.id ?? null}
            matches={matches.map((s) => s.number)}
          />
          <p className={ui.muted}>{TEXT.note}</p>
        </>
      )}
    </Columns>
  );
}
