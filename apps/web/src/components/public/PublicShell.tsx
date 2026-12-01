import Link from "next/link";
import palette from "@/components/Palette.module.css";
import { BellIcon, MessageIcon, SearchIcon } from "@/components/portal/icons";
import { NAV_TEXT, TOP_BAR_TEXT, type NavGroup } from "@/components/portal/nav";
import shell from "@/components/portal/PortalShell.module.css";
import { routes } from "@/lib/routes";
import PublicNav from "./PublicNav";
import styles from "./PublicShell.module.css";

const TEXT = {
  search: "Search",
  searchHint: "Search events, organisers…",
  messages: "Messages",
  notifications: "Notifications",
  role: "Attendee",
} as const;

// The attendee sidebar, in Figma's order (C06). Pages that exist are links: Home and Notifications
// are the signed-in pages every role shares (a visitor who isn't signed in is sent to log in), and
// Explore events is the public list. The rest are pills without links until their pages are built.
const GROUPS: NavGroup[] = [
  {
    title: "General",
    items: [
      { label: "Home", href: routes.dashboard },
      { label: "Explore events", href: routes.events },
      { label: "Messages" },
      { label: "Forums" },
      { label: "Notifications", href: routes.notifications },
      { label: "Leaderboards" },
      { label: "Reviews" },
      { label: "Profile" },
      { label: "Settings" },
    ],
  },
  {
    title: "Attendee tools",
    items: [{ label: "My events" }, { label: "Friends" }, { label: "Interests" }],
  },
];

// "Explore events" is the current page on Explore, on an event (C75) and on a profile (C22)
const SECTIONS: Record<string, string[]> = {
  [routes.events]: [routes.events, "/organisers", "/vendors"],
};

// The frame around the public pages, drawn as the attendee high-fid draws them (C06, C75, C22): the
// top bar, the coral sidebar card and the page. It uses the portal shell's layout classes
// (PortalShell.module.css) with the attendee's Figma colours (PublicShell.module.css).
// These pages are cached as one copy for every visitor (Decision 4b), so the shell can't depend on
// who is looking: it shows the attendee's shell to everyone, signed in or not. The search box, the
// round buttons and the avatar do nothing yet: the search box waits for the search story (Figma
// links it to C06 with a query), Messages for EP-09, the avatar's menu (C70) for the attendee
// profile slice. The bell links to the shared notifications page.
export default function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${palette.root} ${styles.root}`} data-palette="att">
      <div className={`${shell.shell} ${styles.attendee}`} data-palette="att">
        <a href="#public-main" className={shell.skip}>
          {NAV_TEXT.skip}
        </a>
        <header className={shell.topBar}>
          <Link href={routes.home} className={shell.logo} aria-label={TOP_BAR_TEXT.home}>
            <span className={shell.logoMark} aria-hidden="true" />
            tezera
          </Link>

          {/* disabled until search exists; the portal's box submits to /search, which needs a session */}
          <div role="search" className={shell.search}>
            <SearchIcon className={shell.searchIcon} />
            <input
              type="search"
              className={shell.searchInput}
              placeholder={TEXT.searchHint}
              aria-label={TEXT.search}
              disabled
            />
          </div>

          <div className={shell.topActions}>
            <span className={`${shell.iconButton} ${shell.iconSoon}`} title={`${TEXT.messages}: ${NAV_TEXT.soon}`}>
              <MessageIcon />
              <span className={shell.srOnly}>{`${TEXT.messages}, ${NAV_TEXT.soon}`}</span>
            </span>
            <Link href={routes.notifications} className={`${shell.iconButton} ${styles.bell}`}>
              <BellIcon />
              {/* Figma's unread dot; sample until the bell can load a signed-in user's count here */}
              <span className={styles.badge} aria-hidden="true" />
              <span className={shell.srOnly}>{TEXT.notifications}</span>
            </Link>
            <span className={styles.roleChip}>{TEXT.role}</span>
            <span className={`${shell.iconButton} ${shell.avatar} ${shell.iconSoon}`} title={`${TOP_BAR_TEXT.profile}: ${NAV_TEXT.soon}`}>
              <span className={shell.srOnly}>{`${TOP_BAR_TEXT.profile}, ${NAV_TEXT.soon}`}</span>
            </span>
          </div>
        </header>

        <div className={shell.body}>
          <aside className={shell.sidebar}>
            <PublicNav groups={GROUPS} sections={SECTIONS} />
          </aside>
          <main id="public-main" className={shell.main} tabIndex={-1}>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
