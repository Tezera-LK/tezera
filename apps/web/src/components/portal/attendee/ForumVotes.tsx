import { voteOnForum } from "@/app/(portal)/attendee/community/actions";
import styles from "@/components/portal/people/People.module.css";
import shell from "@/components/portal/PortalShell.module.css";

// The ▲ count ▼ column beside a thread or reply (Figma C12, C48), like provider/ProviderVotes but
// saving to the attendee's records. ▲ upvotes; ▼ takes the upvote back.
export default function ForumVotes({ threadId, replyId = null, count, voted, back, label }: { threadId: string; replyId?: string | null; count: number; voted: boolean; back: string; label: string }) {
  return (
    <div className={styles.votes}>
      <form action={voteOnForum.bind(null, threadId, replyId, true, back)}>
        <button type="submit" className={`${styles.voteButton} ${voted ? styles.voteButtonOn : ""}`} disabled={voted} aria-pressed={voted} aria-label={`Upvote ${label}`}>
          ▲
        </button>
      </form>
      <span>
        {count}
        <span className={shell.srOnly}> upvotes</span>
      </span>
      <form action={voteOnForum.bind(null, threadId, replyId, false, back)}>
        <button type="submit" className={styles.voteButton} disabled={!voted} aria-label={`Take back your upvote on ${label}`}>
          ▼
        </button>
      </form>
    </div>
  );
}
