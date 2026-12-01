import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import { DISTRICTS } from "@/lib/districts";
import { routes } from "@/lib/routes";
import { addInterest, addTypedInterest, dropInterest, saveDistricts } from "./actions";

export const metadata: Metadata = { title: "Your interests" };

const TEXT = {
  title: "Your interests",
  lede: "They shape your feed. Add, remove or search tags any time.",
  search: "Search tags, like “jazz”, “cricket” or “craft beer”",
  add: "Add",
  following: "Following",
  noInterests: "No interests yet. Add some so the feed knows what you like.",
  remove: (tag: string) => `Remove ${tag}`,
  suggested: "Suggested for you",
  addTag: (tag: string) => `Add ${tag}`,
  noSuggestions: "Nothing more to suggest. Search for a tag instead.",
  district: "Your district",
  home: "Home district",
  also: "Also show",
  save: "Save",
  saved: "Saved. The feed shows these districts now.",
  districtError: "Pick a home district.",
  how: "How the feed is ranked",
  howText: "Your interests first, then organisers you follow, then your district. Events friends are going to get a nudge.",
  organisers: "Organisers you follow",
  all: (n: number) => `All ${n}`,
  noOrganisers: "Follow organisers from their pages or Explore.",
  emptyTitle: "No interests yet",
  emptyText: "Your interests show up here.",
} as const;

type Props = { searchParams: Promise<{ q?: string; saved?: string; error?: string }> };

// Interests (Figma C29): the tags that shape the feed, suggestions to add, and the districts it
// shows. Each tag saves as it's added or removed; the districts save with Save.
export default async function InterestsPage({ searchParams }: Props) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const q = await searchParams;
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const r = routes.attendeeArea;
  const here = r.interests;
  const mine = state.profile.interests;
  const has = (tag: string) => mine.some((i) => i.toLowerCase() === tag.toLowerCase());
  const organisers = state.following.filter((f) => f.kind === "organiser");

  const aside = (
    <>
      <Panel title={TEXT.how}>
        <p className={styles.foot}>{TEXT.howText}</p>
      </Panel>
      <Panel title={TEXT.organisers} link={organisers.length ? { label: TEXT.all(organisers.length), href: r.following } : undefined} empty={organisers.length === 0 ? TEXT.noOrganisers : undefined}>
        {organisers.length > 0 &&
          organisers.slice(0, 2).map((o) => (
            <Link key={o.id} href={r.organiser(o.id)} className={hiring.whiteRow}>
              <Thumb size={36} shape="round" />
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{o.name}</span>
                <span className={hiring.sub}>{o.detail.split(" · ")[0]}</span>
              </span>
            </Link>
          ))}
      </Panel>
    </>
  );

  return (
    <Columns aside={aside}>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.lede}</p>
      </header>
      <form action={addTypedInterest} className={styles.searchRow}>
        <input name="tag" required maxLength={30} placeholder={TEXT.search} aria-label={TEXT.search} className={`${forms.input} ${styles.whiteField}`} />
        <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
          {TEXT.add}
        </button>
      </form>

      <section className={styles.stack} aria-labelledby="following-title">
        <h2 id="following-title" className={hiring.cardTitle}>
          {TEXT.following}
        </h2>
        {mine.length === 0 ? (
          <p className={ui.muted}>{TEXT.noInterests}</p>
        ) : (
          <div className={styles.pills}>
            {mine.map((tag) => (
              <form key={tag} action={dropInterest.bind(null, tag, here)}>
                <button type="submit" className={`${styles.pill} ${styles.pillOn} ${attendee.interest}`} aria-label={TEXT.remove(tag)}>
                  {`${tag} ×`}
                </button>
              </form>
            ))}
          </div>
        )}
      </section>

      <section className={styles.stack} aria-labelledby="suggested-title">
        <h2 id="suggested-title" className={hiring.cardTitle}>
          {TEXT.suggested}
        </h2>
        {state.suggestedInterests.filter((t) => !has(t)).length === 0 ? (
          <p className={ui.muted}>{TEXT.noSuggestions}</p>
        ) : (
          <div className={styles.pills}>
            {state.suggestedInterests
              .filter((t) => !has(t))
              .map((tag) => (
                <form key={tag} action={addInterest.bind(null, tag, here)}>
                  <button type="submit" className={`${styles.pill} ${attendee.interest}`} aria-label={TEXT.addTag(tag)}>
                    {`+ ${tag}`}
                  </button>
                </form>
              ))}
          </div>
        )}
      </section>

      <form action={saveDistricts} className={forms.form}>
        <section className={styles.stack} aria-labelledby="district-title">
          <h2 id="district-title" className={hiring.cardTitle}>
            {TEXT.district}
          </h2>
          <div className={forms.card}>
            <div className={forms.row2}>
              <label className={forms.field}>
                <span className={forms.label}>{TEXT.home}</span>
                <select name="district" defaultValue={state.profile.district} className={forms.input} aria-invalid={q.error === "district" || undefined}>
                  {DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className={`${forms.field} ${hiring.plainFieldset}`}>
                <legend className={forms.label}>{TEXT.also}</legend>
                <div className={attendee.choicePills}>
                  {DISTRICTS.filter((d) => d !== state.profile.district).map((d) => (
                    <label key={d} className={attendee.choicePill}>
                      <input type="checkbox" name="also" value={d} defaultChecked={state.profile.alsoDistricts.includes(d)} />
                      {d}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            {q.error === "district" && <p className={forms.error}>{TEXT.districtError}</p>}
          </div>
        </section>
        {q.saved && (
          <p role="status" className={styles.banner}>
            {TEXT.saved}
          </p>
        )}
        <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary} ${attendee.backButton}`}>
          {TEXT.save}
        </button>
      </form>
    </Columns>
  );
}
