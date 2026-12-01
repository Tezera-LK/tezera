import shell from "../PortalShell.module.css";
import styles from "./Admin.module.css";
import { SOON } from "./adminText";

// Small pieces the admin pages share.

// A button the wireframe only describes for now (Zoom, Warn, Message…): drawn like the others, but
// it doesn't do anything until the admin backend exists. Screen readers hear why.
export function SoonButton({ children, primary }: { children: React.ReactNode; primary?: boolean }) {
  return (
    <span className={`${styles.button} ${primary ? styles.primary : ""}`} aria-disabled="true" title={SOON}>
      {children}
      <span className={shell.srOnly}>{`, ${SOON.toLowerCase()}`}</span>
    </span>
  );
}

// The bar at the top of a queue after a decision (A14, A26). role="status" so screen readers read it.
export function Toast({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className={styles.toast} role="status">
      <p className={styles.toastText}>
        <strong>{title}</strong>
        {text}
      </p>
      {children}
    </div>
  );
}

// Shown outside preview mode, where there's no admin data yet.
export function NoBackend() {
  return (
    <p className={styles.errorBox}>
      The admin tools need the backend (SP-31), which isn&apos;t connected yet. Run the app with <code>pnpm dev</code> to see them with
      sample data.
    </p>
  );
}

// ?error=backend on a page after a write that couldn't be saved
export function WriteError({ error }: { error?: string }) {
  if (!error) return null;
  const message =
    error === "reason"
      ? "Write the reason first. They'll see it word for word."
      : error === "empty"
        ? "Write a reply first."
        : "That couldn't be saved: the admin backend isn't connected yet.";
  return (
    <p className={styles.errorBox} role="alert">
      {message}
    </p>
  );
}

// ✓ or ! in a small circle
export function Mark({ ok }: { ok: boolean }) {
  return (
    <span className={ok ? styles.tick : styles.cross} aria-hidden="true">
      {ok ? "✓" : "!"}
    </span>
  );
}

// label and value pairs
export function Facts({ items }: { items: [string, string][] }) {
  return (
    <dl className={styles.facts}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// "★☆☆☆☆" with the empty stars greyed out
// The value is rounded and kept to 0–5 first: repeat() throws on a negative or fractional count.
export function Stars({ value }: { value: number }) {
  const full = Math.min(5, Math.max(0, Math.round(value) || 0));
  return (
    <span aria-label={`${full} out of 5 stars`}>
      <span className={styles.stars}>{"★".repeat(full)}</span>
      <span className={styles.starsOff}>{"★".repeat(5 - full)}</span>
    </span>
  );
}

