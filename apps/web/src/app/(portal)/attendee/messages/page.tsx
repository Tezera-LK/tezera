import type { Metadata } from "next";
import Link from "next/link";
import MaybeLink from "@/components/portal/MaybeLink";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import ReportDialog from "@/components/portal/attendee/ReportDialog";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import AttachPicker from "@/components/portal/people/AttachPicker";
import styles from "@/components/portal/people/People.module.css";
import shell from "@/components/portal/PortalShell.module.css";
import Choice from "@/components/portal/provider/Choice";
import provider from "@/components/portal/provider/Provider.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { MUTE_HOURS, myEventsTab } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState, markConversationRead } from "@/lib/data/attendee";
import type { AttendeeState, ChatMessage, Conversation } from "@/lib/data/attendee-types";
import { daysFrom, formatDayMonth, formatTime, formatWhen, newestFirst } from "@/lib/format";
import { day } from "@/lib/provider";
import { routes } from "@/lib/routes";
import { blockFromChat, inviteFriends, leaveChat, muteChat, sendAttendeeMessage } from "./actions";

export const metadata: Metadata = { title: "Messages" };

const TEXT = {
  title: "Messages",
  lede: "Friends, event group chats and organisers",
  tabsLabel: "Chat types",
  tabs: { all: "All", friends: "Friends", groups: "Groups", organisers: "Organisers" },
  none: "No chats yet. Message a friend from Friends, or mark Going to join an event’s group chat.",
  noneHere: "No chats of this type.",
  pick: "Pick a chat to read it.",
  groupName: (name: string) => `${name} · group`,
  groupTitle: (name: string) => `${name} · group chat`,
  members: (n: number, detail: string) => `${n} members · ${detail}`,
  organiser: (detail: string) => `Organiser · ${detail}`,
  friendGoing: (title: string) => `Friend · going to ${title}`,
  friend: "Friend",
  you: "You",
  sentPhoto: "Sent a photo",
  sentFile: "Sent a file",
  sharedEvent: "Shared an event",
  sharedEventSub: (date: string) => `Shared event · ${date}`,
  unread: (n: number) => `${n} unread`,
  today: "Today",
  newChat: "Say hello. Your first message starts the chat.",
  qaNote: "For questions others might have too, the event Q&A is faster.",
  attach: "Attach a file",
  write: "Write a message…",
  label: "Your message",
  send: "Send",
  invite: "Invite friends",
  more: "Chat options",
  viewProfile: "View profile",
  block: "Block",
  report: "Report",
  muted: (time: string) => `Muted until ${time}.`,
  unmute: "Unmute",
  reported: "Reported. An admin is looking at this chat.",
  blocked: (name: string) => `You blocked ${name}. Unblock them in Settings to message again.`,
  invited: (n: number) => `Invites sent to ${n} ${n === 1 ? "friend" : "friends"}.`,
  left: "You left the group chat. You’re still marked Going.",
  whoCanMessage: ["Who can message you is set in ", "Settings", ". Default: friends only."],
  // dialogs
  close: "Close",
  cancel: "Cancel",
  attachTitle: "Send a photo or file",
  attachSub: (name: string) => `To ${name}`,
  inviteSub: "They get a link to the event. They join the chat once they mark Going.",
  searchFriends: "Search friends",
  noFriends: "All your friends are already going.",
  noFriendMatch: "No friends match.",
  notGoing: "Not going yet",
  interested: "Interested",
  alreadyInvited: "Invited",
  pickError: "Pick at least one friend.",
  sendInvites: "Send invites",
  membersRow: (n: number) => `Members (${n})`,
  friendsFirst: "Friends first",
  mute: `Mute for ${MUTE_HOURS} hours`,
  reportChat: "Report the chat or a message",
  leave: "Leave group chat",
  stayGoing: "You stay marked Going",
  blockTitle: (name: string) => `Block ${name}?`,
  blockText: "They can’t message you, see your profile or find you in search. They aren’t told.",
  blockFriend: "You also stop being friends.",
  emptyTitle: "Messages aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

type TabKey = keyof typeof TEXT.tabs;
const KIND_OF: Record<Exclude<TabKey, "all">, Conversation["kind"]> = { friends: "friend", groups: "group", organisers: "organiser" };

type Query = { c?: string; to?: string; tab?: string; dialog?: string; error?: string; invited?: string; left?: string; find?: string };

// newest chat first, by its last message
const byLatest = (a: Conversation, b: Conversation) => newestFirst(a.messages.at(-1)?.at, b.messages.at(-1)?.at);

// The attendee's Messages (Figma C14, C52, C53): chats on the left with All, Friends, Groups and
// Organisers tabs, the open one on the right. ?to=<friend> opens or starts a chat with them.
// Invite friends (C54) and the group chat menu (C55), Block (C59), Report (C58) and Attach are
// dialogs (?dialog=).
export default async function AttendeeMessagesPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const query = await searchParams;
  const r = routes.attendeeArea;
  const now = new Date();

  const tab: TabKey = query.tab && query.tab in KIND_OF ? (query.tab as TabKey) : "all";
  const blocked = new Set(state.blocked.map((b) => b.id));
  const all = [...state.conversations].sort(byLatest);
  const shown = tab === "all" ? all : all.filter((c) => c.kind === KIND_OF[tab as Exclude<TabKey, "all">]);

  // the open chat: ?c=, a friend from ?to= (a new chat until the first message), or the newest one
  let current: Conversation | null = null;
  let key = "";
  if (query.c) current = state.conversations.find((c) => c.id === query.c) ?? null;
  else if (query.to) {
    const friend = state.people.find((p) => p.id === query.to && p.relation === "friend" && !blocked.has(p.id));
    if (friend) {
      current = state.conversations.find((c) => c.kind === "friend" && c.withId === friend.id) ?? {
        id: `new:${friend.id}`,
        kind: "friend",
        name: friend.name,
        verified: false,
        withId: friend.id,
        detail: "",
        unread: 0,
        messages: [],
      };
    }
  } else current = shown[0] ?? null;
  if (current) key = current.id;
  const isNew = key.startsWith("new:");
  // opening a chat reads it
  if (current && current.unread > 0) await markConversationRead(session, current.id);

  const tabPart = tab === "all" ? "" : `tab=${tab}&`;
  const chatHref = (id: string) => `${r.messages}?${tabPart}c=${encodeURIComponent(id)}`;
  const base = current ? chatHref(key) : r.messages;
  const dialogHref = (d: string) => `${base}&dialog=${d}`;
  const isBlocked = current?.kind === "friend" && blocked.has(current.withId);
  const muted = current?.mutedUntil && new Date(current.mutedUntil) > now ? current.mutedUntil : null;

  return (
    <>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.lede}</p>
      </header>
      {query.left === "1" && <p className={styles.notice}>{TEXT.left}</p>}
      <div className={styles.messages}>
        <div className={styles.listColumn}>
          <Tabs
            label={TEXT.tabsLabel}
            current={tab}
            tabs={(Object.keys(TEXT.tabs) as TabKey[]).map((k) => ({ key: k, label: TEXT.tabs[k], href: k === "all" ? r.messages : `${r.messages}?tab=${k}` }))}
          />
          {shown.length === 0 ? (
            <p className={ui.muted}>{all.length === 0 ? TEXT.none : TEXT.noneHere}</p>
          ) : (
            <ul className={styles.conversations}>
              {shown.map((c) => {
                const last = c.messages.at(-1);
                return (
                  <li key={c.id}>
                    <Link href={chatHref(c.id)} className={`${styles.conversation} ${c.id === current?.id ? styles.conversationOpen : ""}`}>
                      <Thumb size={36} shape={c.kind === "group" ? "square" : "round"} />
                      <span className={ui.rowText}>
                        <span className={ui.rowTitle}>{listName(c)}</span>
                        <span className={styles.small}>{last ? preview(c, last) : ""}</span>
                      </span>
                      {c.unread > 0 && c.id !== current?.id ? (
                        <span className={styles.unread} aria-label={TEXT.unread(c.unread)}>
                          {c.unread}
                        </span>
                      ) : (
                        last && <span className={styles.small}>{formatWhen(last.at, now, true)}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {current ? (
          <section className={styles.chat} aria-label={chatTitle(current)}>
            <div className={styles.chatHead}>
              <Thumb size={40} shape={current.kind === "group" ? "square" : "round"} />
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{chatTitle(current)}</span>
                <span className={styles.small}>{chatDetail(state, current, now)}</span>
              </span>
              <span className={styles.chatButtons}>
                {current.kind === "group" && (
                  <>
                    <Link href={dialogHref("invite")} scroll={false} className={ui.rowButton}>
                      {TEXT.invite}
                    </Link>
                    <Link href={dialogHref("menu")} scroll={false} className={ui.rowButton} aria-label={TEXT.more}>
                      ⋯
                    </Link>
                  </>
                )}
                {current.kind === "friend" && (
                  <Link href={r.friend(current.withId)} className={ui.rowButton}>
                    {TEXT.viewProfile}
                  </Link>
                )}
                {current.kind === "organiser" && (
                  <Link href={r.organiser(current.withId)} className={ui.rowButton}>
                    {TEXT.viewProfile}
                  </Link>
                )}
                {current.kind === "friend" && !isBlocked && !isNew && (
                  <Link href={dialogHref("block")} scroll={false} className={ui.rowButton}>
                    {TEXT.block}
                  </Link>
                )}
                {current.kind !== "group" && !current.reported && !isNew && (
                  <Link href={dialogHref("report")} scroll={false} className={ui.rowButton}>
                    {TEXT.report}
                  </Link>
                )}
              </span>
            </div>
            {query.invited && Number(query.invited) > 0 && <p className={styles.notice}>{TEXT.invited(Number(query.invited))}</p>}
            {muted && (
              <form action={muteChat.bind(null, current.id, false)} className={`${styles.notice} ${attendee.eventRow}`}>
                <span>{TEXT.muted(formatTime(muted))}</span>
                <button type="submit" className={ui.rowButton}>
                  {TEXT.unmute}
                </button>
              </form>
            )}
            {current.reported && <p className={styles.notice}>{TEXT.reported}</p>}
            <ol className={styles.bubbles} aria-label={chatTitle(current)}>
              {current.messages.length === 0 && <li className={styles.day}>{TEXT.newChat}</li>}
              {current.messages.map((m, i) => {
                const prev = current.messages[i - 1];
                const newDay = !prev || daysFrom(new Date(prev.at), m.at) !== 0;
                return (
                  <li key={m.id} className={styles.bubbleItem}>
                    {newDay && <p className={styles.day}>{daysFrom(now, m.at) === 0 ? TEXT.today : formatDayMonth(m.at)}</p>}
                    <Bubble conversation={current} message={m} />
                  </li>
                );
              })}
              {current.kind === "organiser" && <li className={styles.day}>{TEXT.qaNote}</li>}
            </ol>
            {isBlocked ? (
              <p className={styles.notice}>
                <Link href={r.blocked} className={ui.textLink}>
                  {TEXT.blocked(current.name)}
                </Link>
              </p>
            ) : (
              <form action={sendAttendeeMessage.bind(null, key)} className={styles.compose}>
                {!isNew && (
                  <Link href={dialogHref("attach")} scroll={false} className={styles.plus} aria-label={TEXT.attach}>
                    +
                  </Link>
                )}
                <label className={shell.srOnly} htmlFor="message-text">
                  {TEXT.label}
                </label>
                <input id="message-text" name="text" required maxLength={2000} autoComplete="off" placeholder={TEXT.write} className={forms.input} />
                <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary} ${styles.send}`}>
                  {TEXT.send}
                </button>
              </form>
            )}
          </section>
        ) : (
          <p className={`${styles.chat} ${ui.muted}`}>{TEXT.pick}</p>
        )}
      </div>
      {current?.kind === "friend" && (
        <p className={provider.foot}>
          {TEXT.whoCanMessage[0]}
          <Link href={`${r.settings}#privacy`} className={ui.textLink}>
            {TEXT.whoCanMessage[1]}
          </Link>
          {TEXT.whoCanMessage[2]}
        </p>
      )}

      {current && !isNew && query.dialog === "attach" && !isBlocked && (
        <Dialog title={TEXT.attachTitle} subtitle={TEXT.attachSub(chatTitle(current))} closeHref={base} closeLabel={TEXT.close} narrow>
          <AttachPicker action={sendAttendeeMessage.bind(null, key)} closeHref={base} />
        </Dialog>
      )}
      {current?.kind === "group" && query.dialog === "invite" && <InviteDialog state={state} chat={current} base={base} find={query.find} error={query.error} />}
      {current?.kind === "group" && query.dialog === "menu" && (
        <Dialog title={chatTitle(current)} closeHref={base} closeLabel={TEXT.close} narrow>
          <ul className={ui.rows}>
            <li>
              {/* the members list is a later slice */}
              <MaybeLink className={`${hiring.whiteRow} ${attendee.menuRow}`}>
                <span className={ui.rowText}>
                  <span className={ui.rowTitle}>{TEXT.membersRow(current.members ?? 0)}</span>
                  <span className={hiring.sub}>{TEXT.friendsFirst}</span>
                </span>
              </MaybeLink>
            </li>
            <li>
              <form action={muteChat.bind(null, current.id, !muted)}>
                <button type="submit" className={`${hiring.whiteRow} ${attendee.menuRow}`}>
                  <span className={ui.rowText}>
                    <span className={ui.rowTitle}>{muted ? TEXT.unmute : TEXT.mute}</span>
                    {muted && <span className={hiring.sub}>{TEXT.muted(formatTime(muted))}</span>}
                  </span>
                </button>
              </form>
            </li>
            {!current.reported && (
              <li>
                <Link href={dialogHref("report")} scroll={false} className={`${hiring.whiteRow} ${attendee.menuRow}`}>
                  <span className={ui.rowTitle}>{TEXT.reportChat}</span>
                </Link>
              </li>
            )}
            <li>
              <form action={leaveChat.bind(null, current.id)}>
                <button type="submit" className={`${hiring.whiteRow} ${attendee.menuRow}`}>
                  <span className={ui.rowText}>
                    <span className={ui.rowTitle}>{TEXT.leave}</span>
                    <span className={hiring.sub}>{TEXT.stayGoing}</span>
                  </span>
                </button>
              </form>
            </li>
          </ul>
        </Dialog>
      )}
      {current?.kind === "friend" && !isNew && !isBlocked && query.dialog === "block" && (
        <Dialog title={TEXT.blockTitle(current.name)} closeHref={base} closeLabel={TEXT.close} narrow>
          <p className={tables.panelText}>{TEXT.blockText}</p>
          <p className={tables.panelText}>{TEXT.blockFriend}</p>
          <form action={blockFromChat.bind(null, current.withId, current.id)} className={tables.dialogActions}>
            <Link href={base} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
              {TEXT.cancel}
            </Link>
            <button type="submit" className={`${forms.bigButton} ${forms.bigButtonDanger}`}>
              {TEXT.block}
            </button>
          </form>
        </Dialog>
      )}
      {current && !isNew && !current.reported && query.dialog === "report" && (
        <ReportDialog
          subject={{
            what: current.kind === "group" ? TEXT.groupTitle(current.name) : current.name,
            personId: current.kind === "friend" ? current.withId : undefined,
            conversationId: current.id,
          }}
          here={dialogHref("report")}
          closeHref={base}
          kind={current.kind === "group" ? "message" : "user"}
          canBlock={current.kind === "friend" && !isBlocked}
          error={query.error}
        />
      )}
    </>
  );
}

// The name in the list: "Colombo Music Fest · group", "Islander Events Lanka ✓", "Sanduni Fernando"
function listName(c: Conversation): string {
  if (c.kind === "group") return TEXT.groupName(c.name);
  return c.verified ? `${c.name} ✓` : c.name;
}

// The name over the open chat: "Colombo Music Fest · group chat"
function chatTitle(c: Conversation): string {
  return c.kind === "group" ? TEXT.groupTitle(c.name) : listName(c);
}

// The grey line under the open chat's name (C14, C52, C53).
function chatDetail(state: AttendeeState, c: Conversation, now: Date): string {
  if (c.kind === "group") return TEXT.members(c.members ?? 0, c.detail);
  if (c.kind === "organiser") return TEXT.organiser(c.detail);
  // a friend: the next event they're going to that the attendee is going to as well, if any
  const friend = state.people.find((p) => p.id === c.withId);
  const mine = new Set(state.events.filter((e) => e.status === "going" && myEventsTab(e, now) === "upcoming").map((e) => e.id));
  const together = friend?.going.find((g) => mine.has(g.eventId));
  return together ? TEXT.friendGoing(together.title) : TEXT.friend;
}

// The last message under a chat's name in the list (C14).
function preview(c: Conversation, m: ChatMessage): string {
  const body = m.text || (m.event ? TEXT.sharedEvent : m.file ? (m.file.label === "Photo" ? TEXT.sentPhoto : TEXT.sentFile) : "");
  if (m.from === null) return `${TEXT.you}: ${body}`;
  if (c.kind === "group") return `${m.from}: ${body}`;
  if (c.kind === "organiser") return TEXT.organiser(body);
  return body;
}

// One message: theirs on the left (with who sent it in a group), yours on the right, an organiser's
// announcement as a yellow bar, and shared files and events as small cards.
function Bubble({ conversation: c, message: m }: { conversation: Conversation; message: ChatMessage }) {
  const who = m.from ?? TEXT.you;
  if (m.announcement) {
    return (
      <p className={attendee.announcement}>
        <span className={provider.dot} aria-hidden="true" />
        <span className={ui.rowTitle}>{`${m.from}: ${m.text}`}</span>
        <span className={shell.srOnly}>{`, ${formatTime(m.at)}`}</span>
      </p>
    );
  }
  return (
    <div className={`${styles.bubble} ${m.from === null ? styles.mine : ""}`}>
      {c.kind === "group" && m.from !== null && <span className={ui.rowTitle}>{m.from}</span>}
      {m.text && <span>{m.text}</span>}
      {m.file && (
        <span className={styles.file}>
          <span className={styles.attachIcon} aria-hidden="true" />
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{m.file.name}</span>
            <span className={styles.small}>{m.file.label}</span>
          </span>
        </span>
      )}
      {m.event && (
        <span className={styles.file}>
          <Thumb size={40} radius={8} />
          <span className={ui.rowText}>
            <Link href={routes.attendeeArea.event(m.event.eventId)} className={`${ui.rowTitle} ${attendee.nameLink}`}>
              {m.event.title}
            </Link>
            <span className={styles.small}>{TEXT.sharedEventSub(day(m.event.date))}</span>
          </span>
        </span>
      )}
      <span className={shell.srOnly}>{`${who}, ${formatTime(m.at)}`}</span>
    </div>
  );
}

// Invite friends to an event's group chat (Figma C54): friends not going yet, with a search box.
// They get a link to the event and join once they mark Going.
function InviteDialog({ state, chat, base, find, error }: { state: AttendeeState; chat: Conversation; base: string; find?: string; error?: string }) {
  const blocked = new Set(state.blocked.map((b) => b.id));
  const candidates = state.people.filter((p) => p.relation === "friend" && !blocked.has(p.id) && !p.going.some((g) => g.eventId === chat.withId));
  const words = (find ?? "").trim().toLowerCase();
  const shown = words ? candidates.filter((p) => p.name.toLowerCase().includes(words) || p.handle.toLowerCase().includes(words)) : candidates;
  const invited = new Set(chat.invited ?? []);
  // the search box keeps the chat and the dialog open: the same address plus ?find=
  const params = new URLSearchParams(base.split("?")[1]);

  return (
    <Dialog title={TEXT.invite} subtitle={TEXT.inviteSub} closeHref={base} closeLabel={TEXT.close} narrow>
      <form action={routes.attendeeArea.messages} role="search">
        {[...params.entries()].map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <input type="hidden" name="dialog" value="invite" />
        <input type="search" name="find" defaultValue={find ?? ""} placeholder={TEXT.searchFriends} aria-label={TEXT.searchFriends} className={forms.input} />
      </form>
      <form action={inviteFriends.bind(null, chat.id)} className={tables.dialogForm}>
        {candidates.length === 0 ? (
          <p className={ui.muted}>{TEXT.noFriends}</p>
        ) : shown.length === 0 ? (
          <p className={ui.muted}>{TEXT.noFriendMatch}</p>
        ) : (
          <fieldset className={hiring.plainFieldset}>
            <legend className={shell.srOnly}>{TEXT.invite}</legend>
            {shown.map((p) => (
              <Choice
                key={p.id}
                type="checkbox"
                name="friend"
                value={p.id}
                title={p.name}
                hint={invited.has(p.id) ? TEXT.alreadyInvited : p.interested.includes(chat.withId) ? TEXT.interested : TEXT.notGoing}
              />
            ))}
          </fieldset>
        )}
        {error === "pick" && <p className={forms.error}>{TEXT.pickError}</p>}
        <div className={tables.dialogActions}>
          <Link href={base} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.cancel}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`} disabled={shown.length === 0}>
            {TEXT.sendInvites}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
