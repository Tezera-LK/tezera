import Link from "next/link";
import styles from "./EventPages.module.css";

// "‹  Back" above an organiser event page (Figma's btn-Back on O08, O09, O13, O15, O16, O51, O52,
// O54, O55, O57): 66 x 32, #c4cbd5, 10px corners, 13px semibold. It goes to the page one level up.
export default function BackLink({ href, label = "Back" }: { href: string; label?: string }) {
  return (
    <Link href={href} className={styles.back}>
      <span aria-hidden="true">‹</span>
      {label}
    </Link>
  );
}
