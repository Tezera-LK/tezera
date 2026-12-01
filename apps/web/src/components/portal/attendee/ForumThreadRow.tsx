import Link from "next/link";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import people from "@/components/portal/people/People.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import type { ForumThread } from "@/lib/data/attendee-types";
import { routes } from "@/lib/routes";
import styles from "./Attendee.module.css";
import ForumVotes from "./ForumVotes";

const TEXT = {
  meta: (who: string, role: string, replies: number) => `${who} · ${role} · ${replies} ${replies === 1 ? "reply" : "replies"}`,
  reply: "Reply",
} as const;

// One thread in a list (Figma C12 on Forums, C34 on an event's Board tab): votes, the title, who
// wrote it and how many replies, and Reply. `where` adds the board's name for mixed lists.
export default function ForumThreadRow({ thread: t, back, where }: { thread: ForumThread; back: string; where?: string }) {
  // attendees go by first name in the list; organisers and vendors by their business name
  const who = t.author.role === "Attendee" ? t.author.name.split(" ")[0] : t.author.name;
  return (
    <div className={`${provider.bigRow} ${styles.threadRow}`}>
      <ForumVotes threadId={t.id} count={t.upvotes} voted={t.voted} back={back} label={t.title} />
      <span className={ui.rowText}>
        <Link href={routes.attendeeArea.thread(t.id)} className={`${people.threadTitle} ${styles.nameLink}`}>
          {t.title}
        </Link>
        <span className={hiring.sub}>
          {TEXT.meta(who, t.author.role, t.replyCount)}
          {where && ` · ${where}`}
        </span>
      </span>
      <Link href={`${routes.attendeeArea.thread(t.id)}#reply`} className={ui.rowButton} aria-label={`${TEXT.reply}: ${t.title}`}>
        {TEXT.reply}
      </Link>
    </div>
  );
}
