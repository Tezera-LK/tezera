"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";
import { NAV_TEXT, type NavGroup } from "@/components/portal/nav";
import shell from "@/components/portal/PortalShell.module.css";

type PublicNavProps = {
  groups: NavGroup[];
  // the paths that belong to each sidebar link: an event and an organiser's profile both sit under
  // "Explore events" in Figma (C75, C22), though their URLs don't start with /events
  sections: Record<string, string[]>;
};

// The attendee sidebar on the public pages. It works like the portal's PortalNav (same classes, the
// same Menu button on phones, the same "coming soon" pills), but marks the current page by section
// instead of by URL prefix, which PortalNav can't be told to do.
export default function PublicNav({ groups, sections }: PublicNavProps) {
  const pathname = usePathname();
  // whether the links are unfolded on a phone; desktop ignores it
  const [open, setOpen] = useState(false);
  const navId = useId();

  return (
    <>
      <button
        type="button"
        className={shell.menuButton}
        aria-expanded={open}
        aria-controls={navId}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        {NAV_TEXT.menu}
      </button>
      <nav id={navId} className={shell.nav} data-open={open} aria-label={NAV_TEXT.label}>
        {groups.map((group, index) => (
          <div key={group.title}>
            <p id={`${navId}-${index}`} className={shell.groupTitle}>
              {group.title}
            </p>
            <ul className={shell.list} aria-labelledby={`${navId}-${index}`}>
              {group.items.map((item) => (
                <li key={item.label}>
                  {item.href ? (
                    <Link
                      href={item.href}
                      className={shell.item}
                      aria-current={isCurrent(pathname, sections[item.href] ?? [item.href]) ? "page" : undefined}
                      onClick={() => setOpen(false)}
                    >
                      {item.label}
                    </Link>
                  ) : (
                    // looks like the other pills (as in Figma) but isn't a link; screen readers hear "coming soon"
                    <span className={`${shell.item} ${shell.soon}`} title={`${item.label}: ${NAV_TEXT.soon}`}>
                      {item.label}
                      <span className={shell.srOnly}>{`, ${NAV_TEXT.soon}`}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}

// "/events" stays highlighted on "/events/anything", and so on for each path in the section
function isCurrent(pathname: string, paths: string[]) {
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
