import type { PortalRole } from "@/lib/portal-roles";
import { routes } from "@/lib/routes";

// What the portal's sidebar and top bar link to, for each role. Since 19 Nov both follow the team's
// Figma high-fid files (organiser, vendor, freelancer, attendee), which replaced the two HTML
// wireframes that Decision 7 in docs/learning/web-portal-shell.md compared. Admins follow Reshan's
// admin wireframe (adminNav).
// An item without `href` is a page another ticket hasn't built yet: it is shown, but not as a link.
// Labels live here so EN-07-T4 can move them into translation files.

// One sidebar pill or top-bar button: the text people see, and where it goes once that page exists.
// count is the number shown on the right of the pill (the admin queues: "Verification 6").
export type NavItem = { label: string; href?: string; count?: number };
// One heading in the sidebar card ("General", "Organiser tools") with the pills under it.
export type NavGroup = { title: string; items: NavItem[] };

// Text the shell shows that isn't a page name: the nav's name for screen readers, the phone menu
// button, the "coming soon" note on unbuilt pages and the skip link.
export const NAV_TEXT = {
  label: "Portal",
  menu: "Menu",
  soon: "coming soon",
  skip: "Skip to content",
} as const;

// Pages every role shares. Listed once so the sidebar and the top bar agree on where each one is.
const SHARED = {
  home: { label: "Home", href: routes.dashboard },
  messages: { label: "Messages" },
  // Figma's sidebar says "Forums" (O07, and the attendee frames); the page is still /organiser/community
  community: { label: "Forums" },
  notifications: { label: "Notifications", href: routes.notifications },
  leaderboards: { label: "Leaderboards" },
  reviews: { label: "Reviews" },
  reviewsAndRank: { label: "Reviews and rank" },
  profile: { label: "Profile" },
  settings: { label: "Settings" },
  search: { label: "Search", href: routes.search },
  // attendees find events from the sidebar too (Figma C06); it's the shared search page
  explore: { label: "Explore events", href: routes.search },
} satisfies Record<string, NavItem>;

// Figma lists Notifications in the sidebar as well as the bell in the top bar.
// Vendors and freelancers have one "Reviews and rank" page; organisers have Leaderboards and Reviews.
function general(role: PortalRole | null): NavGroup {
  const providers = role === "vendor" || role === "freelancer";
  // pages built for the organiser and for providers so far; other roles get theirs in their own slices
  const organiser = role === "organiser";
  // each built role's own page for a General item, or no link yet
  const own = (item: NavItem, forOrganiser: string, forProviders: string): NavItem =>
    organiser ? { ...item, href: forOrganiser } : providers ? { ...item, href: forProviders } : item;
  return {
    title: "General",
    items: [
      SHARED.home,
      ...(role === "attendee" ? [SHARED.explore] : []),
      // attendees chat with friends, event groups and organisers (Figma C14)
      role === "attendee" ? { ...SHARED.messages, href: routes.attendeeArea.messages } : own(SHARED.messages, routes.messages, routes.vendorArea.messages),
      // attendees call it Forums (Figma C12)
      role === "attendee" ? { label: "Forums", href: routes.attendeeArea.community } : own(SHARED.community, routes.community, routes.vendorArea.community),
      SHARED.notifications,
      ...(providers
        ? [{ ...SHARED.reviewsAndRank, href: routes.vendorArea.reviews }]
        : [
            organiser
              ? { ...SHARED.leaderboards, href: routes.leaderboards }
              : role === "attendee"
                ? { ...SHARED.leaderboards, href: routes.attendeeArea.leaderboards }
                : SHARED.leaderboards,
            // everyone else writes or gets reviews; admins only moderate them, from their own tools
            ...(role === "admin"
              ? []
              : [organiser ? { ...SHARED.reviews, href: routes.reviews } : role === "attendee" ? { ...SHARED.reviews, href: routes.attendeeArea.reviews } : SHARED.reviews]),
          ]),
      // attendees have their own profile and settings (Figma C10, C11); other roles as before
      role === "attendee" ? { ...SHARED.profile, href: routes.attendeeArea.profile } : own(SHARED.profile, routes.myProfile, routes.vendorArea.profile),
      role === "attendee" ? { ...SHARED.settings, href: routes.attendeeArea.settings } : own(SHARED.settings, routes.settings, routes.vendorArea.settings),
    ],
  };
}

// vendors and freelancers share one tools area at /vendor; freelancers don't take stalls (PRD section 3)
// order and names from the Figma vendor and freelancer files
function vendorTools(withStalls: boolean): NavItem[] {
  return [
    { label: "Booking requests", href: routes.vendorArea.requests },
    { label: "Job posts", href: routes.vendorArea.jobs },
    { label: "My bookings", href: routes.vendorArea.bookings },
    ...(withStalls
      ? [
          { label: "Stalls", href: routes.vendorArea.stalls },
          { label: "My stall listing", href: routes.vendorArea.listing },
        ]
      : []),
    { label: "Availability", href: routes.vendorArea.availability },
    { label: "Payments", href: routes.vendorArea.payments },
    { label: "Verification", href: routes.vendorArea.verification },
  ];
}

// Each role's second sidebar group. null means the role has no tools of its own.
const TOOLS: Record<PortalRole, NavGroup | null> = {
  // An organiser works one event at a time: the map, stalls, hiring, Q&A and board are tabs inside
  // each event. Items as in the Figma organiser file (O05).
  organiser: {
    title: "Organiser tools",
    items: [
      { label: "My events", href: routes.myEvents },
      { label: "Hiring", href: routes.hiring },
      { label: "Feed and promotion", href: routes.feed },
      { label: "Analytics", href: routes.analytics },
      { label: "Payments", href: routes.payments },
      { label: "Verification", href: routes.verification },
    ],
  },
  vendor: { title: "Vendor tools", items: vendorTools(true) },
  freelancer: { title: "Freelancer tools", items: vendorTools(false) },
  // Items as in the Figma attendee file (C09); attendee-only pages live under /attendee.
  attendee: {
    title: "Attendee tools",
    items: [
      { label: "My events", href: routes.attendeeArea.myEvents },
      { label: "Friends", href: routes.attendeeArea.friends },
      { label: "Interests", href: routes.attendeeArea.interests },
    ],
  },
  // admins have their own sidebar instead (adminNav below)
  admin: null,
};

// How many items wait in each admin queue, for the numbers on the admin sidebar's pills.
export type AdminCounts = { verification: number; reports: number; support: number; appeals: number; disputes: number };

// The admin sidebar from Reshan's admin wireframe (A01): the daily queues, then the platform pages.
// The wireframe's first pass designs Overview, Verification, Reports, Support inbox and Platform
// numbers; the rest come in its next pass, so they show without a link ("coming soon").
function adminNav(counts?: AdminCounts): NavGroup[] {
  return [
    {
      title: "Daily work",
      items: [
        { label: "Overview", href: routes.adminTools },
        { label: "Verification", href: routes.adminVerification, count: counts?.verification },
        { label: "Reports", href: routes.adminReports, count: counts?.reports },
        { label: "Support inbox", href: routes.adminSupport, count: counts?.support },
      ],
    },
    {
      title: "Platform",
      items: [
        { label: "Appeals", count: counts?.appeals },
        { label: "Disputes", count: counts?.disputes },
        { label: "Events" },
        { label: "Users" },
        { label: "Communities" },
        { label: "Platform numbers", href: routes.adminNumbers },
        { label: "Audit log" },
      ],
    },
  ];
}

// The sidebar for one role: General first, then that role's tools if it has any. Admins get
// their own two groups. role is null for an account that finished sign-up without a group; it
// gets General only.
export function navFor(role: PortalRole | null, adminCounts?: AdminCounts): NavGroup[] {
  if (role === "admin") return adminNav(adminCounts);
  const tools = role ? TOOLS[role] : null;
  return tools ? [general(role), tools] : [general(role)];
}

// ---------- Top bar ----------

// The admin's speech-bubble button opens the support inbox (A01), not Messages.
export const ADMIN_SUPPORT_SHORTCUT: NavItem = { label: "Support inbox", href: routes.adminSupport };

// Screen-reader names for the two top-bar links that have no visible text: the logo and the avatar.
export const TOP_BAR_TEXT = {
  home: "Tezera home",
  profile: "Your profile",
} as const;

// The top bar's four controls. They reuse the sidebar's entries, so when a page gets an href
// both places start linking to it.
export const TOP_BAR: Record<"search" | "messages" | "notifications" | "profile", NavItem> = {
  search: SHARED.search,
  messages: SHARED.messages,
  notifications: SHARED.notifications,
  profile: SHARED.profile,
};

// The bell's dropdown (O81).
export const NOTIFICATIONS_TEXT = {
  title: "Notifications",
  markAllRead: "Mark all read",
  seeAll: "See all notifications",
  empty: "Nothing new. Bookings, quotes, stalls and messages will show up here.",
  unread: "unread",
} as const;

// The avatar's menu (O82, V105), in Figma's order. Log out asks first (O98, V104).
// The organiser's and providers' go to their pages; other roles get theirs in their own slices.
export function profileMenu(role: PortalRole | null): NavItem[] {
  // admins have no profile pages yet (the wireframe's profile menu is just "log out")
  if (role === "admin") return [{ label: "Log out", href: routes.adminLogOut }];
  if (role === "vendor" || role === "freelancer") {
    const p = routes.vendorArea;
    return [
      { label: "My profile", href: p.profile },
      { label: "Edit profile", href: p.editProfile },
      { label: "Payments", href: p.payments },
      { label: "Settings", href: p.settings },
      { label: "Log out", href: `${p.settings}?dialog=logout` },
    ];
  }
  // the attendee's menu (C70), in Figma's order; log out asks first (C67)
  if (role === "attendee") {
    const a = routes.attendeeArea;
    return [
      { label: "Edit profile", href: a.editProfile },
      { label: "My events", href: a.myEvents },
      { label: "Settings", href: a.settings },
      { label: "Help and support", href: a.help },
      { label: "Log out", href: `${a.settings}?dialog=logout` },
    ];
  }
  const organiser = role === "organiser";
  return [
    { label: "My profile", href: organiser ? routes.myProfile : undefined },
    { label: "Edit profile", href: organiser ? routes.editProfile : undefined },
    { label: "Payments", href: organiser ? routes.payments : undefined },
    { label: "Settings", href: organiser ? routes.settings : undefined },
    // asks first (O98)
    { label: "Log out", href: organiser ? `${routes.settings}?dialog=logout` : undefined },
  ];
}

// The search box's hint: what each role looks for. Organiser, vendor and freelancer wording is from
// the Figma files; consumer and admin wording is ours until they have designs.
export function searchHint(role: PortalRole | null): string {
  switch (role) {
    case "organiser":
      return "Search providers and events…";
    case "vendor":
    case "freelancer":
      return "Search events, organisers, job posts…";
    case "admin":
      return "Search users, events and reports…";
    // Figma C05's wording
    case "attendee":
      return "Search events, organisers…";
    default:
      return "Search events and organisers…";
  }
}
