// ─────────────────────────────────────────────────────────────
// ADMIN LOG IN LAYOUT: the frame around /admin/login and /admin/logout
// File: src/app/(auth)/admin/layout.tsx
//
// Admins aren't one of the four sign-up roles (lib/roles.ts), so the
// [role] layout next door would 404 them. This folder is a fixed
// "admin" segment, which Next.js picks before the [role] one.
// Same two-column frame as the other auth pages, in the admin's
// Graphite colours (.admin in AuthLayout.module.css). The admin panel
// itself is app/(admin)/admin.
// ─────────────────────────────────────────────────────────────

import Link from "next/link";

import ConfigureAmplify from "@/components/ConfigureAmplify";
import styles from "@/components/auth/AuthLayout.module.css";

// The brand panel's tile pattern, as in BrandPanel.tsx.
const ROWS = ["....ad", "...ls.", "..lssl", ".dsaa.", "lssaad", "ssslaw"];

export default function AdminAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${styles.page} ${styles.admin}`}>
      <ConfigureAmplify />
      <aside className={styles.panel}>
        <Link href="/" className={styles.logo}>
          <span className={styles.dots} aria-hidden="true" />
          tezera
        </Link>
        <h1 className={styles.headline}>Tezera admin</h1>
        <p className={styles.sub}>Verification, reports and the support inbox. For the Tezera team only.</p>
        <div className={styles.tiles} aria-hidden="true">
          {ROWS.join("")
            .split("")
            .map((c, i) => (
              <span key={i} className={c === "." ? undefined : `${styles.tile} ${styles[c]}`} />
            ))}
        </div>
      </aside>
      <main className={styles.formSide}>
        <div className={styles.formBox}>{children}</div>
      </main>
    </div>
  );
}
