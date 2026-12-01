import type { Metadata } from "next";
import Link from "next/link";
import Chip from "@/components/portal/Chip";
import PageHeader from "@/components/portal/PageHeader";
import Tabs from "@/components/portal/Tabs";
import forms from "@/components/portal/forms.module.css";
import styles from "@/components/portal/admin/Admin.module.css";
import { Facts, NoBackend, SoonButton, WriteError } from "@/components/portal/admin/AdminBits";
import { formatAge } from "@/components/portal/admin/adminText";
import { requireRole } from "@/lib/auth/session";
import type { SupportChat } from "@/lib/data/admin-types";
import { filterChats, getAdminData, lastAt } from "@/lib/data/admin";
import { formatWhen } from "@/lib/format";
import { routes } from "@/lib/routes";
import { markChat, sendReply } from "../actions";

export const metadata: Metadata = { title: "Support inbox" };

const TABS = ["open", "waiting", "solved"] as const;

type Props = { searchParams: Promise<{ tab?: string; c?: string; error?: string }> };

// The support inbox (wireframe A30; A31 is the same page after a reply): every "Message Tezera
// support" chat from every account, any admin can answer. ?c= opens a chat; ?tab= open, waiting
// (on them) or solved.
export default async function SupportInboxPage({ searchParams }: Props) {
  const session = await requireRole("admin");
  const params = await searchParams;
  const data = await getAdminData(session);
  const now = new Date();

  const header = <PageHeader title="Support inbox" description="Every “Message Tezera support” chat from every account. Any admin can answer." />;
  if (!data) {
    return (
      <>
        {header}
        <NoBackend />
      </>
    );
  }

  const opened = data.chats.find((c) => c.id === params.c);
  // the open chat's tab wins, so a reply that moves it to "Waiting" keeps it on screen
  const tab = opened ? opened.status : (TABS.find((t) => t === params.tab) ?? "open");
  const list = filterChats(data.chats, tab);
  const chat = opened ?? list[0];
  const counts = Object.fromEntries(TABS.map((t) => [t, filterChats(data.chats, t).length])) as Record<(typeof TABS)[number], number>;

  return (
    <>
      {header}
      <WriteError error={params.error} />

      <Tabs
        label="Chat status"
        current={tab}
        tabs={[
          { key: "open", label: `Open · ${counts.open}`, href: `${routes.adminSupport}?tab=open` },
          { key: "waiting", label: `Waiting on them · ${counts.waiting}`, href: `${routes.adminSupport}?tab=waiting` },
          { key: "solved", label: `Solved · ${counts.solved}`, href: `${routes.adminSupport}?tab=solved` },
        ]}
      />

      <div className={styles.inbox}>
        <nav className={`${styles.card} ${styles.tiles}`} aria-label="Chats">
          {list.map((c) => (
            <Link key={c.id} href={routes.adminSupportChat(c.id)} className={styles.chatItem} aria-current={c.id === chat?.id ? "true" : undefined} scroll={false}>
              <span className={styles.chatTop}>
                <span className={styles.name}>{c.name}</span>
                <span className={styles.sub}>{formatAge(lastAt(c), now)}</span>
              </span>
              <span className={styles.sub}>{c.meta}</span>
              <span className={styles.preview}>{c.messages[c.messages.length - 1]?.text}</span>
              <span className={styles.sub}>{assigneeText(c)}</span>
            </Link>
          ))}
          {list.length === 0 && <p className={styles.cardText}>No chats here.</p>}
        </nav>

        {chat ? (
          <>
            <section className={styles.card} aria-label={`Chat with ${chat.name}`}>
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>
                  {chat.name}
                  <span className={styles.sub}>{chat.headline}</span>
                </h2>
                <div className={styles.actions}>
                  <form action={markChat}>
                    <input type="hidden" name="id" value={chat.id} />
                    <input type="hidden" name="status" value={chat.status === "solved" ? "open" : "solved"} />
                    <button type="submit" className={styles.button}>
                      {chat.status === "solved" ? "Reopen" : "Mark solved"}
                    </button>
                  </form>
                  <SoonButton>Pass to an admin</SoonButton>
                </div>
              </div>

              <div className={styles.thread}>
                {chat.messages.map((m, i) => (
                  <p key={i} className={`${styles.bubble} ${m.from === "admin" ? styles.mine : ""}`}>
                    {m.text}
                    <span className={styles.bubbleBy}>{`${m.author} · ${formatWhen(m.at, now)}`}</span>
                  </p>
                ))}
              </div>

              {chat.status !== "solved" && (
                <form action={sendReply} className={styles.composer}>
                  <input type="hidden" name="id" value={chat.id} />
                  <label htmlFor="reply" className={forms.label}>
                    Reply
                  </label>
                  <textarea id="reply" name="message" className={forms.input} placeholder="Write a reply…" maxLength={2000} required />
                  <div className={styles.dialogButtons}>
                    <button type="submit" className={`${styles.button} ${styles.primary}`}>
                      Send
                    </button>
                  </div>
                </form>
              )}
            </section>

            <aside className={`${styles.card} ${styles.inboxAside}`}>
              <h2 className={styles.cardTitle}>{`About ${chat.name}`}</h2>
              <Facts items={chat.about} />
              {chat.links.length > 0 && (
                <>
                  <h3 className={styles.cardTitle}>Linked</h3>
                  <div className={styles.tiles}>
                    {chat.links.map((l) => (
                      <Link key={l.href} href={l.href} className={styles.tile}>
                        <span>
                          <Chip tone="neutral">{l.label}</Chip>
                          <span className={styles.name}>{l.title}</span>
                          <span className={styles.sub}>{l.detail}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </>
              )}
              <SoonButton>Open a dispute</SoonButton>
            </aside>
          </>
        ) : (
          <section className={styles.card}>
            <p className={styles.cardText}>Pick a chat to read it.</p>
          </section>
        )}
      </div>
    </>
  );
}

// who's on it: "Picked up by you", "Ishara", "Not answered"
function assigneeText(c: SupportChat) {
  if (c.status === "waiting") return "Waiting on them";
  if (c.status === "solved") return "Solved";
  if (!c.assignee) return "Not answered";
  return c.assignee === "me" ? "Picked up by you" : c.assignee;
}
