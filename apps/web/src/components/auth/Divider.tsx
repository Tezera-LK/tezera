// ─────────────────────────────────────────────────────────────
// DIVIDER: the line between the Google button and the form
// File: src/components/auth/Divider.tsx
// Figma C01/C02: a small "Rec." (recommended) pill for the Google button
// above, then "or use email or phone", centred.
// ─────────────────────────────────────────────────────────────

import styles from "./Form.module.css";

const TEXT = {
  rec: "Rec.",
  recFull: "Recommended",
  or: "or use email or phone",
};

export default function Divider() {
  return (
    <p className={styles.divider}>
      {/* <abbr> gives screen readers and a hover tip the full word. */}
      <abbr className={styles.rec} title={TEXT.recFull}>
        {TEXT.rec}
      </abbr>
      {TEXT.or}
    </p>
  );
}
