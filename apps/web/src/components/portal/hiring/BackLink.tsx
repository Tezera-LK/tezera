import Link from "next/link";
import styles from "./Hiring.module.css";

// "‹ Back" above a hiring, booking or payment page (O14, O18–O22, O61–O65, O77–O79, O83, O85):
// a 66 x 32 grey button with 10px corners, as on O80. It links to the page one level up, so it
// works when the page was opened straight from a link too.
export default function BackLink({ href }: { href: string }) {
  return (
    <Link href={href} className={styles.backLink}>
      {"‹  Back"}
    </Link>
  );
}
