import Link from "next/link";
import styles from "./EventPages.module.css";

// "‹  Back" above an organiser event page (Figma's btn-Back on O08, O09, O13, O15, O16, O51, O52,
// O54, O55, O57): 66 x 32, #c4cbd5, 10px corners, 13px semibold. It goes to the page one level up.
// `className` adds a page's own tweaks, e.g. the vendor frames' #d4d2ce (V07, V76).
export default function BackLink({ href, label = "Back", className }: { href: string; label?: string; className?: string }) {
  return (
    <Link href={href} className={className ? `${styles.back} ${className}` : styles.back}>
      <span aria-hidden="true">‹</span>
      {label}
    </Link>
  );
}
