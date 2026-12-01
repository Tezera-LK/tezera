import Link from "next/link";
import type { MapPin, MapZone } from "@/lib/data/attendee-types";
import styles from "./Attendee.module.css";

type VenueMapProps = {
  zones: MapZone[];
  pins: MapPin[];
  // where a pin or stall goes when it's clicked; leave out for a map that only shows
  pinHref?: (pinId: string) => string;
  stallHref?: (stallNumber: string) => string;
  // the picked pin or stall, outlined or filled
  selected?: string | null;
  // stalls that match an item search, outlined (C08's "Find an item")
  matches?: string[];
  // the small map on the event page's Your night panel (C07)
  small?: boolean;
};

// x, y, w and h as CSS variables, so Attendee.module.css places them; positions come from the
// organiser's map (EN-03), so they can't live in the stylesheet
const place = (v: { x: number; y: number; w?: number; h?: number }) =>
  ({ "--x": `${v.x}%`, "--y": `${v.y}%`, "--w": `${v.w ?? 0}%`, "--h": `${v.h ?? 0}%` }) as React.CSSProperties;

// The venue map (Figma C08, and C07's small version): zones with their stall numbers, and pins
// for the stage, gates, toilets and the rest. Drawn from the organiser's zones and pins.
export default function VenueMap({ zones, pins, pinHref, stallHref, selected = null, matches = [], small }: VenueMapProps) {
  return (
    <div className={`${styles.map} ${small ? styles.mapSmall : ""}`} role={small ? "img" : undefined} aria-label="Venue map">
      {zones.map((z) => (
        <div key={z.name} className={styles.zone} style={place(z)}>
          <span>{z.name}</span>
          {z.stalls.length > 0 && (
            <span className={styles.zoneStalls}>
              {z.stalls.map((n) => {
                const className = `${styles.stallBox} ${n === selected ? styles.stallBoxOn : ""} ${matches.includes(n) ? styles.stallBoxMatch : ""}`;
                return stallHref ? (
                  <Link key={n} href={stallHref(n)} scroll={false} className={className} aria-current={n === selected ? "true" : undefined}>
                    {n}
                  </Link>
                ) : (
                  <span key={n} className={className}>
                    {n}
                  </span>
                );
              })}
            </span>
          )}
        </div>
      ))}
      {pins.map((p) => {
        const className = `${styles.pin} ${styles[`pin_${p.kind}`]} ${p.id === selected ? styles.pinOn : ""}`;
        const inside = (
          <>
            <span className={styles.pinDot} aria-hidden="true" />
            <span>{p.label}</span>
          </>
        );
        return pinHref ? (
          <Link key={p.id} href={pinHref(p.id)} scroll={false} className={className} style={place(p)} aria-current={p.id === selected ? "true" : undefined}>
            {inside}
          </Link>
        ) : (
          <span key={p.id} className={className} style={place(p)}>
            {inside}
          </span>
        );
      })}
    </div>
  );
}
