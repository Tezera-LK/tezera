import { AUDIENCES } from "@/lib/attendee";
import type { Audience } from "@/lib/data/attendee-types";
import styles from "./Attendee.module.css";

// What each choice reads as in the dropdown (C10, C11).
const LABELS: Record<Audience, string> = { everyone: "Everyone", friends: "Friends", "only-me": "Only me" };

// "Everyone ▾ / Friends ▾": who can see one thing. The label around it names the thing. It brings
// its own compact style, so it sits at its natural width on the right of whatever row it's in.
export default function AudienceSelect({ name, value }: { name: string; value: Audience }) {
  return (
    <select name={name} defaultValue={value} className={styles.audienceSelect}>
      {AUDIENCES.map((a) => (
        <option key={a} value={a}>
          {LABELS[a]}
        </option>
      ))}
    </select>
  );
}
