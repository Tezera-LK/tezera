import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/portal/PageHeader";
import Tabs from "@/components/portal/Tabs";
import styles from "@/components/portal/admin/Admin.module.css";
import { NoBackend } from "@/components/portal/admin/AdminBits";
import { requireRole } from "@/lib/auth/session";
import { PLATFORM_NUMBERS } from "@/lib/data/admin-samples";
import { getAdminData } from "@/lib/data/admin";
import { formatCount } from "@/lib/format";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Platform numbers" };

// How Tezera is doing (wireframe A03). Read only, and separate from the work queues. Only the
// 30-day view has numbers until analytics exist; 7 days and All time are shown but not links.
export default async function PlatformNumbersPage() {
  const session = await requireRole("admin");
  const data = await getAdminData(session);

  const header = (
    <PageHeader
      title="Platform numbers"
      description="How Tezera is doing. Read only, and separate from the work queues."
      actions={
        <Link href={routes.adminTools} className={styles.button}>
          Back to overview
        </Link>
      }
    />
  );
  if (!data) {
    return (
      <>
        {header}
        <NoBackend />
      </>
    );
  }

  const n = PLATFORM_NUMBERS;
  const roleTotal = n.byRole.reduce((sum, r) => sum + r.value, 0);

  return (
    <>
      {header}
      <Tabs
        label="Time range"
        current="30"
        tabs={[
          { key: "7", label: "7 days" },
          { key: "30", label: "30 days", href: routes.adminNumbers },
          { key: "all", label: "All time" },
        ]}
      />

      <div className={styles.statGrid}>
        {n.stats.map((s) => (
          <div key={s.label} className={styles.queueTile}>
            <span className={styles.queueValue}>{s.value}</span>
            <span className={styles.queueNote}>{s.label}</span>
          </div>
        ))}
      </div>

      <div className={styles.chartGrid}>
        <BarChart title="New accounts per week" note="All roles" points={n.accountsPerWeek} />
        <BarChart title="Reports per week" note="Spam is the most common reason" points={n.reportsPerWeek} />

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Accounts by role</h2>
          <ul className={styles.hbars}>
            {n.byRole.map((r) => {
              const share = Math.round((r.value / roleTotal) * 100);
              return (
                <li key={r.label} className={styles.hbar}>
                  <span>{r.label}</span>
                  <span className={styles.hbarTrack} aria-hidden="true">
                    <span className={styles.hbarFill} style={{ width: `${Math.max(share, 1)}%`, display: "block" }} />
                  </span>
                  <span className={styles.hbarValue}>{`${formatCount(r.value)} · ${share}%`}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Busiest events this month</h2>
          <div className={styles.tiles}>
            {n.busiest.map((e) => (
              <div key={e.name} className={styles.tile}>
                <span>
                  <span className={styles.name}>{e.name}</span>
                  <span className={styles.sub}>{e.detail}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

// A small column chart, one column per week, the newest darkest. The numbers are also in the
// columns' labels, so screen readers get the same data as a list.
function BarChart({ title, note, points }: { title: string; note: string; points: { label: string; value: number }[] }) {
  const max = Math.max(...points.map((p) => p.value), 1);
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>{title}</h2>
        <span className={styles.sub}>{note}</span>
      </div>
      <ul className={styles.bars}>
        {points.map((p) => (
          <li key={p.label} className={styles.barItem} aria-label={`Week of ${p.label}: ${p.value}`}>
            <span className={styles.barValue}>{p.value}</span>
            <span className={styles.bar} style={{ height: `${Math.round((p.value / max) * 100)}%` }} />
            <span className={styles.barLabel}>{p.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
