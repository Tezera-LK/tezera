import type { Metadata } from "next";
import Link from "next/link";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import reviews from "@/components/portal/reviews/Reviews.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { BoardRow } from "@/lib/data/attendee-types";
import { formatCount } from "@/lib/format";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Leaderboards" };

const TEXT = {
  title: "Leaderboards",
  lede: "Top organisers, ranked by reviews from people who went. Tiers: New, Rising and Top Rated.",
  tabsLabel: "Which leaderboard",
  boards: { organisers: "Organisers", vendors: "Stall vendors" },
  allDistricts: "All districts",
  allCategories: "All categories",
  filter: "Show",
  filtersLabel: "Filter the leaderboard",
  head: { rank: "#", name: { organisers: "Organiser", vendors: "Stall vendor" }, rating: "Rating", tier: "Tier" },
  rating: (r: number, n: number) => `★ ${r} · ${formatCount(n)} reviews`,
  view: "View ›",
  following: "Following",
  none: "Nobody ranks here yet.",
  how: "How rank works",
  howText:
    "Rating, number of reviews and events that went ahead as planned. Only people who marked Going can review, so the board reflects real visits.",
  youFollow: "You follow",
  rankLine: (rank: number, tier: string) => `#${rank} · ${tier}`,
  followNone: "Organisers you follow show up here with their rank.",
  emptyTitle: "No leaderboards yet",
  emptyText: "Ranks show up once events have reviews.",
} as const;

type Board = keyof typeof TEXT.boards;

type Props = { searchParams: Promise<{ board?: string; district?: string; category?: string }> };

// Leaderboards for attendees (Figma C27): organisers or stall vendors by their reviews, with
// district and category filters, how rank works, and where the organisers they follow rank.
export default async function AttendeeLeaderboardsPage({ searchParams }: Props) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const q = await searchParams;
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const r = routes.attendeeArea;
  const board: Board = q.board === "vendors" ? "vendors" : "organisers";
  const all = state.leaderboards[board];
  const districts = [...new Set(all.map((x) => x.district))].sort();
  const categories = [...new Set(all.map((x) => x.category))].sort();
  const district = districts.find((d) => d === q.district) ?? "";
  const category = categories.find((c) => c === q.category) ?? "";
  // ranks are places on the whole board, so a filtered list keeps them
  const ranked = all.map((row, i) => ({ row, rank: i + 1 })).filter(({ row }) => (!district || row.district === district) && (!category || row.category === category));
  const following = new Set(state.following.map((f) => f.id));
  const followedRanks = state.leaderboards.organisers.map((row, i) => ({ row, rank: i + 1 })).filter(({ row }) => following.has(row.id));
  const href = (row: BoardRow) => (board === "organisers" ? r.organiser(row.id) : undefined);

  const aside = (
    <>
      <Panel title={TEXT.how}>
        <p className={styles.foot}>{TEXT.howText}</p>
      </Panel>
      <Panel title={TEXT.youFollow} empty={followedRanks.length === 0 ? TEXT.followNone : undefined}>
        {followedRanks.length > 0 &&
          followedRanks.map(({ row, rank }) => (
            <Link key={row.id} href={r.organiser(row.id)} className={hiring.whiteRow}>
              <Thumb size={32} shape="round" />
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{row.name}</span>
                <span className={hiring.sub}>{TEXT.rankLine(rank, row.tier)}</span>
              </span>
            </Link>
          ))}
      </Panel>
    </>
  );

  return (
    <Columns aside={aside}>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.lede}</p>
      </header>
      <div className={hiring.cardHead}>
        <Tabs
          label={TEXT.tabsLabel}
          current={board}
          tabs={(Object.keys(TEXT.boards) as Board[]).map((b) => ({ key: b, label: TEXT.boards[b], href: b === "organisers" ? r.leaderboards : `${r.leaderboards}?board=${b}` }))}
        />
        <form className={reviews.filterForm} aria-label={TEXT.filtersLabel}>
          {board === "vendors" && <input type="hidden" name="board" value="vendors" />}
          <select name="district" defaultValue={district} className={reviews.pillSelect} aria-label={TEXT.allDistricts}>
            <option value="">{TEXT.allDistricts}</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select name="category" defaultValue={category} className={reviews.pillSelect} aria-label={TEXT.allCategories}>
            <option value="">{TEXT.allCategories}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
            {TEXT.filter}
          </button>
        </form>
      </div>
      {ranked.length === 0 ? (
        <p className={ui.muted}>{TEXT.none}</p>
      ) : (
        <div className={tables.tableCard}>
          <table className={tables.table}>
            <thead>
              <tr>
                <th scope="col">{TEXT.head.rank}</th>
                <th scope="col">{TEXT.head.name[board]}</th>
                <th scope="col">{TEXT.head.rating}</th>
                <th scope="col">{TEXT.head.tier}</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {ranked.map(({ row, rank }) => (
                <tr key={row.id}>
                  <td className={tables.strong}>{rank}</td>
                  <td className={tables.strong}>{row.name}</td>
                  <td>{TEXT.rating(row.rating, row.reviews)}</td>
                  <td>
                    <Chip tone={row.tier === "Top Rated" ? "strong" : "soft"}>{row.tier}</Chip>
                  </td>
                  <td className={tables.end}>
                    {following.has(row.id) ? (
                      <Chip tone="soft">{TEXT.following}</Chip>
                    ) : (
                      href(row) && (
                        <Link href={href(row) ?? ""} className={ui.textLink}>
                          {TEXT.view}
                        </Link>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Columns>
  );
}
