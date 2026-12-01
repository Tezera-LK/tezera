import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import ForumVotes from "@/components/portal/attendee/ForumVotes";
import PersonRow, { mutual } from "@/components/portal/attendee/PersonRow";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import people from "@/components/portal/people/People.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { ForumThread } from "@/lib/data/attendee-types";
import { routes } from "@/lib/routes";
import { answerRequest } from "../friends/actions";
import { postThread } from "./actions";

export const metadata: Metadata = { title: "Forums" };

const TEXT = {
  title: "Forums",
  lede: "Event boards and city communities",
  newPost: "New post",
  tabsLabel: "Forums",
  tabs: { boards: "Event boards", communities: "Communities", friends: "Friends" },
  board: (title: string) => `${title} · board`,
  openBoard: "Open board ›",
  meta: (who: string, role: string, replies: number) => `${who} · ${role} · ${replies} ${replies === 1 ? "reply" : "replies"}`,
  reply: "Reply",
  noBoards: "Mark Going on an event to join its board.",
  noThreads: "No posts yet. Start one with New post.",
  friendsLede: "Posts your friends started on your event boards",
  noFriendPosts: "None of your friends have posted yet.",
  yourCommunities: "Your communities",
  afterLaunch: "City and topic communities come after launch.",
  // side panels
  qaTitle: "Event Q&A",
  qaText: "Ask organisers about events you’re going to. Answers are public.",
  waiting: "waiting",
  answered: "answered",
  noQuestions: "You haven’t asked anything yet.",
  requestsTitle: "Friend requests",
  all: "All",
  accept: "Accept",
  noRequests: "No requests right now.",
  browse: "Browse communities",
  // C51
  close: "Close",
  newSub: "Post to an event board or a community",
  postIn: "Post in",
  postTitle: "Title",
  titleHint: "Anyone driving from Kandy on Saturday?",
  body: "Post",
  bodyHint: "Leaving Kandy at 1 PM, 3 seats free. Happy to split fuel.",
  photo: "+ Photo",
  linkEvent: "+ Link an event",
  titleError: "Give it a title of at least 3 characters.",
  boardError: "Pick one of your event boards.",
  cancel: "Cancel",
  post: "Post",
  emptyTitle: "Forums aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

type Query = { tab?: string; dialog?: string; error?: string };

// Forums (Figma C12): threads on the boards of events the attendee is going to, most upvoted first,
// and the Friends tab with posts friends started. On the right: their questions on events' Q&A and
// friend requests. New post (C51) opens with ?dialog=new. Communities are after launch, so that tab
// and those panels are drawn faded, as in Figma.
export default async function ForumsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const query = await searchParams;
  const r = routes.attendeeArea;
  const tab = query.tab === "friends" ? "friends" : "boards";
  const here = tab === "friends" ? `${r.community}?tab=friends` : r.community;

  const byVotes = (a: ForumThread, b: ForumThread) => b.upvotes - a.upvotes;
  const friendNames = new Set(state.people.filter((p) => p.relation === "friend").map((p) => p.name));
  const requests = state.people.filter((p) => p.relation === "request" && !state.blocked.some((b) => b.id === p.id));
  const boardName = (eventId: string) => state.boards.find((b) => b.eventId === eventId)?.title ?? "";

  const aside = (
    <>
      <Panel title={TEXT.qaTitle}>
        <p className={provider.foot}>{TEXT.qaText}</p>
        {state.questions.length === 0 ? (
          <p className={provider.foot}>{TEXT.noQuestions}</p>
        ) : (
          <ul className={ui.rows}>
            {state.questions.map((q) => (
              <li key={q.id} className={hiring.whiteRow}>
                <span className={attendee.questionMark} aria-hidden="true">
                  ?
                </span>
                {/* an event's Q&A tab (C33) is a later slice */}
                <span className={ui.rowText}>
                  <span className={ui.rowTitle}>{q.text}</span>
                  <span className={hiring.sub}>{`${q.eventTitle} · ${q.answered ? TEXT.answered : TEXT.waiting}`}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={TEXT.requestsTitle} link={{ label: TEXT.all, href: r.friends }}>
        {requests.length === 0 ? (
          <p className={provider.foot}>{TEXT.noRequests}</p>
        ) : (
          <ul className={ui.rows}>
            {requests.slice(0, 2).map((p) => (
              <li key={p.id}>
                <PersonRow person={p} detail={mutual(p.mutualFriends)} white>
                  <form action={answerRequest.bind(null, p.id, true, here)}>
                    <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`} aria-label={`${TEXT.accept} ${p.name}`}>
                      {TEXT.accept}
                    </button>
                  </form>
                </PersonRow>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {/* communities come after launch (Figma draws this faded) */}
      <div className={attendee.faded}>
        <MaybeLink className={ui.wideButton}>{TEXT.browse}</MaybeLink>
      </div>
    </>
  );

  return (
    <Columns aside={aside}>
      <header className={hiring.pageHead}>
        <div className={hiring.pageHeadText}>
          <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
          <p className={hiring.lede}>{TEXT.lede}</p>
        </div>
        {state.boards.length > 0 && (
          <Link href={`${here}${here.includes("?") ? "&" : "?"}dialog=new`} scroll={false} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
            {TEXT.newPost}
          </Link>
        )}
      </header>
      <Tabs
        label={TEXT.tabsLabel}
        current={tab}
        tabs={[
          { key: "boards", label: TEXT.tabs.boards, href: r.community },
          // after launch
          { key: "communities", label: TEXT.tabs.communities },
          { key: "friends", label: TEXT.tabs.friends, href: `${r.community}?tab=friends` },
        ]}
      />

      {tab === "boards" ? (
        state.boards.length === 0 ? (
          <p className={ui.muted}>{TEXT.noBoards}</p>
        ) : (
          state.boards.map((b) => {
            const threads = state.threads.filter((t) => t.eventId === b.eventId).sort(byVotes);
            return (
              <section key={b.eventId} className={provider.stack} aria-label={TEXT.board(b.title)}>
                <div className={attendee.reviewCardHead}>
                  <h2 className={ui.sectionTitle}>{TEXT.board(b.title)}</h2>
                  {/* an event's board tab (C34) is a later slice */}
                  <MaybeLink className={ui.textLink}>{TEXT.openBoard}</MaybeLink>
                </div>
                {threads.length === 0 ? (
                  <p className={ui.muted}>{TEXT.noThreads}</p>
                ) : (
                  <ul className={ui.rows}>
                    {threads.map((t) => (
                      <li key={t.id}>
                        <ThreadRow thread={t} back={here} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })
        )
      ) : (
        <section className={provider.stack} aria-label={TEXT.tabs.friends}>
          <p className={ui.muted}>{TEXT.friendsLede}</p>
          {(() => {
            const threads = state.threads.filter((t) => friendNames.has(t.author.name)).sort(byVotes);
            return threads.length === 0 ? (
              <p className={ui.muted}>{TEXT.noFriendPosts}</p>
            ) : (
              <ul className={ui.rows}>
                {threads.map((t) => (
                  <li key={t.id}>
                    <ThreadRow thread={t} back={here} where={TEXT.board(boardName(t.eventId))} />
                  </li>
                ))}
              </ul>
            );
          })()}
        </section>
      )}

      {/* communities come after launch (Figma draws this faded) */}
      <section className={`${provider.stack} ${attendee.faded}`} aria-label={TEXT.yourCommunities}>
        <h2 className={ui.sectionTitle}>{TEXT.yourCommunities}</h2>
        <p className={ui.muted}>{TEXT.afterLaunch}</p>
      </section>

      {query.dialog === "new" && state.boards.length > 0 && (
        <Dialog title={TEXT.newPost} subtitle={TEXT.newSub} closeHref={here} closeLabel={TEXT.close} narrow>
          <form action={postThread} className={tables.dialogForm}>
            <label className={forms.field}>
              <span className={forms.label}>{TEXT.postIn}</span>
              <select name="board" className={forms.input} defaultValue={state.boards[0].eventId}>
                {state.boards.map((b) => (
                  <option key={b.eventId} value={b.eventId}>
                    {TEXT.board(b.title)}
                  </option>
                ))}
              </select>
            </label>
            {query.error === "board" && <p className={forms.error}>{TEXT.boardError}</p>}
            <label className={forms.field}>
              <span className={forms.label}>{TEXT.postTitle}</span>
              <input name="title" required minLength={3} maxLength={120} placeholder={TEXT.titleHint} className={forms.input} />
            </label>
            {query.error === "title" && <p className={forms.error}>{TEXT.titleError}</p>}
            <label className={forms.field}>
              <span className={forms.label}>{TEXT.body}</span>
              <textarea name="body" rows={4} maxLength={2000} placeholder={TEXT.bodyHint} className={forms.input} />
            </label>
            {/* photos need storage (EN-03); linking an event needs the event pages (C07) */}
            <div className={attendee.rowActions}>
              <MaybeLink className={ui.rowButton}>{TEXT.photo}</MaybeLink>
              <MaybeLink className={ui.rowButton}>{TEXT.linkEvent}</MaybeLink>
            </div>
            <div className={tables.dialogActions}>
              <Link href={here} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
                {TEXT.cancel}
              </Link>
              <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
                {TEXT.post}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </Columns>
  );
}

// One thread in a board's list (C12): votes, the title (opens it, C48), who and how many replies,
// and Reply. `where` names the board on the Friends tab.
function ThreadRow({ thread: t, back, where }: { thread: ForumThread; back: string; where?: string }) {
  // attendees go by first name in the list; organisers and vendors by their business name
  const who = t.author.role === "Attendee" ? t.author.name.split(" ")[0] : t.author.name;
  return (
    <div className={`${provider.bigRow} ${attendee.threadRow}`}>
      <ForumVotes threadId={t.id} count={t.upvotes} voted={t.voted} back={back} label={t.title} />
      <span className={ui.rowText}>
        <Link href={routes.attendeeArea.thread(t.id)} className={`${people.threadTitle} ${attendee.nameLink}`}>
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
