import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import PersonRow, { mutual } from "@/components/portal/attendee/PersonRow";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import people from "@/components/portal/people/People.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { myEventsTab } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { Audience, Person } from "@/lib/data/attendee-types";
import { formatCount } from "@/lib/format";
import { routes } from "@/lib/routes";
import { saveWhoCanSee } from "../profile/actions";
import { addFriend, answerRequest } from "./actions";

export const metadata: Metadata = { title: "Friends" };

const TEXT = {
  title: "Friends",
  counts: (friends: string, requests: number) => `${friends} friends · ${requests} ${requests === 1 ? "request" : "requests"}`,
  find: "Find people · search by name or @handle",
  results: (q: string) => `People matching “${q}”`,
  noResults: "Nobody matches. Try their @handle.",
  clear: "Clear search",
  requests: "Requests",
  accept: "Accept",
  decline: "Decline",
  going: "Friends going to your events",
  goingTo: (title: string) => `Going to ${title}`,
  noneGoing: "None of your friends are going to your events yet.",
  message: "Message",
  add: "Add",
  requested: "Requested",
  friend: "Friend",
  asksYou: "Wants to be your friend",
  blocked: (name: string) => `You blocked ${name}. Unblock them in Settings.`,
  // side panels
  shareTitle: "Share my Going status",
  shareText: { everyone: "Your Going status is visible to everyone.", friends: "Your Going status is visible to friends.", "only-me": "Only you see your Going status." },
  audience: { "only-me": "Only me", friends: "Friends", everyone: "Everyone" },
  mayKnow: "People you may know",
  noSuggestions: "No suggestions right now.",
  followTitle: "Follow attendees",
  followText: ["You can also follow people without being friends.", "You see what they share with everyone."],
  emptyTitle: "Friends aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

type Query = { q?: string; blocked?: string };

// Friends (Figma C13): find people, answer requests, and message friends going to your events. On
// the right: who sees your Going status, people you may know, and a note on following.
export default async function FriendsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const query = await searchParams;
  const r = routes.attendeeArea;
  const now = new Date();

  // people the attendee blocked don't show anywhere here (Settings lists them, C68)
  const blockedIds = new Set(state.blocked.map((b) => b.id));
  const everyone = state.people.filter((p) => !blockedIds.has(p.id));
  const requests = everyone.filter((p) => p.relation === "request");
  const suggested = everyone.filter((p) => p.relation === "suggested" || (p.relation === "sent" && p.reason));
  // friends going to an upcoming event the attendee is going to, with the first such event
  const mine = new Set(state.events.filter((e) => e.status === "going" && myEventsTab(e, now) === "upcoming").map((e) => e.id));
  const going = everyone.flatMap((p) => {
    const event = p.relation === "friend" ? p.going.find((g) => mine.has(g.eventId)) : undefined;
    return event ? [{ person: p, event }] : [];
  });

  const words = (query.q ?? "").trim().toLowerCase().replace(/^@/, "");
  const found = words ? everyone.filter((p) => p.name.toLowerCase().includes(words) || p.handle.toLowerCase().includes(words)) : [];
  const justBlocked = query.blocked ? state.blocked.find((b) => b.id === query.blocked) : undefined;
  const here = words ? `${r.friends}?q=${encodeURIComponent(query.q ?? "")}` : r.friends;

  const aside = (
    <>
      <Panel title={TEXT.shareTitle}>
        <p className={provider.foot}>{TEXT.shareText[state.privacy.going]}</p>
        {/* each pill saves on its own, like Settings' language pills */}
        <form action={saveWhoCanSee.bind(null, here)} className={`${attendee.choicePills} ${attendee.onPanel}`}>
          {(["only-me", "friends", "everyone"] as const satisfies readonly Audience[]).map((a) => (
            <button
              key={a}
              type="submit"
              name="going"
              value={a}
              aria-pressed={state.privacy.going === a}
              className={`${attendee.choicePill} ${state.privacy.going === a ? attendee.choicePillOn : ""}`}
            >
              {TEXT.audience[a]}
            </button>
          ))}
        </form>
      </Panel>
      <Panel title={TEXT.mayKnow}>
        {suggested.length === 0 ? (
          <p className={provider.foot}>{TEXT.noSuggestions}</p>
        ) : (
          <ul className={ui.rows}>
            {suggested.map((p) => (
              <li key={p.id}>
                <PersonRow person={p} detail={p.reason || mutual(p.mutualFriends)} white>
                  <PersonButtons person={p} from={here} />
                </PersonRow>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={TEXT.followTitle}>
        {TEXT.followText.map((line) => (
          <p key={line} className={provider.foot}>
            {line}
          </p>
        ))}
      </Panel>
    </>
  );

  return (
    <Columns aside={aside}>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.counts(formatCount(state.profile.friendsCount), requests.length)}</p>
      </header>
      {justBlocked && <p className={people.notice}>{TEXT.blocked(justBlocked.name)}</p>}

      {/* a plain GET form: ?q= finds people by name or @handle */}
      <form action={r.friends} role="search">
        <input type="search" name="q" defaultValue={query.q ?? ""} placeholder={TEXT.find} aria-label={TEXT.find} className={forms.input} />
      </form>

      {words ? (
        <section className={provider.stack} aria-label={TEXT.results(query.q ?? "")}>
          <h2 className={ui.sectionTitle}>{TEXT.results(query.q ?? "")}</h2>
          {found.length === 0 ? (
            <p className={ui.muted}>{TEXT.noResults}</p>
          ) : (
            <ul className={ui.rows}>
              {found.map((p) => (
                <li key={p.id}>
                  <PersonRow person={p} detail={`@${p.handle} · ${p.relation === "friend" ? TEXT.friend : p.relation === "request" ? TEXT.asksYou : mutual(p.mutualFriends)}`}>
                    <PersonButtons person={p} from={here} />
                  </PersonRow>
                </li>
              ))}
            </ul>
          )}
          <Link href={r.friends} className={ui.textLink}>
            {TEXT.clear}
          </Link>
        </section>
      ) : (
        <>
          {requests.length > 0 && (
            <section className={provider.stack} aria-label={TEXT.requests}>
              <h2 className={ui.sectionTitle}>{TEXT.requests}</h2>
              <ul className={ui.rows}>
                {requests.map((p) => (
                  <li key={p.id}>
                    <PersonRow person={p} detail={mutual(p.mutualFriends)}>
                      <PersonButtons person={p} from={here} />
                    </PersonRow>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className={provider.stack} aria-label={TEXT.going}>
            <h2 className={ui.sectionTitle}>{TEXT.going}</h2>
            {going.length === 0 ? (
              <p className={ui.muted}>{TEXT.noneGoing}</p>
            ) : (
              <ul className={ui.rows}>
                {going.map(({ person, event }) => (
                  <li key={person.id}>
                    <PersonRow person={person} detail={TEXT.goingTo(event.title)}>
                      <PersonButtons person={person} from={here} />
                    </PersonRow>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </Columns>
  );
}

// The buttons for how someone stands with the attendee: Message a friend, Accept or Decline a
// request, Add a stranger, or "Requested" while waiting.
function PersonButtons({ person: p, from }: { person: Person; from: string }) {
  if (p.relation === "friend") {
    return (
      <Link href={`${routes.attendeeArea.messages}?to=${encodeURIComponent(p.id)}`} className={ui.rowButton}>
        {TEXT.message}
      </Link>
    );
  }
  if (p.relation === "request") {
    return (
      <>
        <form action={answerRequest.bind(null, p.id, true, from)}>
          <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`} aria-label={`${TEXT.accept} ${p.name}`}>
            {TEXT.accept}
          </button>
        </form>
        <form action={answerRequest.bind(null, p.id, false, from)}>
          <button type="submit" className={ui.rowButton} aria-label={`${TEXT.decline} ${p.name}`}>
            {TEXT.decline}
          </button>
        </form>
      </>
    );
  }
  if (p.relation === "sent") return <span className={hiring.sub}>{TEXT.requested}</span>;
  return (
    <form action={addFriend.bind(null, p.id, from)}>
      <button type="submit" className={ui.rowButton} aria-label={`${TEXT.add} ${p.name}`}>
        {TEXT.add}
      </button>
    </form>
  );
}
