import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import shell from "@/components/portal/PortalShell.module.css";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import { requireRole } from "@/lib/auth/session";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Help and support" };

const TEXT = {
  back: "‹ Back",
  title: "Help and support",
  lede: "Answers to common questions, or message the Tezera team",
  search: "Search help",
  searchHint: "Search help, like “tickets” or “privacy”",
  noMatch: (q: string) => `Nothing matches “${q}”. Try another word, or message support.`,
  showAll: "Show all questions",
  contactTitle: "Contact us",
  contactText: "We reply by email within 2 working days.",
  message: "Message support",
  suggest: "Suggest a feature or community",
} as const;

// The common questions (C60). They live here until there's a help centre to load them from.
const QUESTIONS: [string, string][] = [
  ["Where do I buy tickets?", "Tezera links to the organiser’s ticket page. We don’t sell tickets."],
  ["Who can see that I’m going?", "Only you, by default. Change it per event or in Settings."],
  ["Why can’t I review an event?", "You need to mark Going before it starts. Reviews close 14 days after."],
  ["An event was cancelled. How do I get a refund?", "Refunds come from the organiser’s ticket seller."],
];

type Props = { searchParams: Promise<{ q?: string }> };

// Help and support (Figma C60): a search over the common questions, the answers, and how to reach
// the team. The search is a plain form (?q=), so it works without JavaScript. Messaging support
// and suggestions need the backend (EN-03), so those buttons wait for it.
export default async function HelpPage({ searchParams }: Props) {
  await requireRole("attendee");
  const q = ((await searchParams).q ?? "").trim();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = words.length === 0 ? QUESTIONS : QUESTIONS.filter(([question, answer]) => words.every((w) => `${question} ${answer}`.toLowerCase().includes(w)));

  return (
    <Columns
      aside={
        <Panel title={TEXT.contactTitle}>
          <p className={styles.foot}>{TEXT.contactText}</p>
          <MaybeLink className={ui.wideButton}>{TEXT.message}</MaybeLink>
          <MaybeLink className={ui.textLink}>{TEXT.suggest}</MaybeLink>
        </Panel>
      }
    >
      <Link href={routes.attendeeArea.settings} className={ui.textLink}>
        {TEXT.back}
      </Link>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.lede}</p>
      </header>
      <form role="search" action={routes.attendeeArea.help}>
        <label>
          <span className={shell.srOnly}>{TEXT.search}</span>
          <input type="search" name="q" defaultValue={q} placeholder={TEXT.searchHint} className={forms.input} />
        </label>
      </form>
      {shown.length === 0 ? (
        <p className={ui.muted}>
          {TEXT.noMatch(q)}{" "}
          <Link href={routes.attendeeArea.help} className={ui.textLink}>
            {TEXT.showAll}
          </Link>
        </p>
      ) : (
        <ul className={ui.rows}>
          {shown.map(([question, answer]) => (
            <li key={question} className={attendee.faq}>
              <h2 className={ui.rowTitle}>{question}</h2>
              <p className={styles.foot}>{answer}</p>
            </li>
          ))}
        </ul>
      )}
    </Columns>
  );
}
