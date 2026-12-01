"use client";

import { useRouter } from "next/navigation";
import styles from "./People.module.css";

// "‹ Back" above a page title (O25, O80): goes back to the page you came from.
export default function BackButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button type="button" className={styles.back} onClick={() => router.back()}>
      {`‹  ${label}`}
    </button>
  );
}
