import Link from "next/link";
import feed from "@/components/portal/feed/Feed.module.css";
import { routes } from "@/lib/routes";

// Pieces both views of the attendee's home feed use (AttendeeHome for posts, PromoViewer for promos).

const TEXT = { viewsLabel: "Feed", posts: "Posts", promos: "Promos" } as const;

export type HomeQuery = Record<string, string | string[] | undefined>;

// The address for the feed with some of its settings changed: the view, promo, photo and filters
// carry over; a dialog only when asked for.
export function feedHref(q: HomeQuery, change: Record<string, string | string[] | null>): string {
  const params = new URLSearchParams();
  for (const key of ["view", "p", "photo", "date", "district", "price", "category"]) {
    const value = key in change ? change[key] : q[key];
    for (const v of Array.isArray(value) ? value : value ? [value] : []) params.append(key, v);
  }
  for (const key of ["dialog", "event"]) {
    const value = change[key];
    if (typeof value === "string") params.set(key, value);
  }
  const s = params.toString();
  return s ? `${routes.dashboard}?${s}` : routes.dashboard;
}

// "Posts | Promos" (C05, C26).
export function ViewSwitch({ query, current }: { query: HomeQuery; current: "posts" | "promos" }) {
  return (
    <nav className={feed.segments} aria-label={TEXT.viewsLabel}>
      <Link href={feedHref(query, { view: null, p: null, photo: null })} aria-current={current === "posts" ? "page" : undefined} className={feed.segment}>
        {TEXT.posts}
      </Link>
      <Link href={feedHref(query, { view: "promos" })} aria-current={current === "promos" ? "page" : undefined} className={feed.segment}>
        {TEXT.promos}
      </Link>
    </nav>
  );
}

