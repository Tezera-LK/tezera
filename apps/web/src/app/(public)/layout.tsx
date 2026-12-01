import PublicShell from "@/components/public/PublicShell";

// Pages anyone can open without logging in: events and organiser and vendor profiles.
// They are built on the server as a guest and cached, so nothing here may depend on who is looking.
// They sit in the attendee shell the Figma attendee frames draw (C06, C75, C22): top bar, sidebar
// card and page, the same for every visitor (PublicShell.tsx).
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
