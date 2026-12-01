import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import ForumVotes from "@/components/portal/attendee/ForumVotes";
import ReportDialog from "@/components/portal/attendee/ReportDialog";
import CopyLink from "@/components/portal/events/CopyLink";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import people from "@/components/portal/people/People.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { ForumAuthor, ForumReply } from "@/lib/data/attendee-types";
import { formatCount, formatWhen, newestFirst } from "@/lib/format";
import { day } from "@/lib/provider";
import { routes } from "@/lib/routes";
import { replyToThread } from "../../actions";

export const metadata: Metadata = { title: "Forums" };

const TEXT = {
  back: "‹ Back",
  board: (title: string) => `${title} · board`,
  boardLine: (date: string, going: string) => `${date} · ${going} going`,
  eventPage: "Event page",
  going: "Going",
  reply: "Reply",
  share: "Share",
  report: "Report",
  reported: "Reported. An admin is looking at it.",
  replies: (n: number) => `${n} ${n === 1 ? "reply" : "replies"}`,
  sortLabel: "Sort replies",
  top: "Most upvoted",
  newest: "Newest",
  noReplies: "No replies yet. Be the first.",
  writeReply: "Write a reply",
  replyError: "Write something first.",
  aboutTitle: "About this board",
  about: (title: string) => `Only for ${title}. Anyone can read; people with an account can post. Admins moderate.`,
  badgesTitle: "Badges",
  badges: "Posts show the person’s role, and “Going” if they marked it and chose to share.",
  // share dialog
  close: "Close",
  shareTitle: "Share this post",
  shareSub: "Anyone with the link can read it.",
  copy: "Copy link",
  copied: "Copied",
  emptyTitle: "Forums aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

type Query = { sort?: string; dialog?: string; error?: string };

// One thread on an event's board (Figma C48): the post with its votes, replies most upvoted or
// newest first, and a reply box. Share and Report (C58) open as dialogs with ?dialog=.
export default async function ThreadPage({ params, searchParams }: { params: Promise<{ threadId: string }>; searchParams: Promise<Query> }) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const { threadId } = await params;
  const query = await searchParams;
  const t = state.threads.find((x) => x.id === threadId);
  const board = t && state.boards.find((b) => b.eventId === t.eventId);
  if (!t || !board) notFound();
  const now = new Date();
  const r = routes.attendeeArea;
  const sort = query.sort === "new" ? "new" : "top";
  const here = sort === "new" ? `${r.thread(t.id)}?sort=new` : r.thread(t.id);
  const withDialog = (d: string) => `${here}${here.includes("?") ? "&" : "?"}dialog=${d}`;
  const replies = [...t.replies].sort(sort === "new" ? (a, b) => newestFirst(a.at, b.at) : (a, b) => b.upvotes - a.upvotes);

  const aside = (
    <>
      <Panel title={TEXT.aboutTitle}>
        <p className={provider.foot}>{TEXT.about(board.title)}</p>
      </Panel>
      <Panel title={TEXT.badgesTitle}>
        <p className={provider.foot}>{TEXT.badges}</p>
      </Panel>
    </>
  );

  return (
    <Columns aside={aside}>
      <Link href={r.community} className={`${ui.rowButton} ${attendee.backButton}`}>
        {TEXT.back}
      </Link>
      <header className={hiring.pageHead}>
        <div className={hiring.pageHeadText}>
          <h1 className={hiring.pageTitle}>{TEXT.board(board.title)}</h1>
          <p className={hiring.lede}>{TEXT.boardLine(day(board.date), formatCount(board.going))}</p>
        </div>
        {/* event pages (C07) are a later slice */}
        <MaybeLink className={`${ui.rowButton} ${ui.rowButtonWhite}`}>{TEXT.eventPage}</MaybeLink>
      </header>

      <article className={`${provider.bigRow} ${attendee.threadRow}`} aria-labelledby="thread-title">
        <ForumVotes threadId={t.id} count={t.upvotes} voted={t.voted} back={here} label={t.title} />
        <div className={provider.stack}>
          <Byline author={t.author} at={t.at} now={now} />
          <h2 id="thread-title" className={people.threadTitle}>
            {t.title}
          </h2>
          {t.body && <p className={provider.foot}>{t.body}</p>}
          <div className={attendee.rowActions}>
            <a href="#reply" className={ui.textLink}>
              {TEXT.reply}
            </a>
            <Link href={withDialog("share")} scroll={false} className={ui.textLink}>
              {TEXT.share}
            </Link>
            {t.reported ? (
              <span className={hiring.sub}>{TEXT.reported}</span>
            ) : (
              <Link href={withDialog("report")} scroll={false} className={ui.textLink}>
                {TEXT.report}
              </Link>
            )}
          </div>
        </div>
      </article>

      <section id="replies" className={provider.stack} aria-labelledby="replies-title">
        <div className={attendee.reviewCardHead}>
          <h2 id="replies-title" className={ui.sectionTitle}>
            {TEXT.replies(t.replyCount)}
          </h2>
          <nav className={attendee.choicePills} aria-label={TEXT.sortLabel}>
            <Link href={r.thread(t.id)} aria-current={sort === "top" ? "page" : undefined} className={`${attendee.choicePill} ${sort === "top" ? attendee.choicePillOn : ""}`}>
              {TEXT.top}
            </Link>
            <Link href={`${r.thread(t.id)}?sort=new`} aria-current={sort === "new" ? "page" : undefined} className={`${attendee.choicePill} ${sort === "new" ? attendee.choicePillOn : ""}`}>
              {TEXT.newest}
            </Link>
          </nav>
        </div>
        {replies.length === 0 ? (
          <p className={ui.muted}>{TEXT.noReplies}</p>
        ) : (
          <ul className={ui.rows}>
            {replies.map((x) => (
              <li key={x.id}>
                <ReplyRow threadId={t.id} reply={x} back={here} now={now} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <form id="reply" action={replyToThread.bind(null, t.id)} className={`${provider.bigRow} ${attendee.eventRow}`}>
        <input name="text" required maxLength={1000} autoComplete="off" placeholder={TEXT.writeReply} aria-label={TEXT.writeReply} className={forms.input} />
        <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
          {TEXT.reply}
        </button>
      </form>
      {query.error === "reply" && <p className={forms.error}>{TEXT.replyError}</p>}

      {query.dialog === "share" && (
        <Dialog title={TEXT.shareTitle} subtitle={TEXT.shareSub} closeHref={here} closeLabel={TEXT.close} narrow>
          <CopyLink path={r.thread(t.id)} label={TEXT.copy} copied={TEXT.copied} />
        </Dialog>
      )}
      {query.dialog === "report" && !t.reported && (
        <ReportDialog subject={{ what: `“${t.title}” on ${TEXT.board(board.title)}`, threadId: t.id }} here={withDialog("report")} closeHref={here} kind="post" canBlock={false} error={query.error} />
      )}
    </Columns>
  );
}

// "Sanduni Fernando · Attendee · Going · Tue" (C48's Badges): role, Going if they share it, ✓ for a
// verified organiser, and when.
function Byline({ author: a, at, now }: { author: ForumAuthor; at: string; now: Date }) {
  const parts = [a.verified ? `${a.name} · ${a.role} ✓` : `${a.name} · ${a.role}`, a.going ? TEXT.going : null, formatWhen(at, now, true)];
  return <span className={`${hiring.sub} ${attendee.byline}`}>{parts.filter(Boolean).join(" · ")}</span>;
}

// One reply (C48): votes, who wrote it, the text, and Reply.
function ReplyRow({ threadId, reply: x, back, now }: { threadId: string; reply: ForumReply; back: string; now: Date }) {
  return (
    <div className={`${provider.bigRow} ${attendee.threadRow}`}>
      <ForumVotes threadId={threadId} replyId={x.id} count={x.upvotes} voted={x.voted} back={back} label={`${x.author.name}’s reply`} />
      <div className={provider.stack}>
        <Byline author={x.author} at={x.at} now={now} />
        <p className={provider.foot}>{x.text}</p>
        <a href="#reply" className={ui.textLink}>
          {TEXT.reply}
        </a>
      </div>
    </div>
  );
}
