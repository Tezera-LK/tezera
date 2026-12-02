import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import shell from "@/components/portal/PortalShell.module.css";
import Tabs from "@/components/portal/Tabs";
import BackLink from "@/components/portal/events/BackLink";
import forms from "@/components/portal/forms.module.css";
import ui from "@/components/portal/ui.module.css";
import vendor from "@/components/portal/vendor/Vendor.module.css";
import styles from "@/components/portal/vendor/Work.module.css";
import { NotePanel, PageTitle, PanelRow, Row, Tag, type TagTone } from "@/components/portal/vendor/WorkBits";
import { clock, day, lkr } from "@/components/portal/vendor/workText";
import { requireRole } from "@/lib/auth/session";
import { getMyHireProvider, listMyJobs, type ProviderJob } from "@/lib/data/portal";
import type { HireProvider } from "@/lib/data/portal-types";
import { colomboDay, formatShortDate } from "@/lib/format";
import { applicationState, myQuote, takesQuotes, type ApplicationState } from "@/lib/provider-work";
import { routes } from "@/lib/routes";
import { toggleSaveJob } from "../work-actions";

export const metadata: Metadata = { title: "Job posts" };

const TEXT = {
  title: "Job posts",
  lede: "Organisers looking for services. Matched to your category and districts.",
  filtersLabel: "Filter job posts",
  remove: (name: string) => `Stop showing posts in ${name}`,
  budget: "Budget",
  deadline: "Quote deadline",
  eventDate: "Event date",
  sub: (organiser: string, event: string, date: string) => `${organiser} · ${event}, ${date}`,
  outside: "Outside your districts",
  budgetFact: "Budget",
  quotesBy: "Quotes by",
  quotes: (n: number) => (n === 0 ? "Be the first to quote" : `${n} ${n === 1 ? "quote" : "quotes"} so far`),
  apply: "Apply with a quote",
  applyTo: (title: string) => `Apply with a quote: ${title}`,
  seeQuote: "See your quote",
  viewPost: "View post",
  save: "Save",
  saved: "Saved",
  none: "No job posts match right now. Posts for your category show up here as organisers post them.",
  myApplications: "My applications",
  seeAll: "See all",
  quoteLine: (organiser: string, price: number) => `${organiser} · quote ${lkr(price)}`,
  closedLine: (on: string) => `Post closed ${on}`,
  noApplications: "You haven't quoted on a post yet.",
  howTitle: "How it works",
  howText: "You send a quote and a message. The organiser compares quotes. If you are chosen the booking is confirmed; if not, you are told when the post closes.",
  // the filters (F62)
  min: "From",
  max: "To",
  to: "to",
  thisWeek: "This week",
  twoWeeks: "Next 2 weeks",
  anyTime: "Any time",
  anyDate: "Any date",
  onlyFree: "Only dates I am free",
  onlyFreeHint: "Uses your availability calendar",
  clear: "Clear",
  show: "Show posts",
  // My applications (F59)
  appsTitle: "My applications",
  appsLede: "Quotes you sent to job posts",
  appsTabs: { all: "All", waiting: "Waiting", accepted: "Accepted", "not-chosen": "Not chosen", saved: "Saved" },
  waitingGroup: "Waiting",
  decidedGroup: "Decided",
  savedGroup: "Saved",
  waitingLine: (organiser: string, price: number, closes: string) => `${organiser} · quote ${lkr(price)} · closes ${closes}`,
  acceptedLine: (organiser: string, price: number) => `${organiser} · ${lkr(price)} · booking confirmed`,
  withdrewLine: (on: string) => `You withdrew on ${on}`,
  savedLine: (organiser: string, closes: string) => `${organiser} · quotes by ${closes}`,
  state: { waiting: "Waiting", accepted: "Accepted", "not-chosen": "Not chosen", withdrawn: "Withdrawn" },
  noneTab: "Nothing here yet.",
  year: "This year",
  chosenShare: "of quotes chosen",
  sent: "Sent",
  chosen: "Chosen",
} as const;

type Query = { tab?: string; show?: string; dialog?: string; skip?: string; min?: string; max?: string; within?: string; month?: string; free?: string };

// Job posts (Figma F10; V10 for vendors): open posts in your category, with the matched chips,
// the Budget, Quote deadline and Event date filters (F62, ?dialog=filters) and your applications
// beside them. ?tab=applications is My applications (F59).
export default async function JobPostsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await requireRole("vendor", "freelancer");
  const query = await searchParams;
  const [jobs, me] = await Promise.all([listMyJobs(session), getMyHireProvider(session)]);
  if (!me) return <p className={ui.muted}>{TEXT.none}</p>;
  if (query.tab === "applications") return <MyApplications jobs={jobs} me={me} tab={query.show} />;

  const now = new Date();
  const skip = (query.skip ?? "").split(",").filter(Boolean);
  const filtered = jobs.filter(({ job }) => {
    if (!takesQuotes(job, now) && !myQuote(job, me.id)) return false;
    if (job.status !== "open" || Date.parse(job.closesAt) <= now.getTime()) return false;
    if (skip.includes(job.district)) return false;
    const min = Number(query.min);
    const max = Number(query.max);
    if (Number.isFinite(min) && min > 0 && job.budgetMaxLkr < min) return false;
    if (Number.isFinite(max) && max > 0 && job.budgetMinLkr > max) return false;
    const days = (Date.parse(job.closesAt) - now.getTime()) / 86_400_000;
    if (query.within === "week" && days > 7) return false;
    if (query.within === "2weeks" && days > 14) return false;
    if (query.month && job.date.slice(0, 7) !== query.month) return false;
    if (query.free === "1" && me.bookedDates.includes(job.date)) return false;
    return true;
  });
  const keep = (extra: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...query, dialog: undefined, ...extra })) if (v) params.set(k, v);
    const text = params.toString();
    return text ? `${routes.vendorArea.jobs}?${text}` : routes.vendorArea.jobs;
  };
  const applied = jobs.filter(({ job }) => applicationState(job, me.id) && applicationState(job, me.id) !== "withdrawn");

  const aside = (
    <>
      <Panel title={TEXT.myApplications} link={{ label: TEXT.seeAll, href: `${routes.vendorArea.jobs}?tab=applications` }}>
        {applied.length === 0 && <p className={styles.panelText}>{TEXT.noApplications}</p>}
        {applied.slice(0, 3).map(({ job, organiser }) => {
          const state = applicationState(job, me.id)!;
          const quote = myQuote(job, me.id);
          return (
            <PanelRow
              key={job.id}
              href={routes.vendorArea.job(job.id)}
              title={job.title}
              sub={state === "not-chosen" ? TEXT.closedLine(formatShortDate(quote?.decidedAt ?? job.closesAt)) : TEXT.quoteLine(organiser.name, quote?.priceLkr ?? 0)}
              end={<StateTag state={state} />}
            />
          );
        })}
      </Panel>
      <NotePanel title={TEXT.howTitle} text={TEXT.howText} />
    </>
  );

  const pill = (label: string, on: boolean) => (
    <Link href={keep({ dialog: "filters" })} scroll={false} className={`${ui.searchChip} ${on ? styles.filterOn : ""}`}>
      {label}
    </Link>
  );

  return (
    <Columns aside={aside}>
      <PageTitle title={TEXT.title} lede={TEXT.lede} />
      <div className={styles.filterWrap}>
        <nav className={styles.filterBar} aria-label={TEXT.filtersLabel}>
          <span className={`${ui.searchChip} ${styles.filterOn}`}>{me.categoryLabel}</span>
          {me.districts.map((district) => {
            const off = skip.includes(district);
            const next = off ? skip.filter((d) => d !== district) : [...skip, district];
            return (
              <Link
                key={district}
                href={keep({ skip: next.join(",") || undefined })}
                scroll={false}
                aria-pressed={!off}
                aria-label={off ? district : TEXT.remove(district)}
                className={`${ui.searchChip} ${off ? "" : styles.filterOn}`}
              >
                {off ? district : `${district} ×`}
              </Link>
            );
          })}
          {pill(TEXT.budget, Boolean(query.min || query.max))}
          {pill(TEXT.deadline, Boolean(query.within))}
          {pill(TEXT.eventDate, Boolean(query.month || query.free))}
        </nav>
        {query.dialog === "filters" && <FilterBox query={query} now={now} />}
      </div>
      {filtered.length === 0 ? <p className={ui.muted}>{TEXT.none}</p> : filtered.map((item) => <JobCard key={item.job.id} item={item} me={me} back={keep({})} />)}
    </Columns>
  );
}

function StateTag({ state }: { state: ApplicationState }) {
  const tone: Record<ApplicationState, TagTone> = { waiting: "plain", accepted: "good", "not-chosen": "danger", withdrawn: "plain" };
  return <Tag tone={tone[state]}>{TEXT.state[state]}</Tag>;
}

// One post (F10): title, organiser and event, chips, budget, deadline and quotes so far, and Apply
// with a quote, View post and Save.
function JobCard({ item, me, back }: { item: ProviderJob; me: HireProvider; back: string }) {
  const { job, event, organiser } = item;
  const mine = myQuote(job, me.id);
  const saved = (job.savedBy ?? []).includes(me.id);
  const chips = [job.category, [event.venueName, job.district].filter(Boolean).join(", "), [clock(job.startTime), clock(job.endTime)].filter(Boolean).join(" – ")].filter(Boolean);
  return (
    <article className={styles.jobCard}>
      <div className={styles.jobTop}>
        <div>
          <h2 className={styles.jobTitle}>
            <Link href={routes.vendorArea.job(job.id)}>{job.title}</Link>
          </h2>
          <p className={styles.rowSub}>{TEXT.sub(organiser.name, event.title, day(job.date))}</p>
        </div>
        {!me.districts.includes(job.district) && <Tag tone="plain">{TEXT.outside}</Tag>}
      </div>
      <ul className={styles.jobChips}>
        {chips.map((c) => (
          <li key={c} className={`${ui.searchChip} ${styles.greyPill}`}>
            {c}
          </li>
        ))}
      </ul>
      <p className={styles.jobFacts}>
        <span>
          {TEXT.budgetFact} <b>{`${lkr(job.budgetMinLkr)} – ${job.budgetMaxLkr.toLocaleString("en-GB")}`}</b>
        </span>
        <span>
          {TEXT.quotesBy} <b>{day(colomboDay(job.closesAt))}</b>
        </span>
        <span>{TEXT.quotes(job.quotes.length)}</span>
      </p>
      <div className={styles.jobButtons}>
        {mine ? (
          <Link href={routes.vendorArea.job(job.id)} className={`${shell.button} ${shell.buttonPrimary}`}>
            {TEXT.seeQuote}
          </Link>
        ) : (
          <Link href={routes.vendorArea.apply(job.id)} className={`${shell.button} ${shell.buttonPrimary}`} aria-label={TEXT.applyTo(job.title)}>
            {TEXT.apply}
          </Link>
        )}
        <Link href={routes.vendorArea.job(job.id)} className={`${shell.button} ${styles.saveButton}`}>
          {TEXT.viewPost}
        </Link>
        <form action={toggleSaveJob.bind(null, job.id)}>
          <input type="hidden" name="back" value={back} />
          <button type="submit" aria-pressed={saved} className={`${shell.button} ${styles.saveButton}`}>
            {saved ? TEXT.saved : TEXT.save}
          </button>
        </form>
      </div>
    </article>
  );
}

// The filters (F62): budget range, when quotes close, the event's month and "Only dates I am free".
// A plain GET form, so it works without JavaScript; Clear goes back to every post.
function FilterBox({ query, now }: { query: Query; now: Date }) {
  const months = [0, 1].map((n) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + n, 15));
    return { value: d.toISOString().slice(0, 7), label: d.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" }) };
  });
  const radio = (name: string, value: string, label: string, current: string | undefined) => (
    <label key={value} className={`${ui.searchChip} ${styles.pickChip}`}>
      <input type="radio" name={name} value={value} defaultChecked={(current ?? "") === value} />
      {label}
    </label>
  );
  return (
    <form method="get" action={routes.vendorArea.jobs} className={styles.filterBox}>
      {query.skip && <input type="hidden" name="skip" value={query.skip} />}
      <fieldset className={styles.pickChips}>
        <legend className={styles.filterLegend}>{TEXT.budget}</legend>
        <div className={styles.filterRow}>
          <input name="min" inputMode="numeric" aria-label={TEXT.min} placeholder="LKR 50,000" defaultValue={query.min} className={forms.input} />
          <span className={ui.muted}>{TEXT.to}</span>
          <input name="max" inputMode="numeric" aria-label={TEXT.max} placeholder="LKR 400,000" defaultValue={query.max} className={forms.input} />
        </div>
      </fieldset>
      <fieldset className={styles.pickChips}>
        <legend className={styles.filterLegend}>{TEXT.deadline}</legend>
        {radio("within", "week", TEXT.thisWeek, query.within)}
        {radio("within", "2weeks", TEXT.twoWeeks, query.within)}
        {radio("within", "", TEXT.anyTime, query.within)}
      </fieldset>
      <fieldset className={styles.pickChips}>
        <legend className={styles.filterLegend}>{TEXT.eventDate}</legend>
        {months.map((m) => radio("month", m.value, m.label, query.month))}
        {radio("month", "", TEXT.anyDate, query.month)}
      </fieldset>
      <label className={styles.agree}>
        <input type="checkbox" name="free" value="1" defaultChecked={query.free === "1"} />
        <span>
          {TEXT.onlyFree}
          <span className={styles.rowSub} style={{ display: "block", fontWeight: 400 }}>
            {TEXT.onlyFreeHint}
          </span>
        </span>
      </label>
      <div className={styles.panelButtons}>
        <Link href={routes.vendorArea.jobs} className={`${forms.bigButton} ${styles.whiteButton}`}>
          {TEXT.clear}
        </Link>
        <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
          {TEXT.show}
        </button>
      </div>
    </form>
  );
}

// My applications (F59): your quotes, waiting and decided, and posts you saved; how many were
// chosen this year beside them. The tabs pick one group (?show=).
function MyApplications({ jobs, me, tab }: { jobs: ProviderJob[]; me: HireProvider; tab?: string }) {
  type AppTab = "all" | "waiting" | "accepted" | "not-chosen" | "saved";
  const current: AppTab = (["waiting", "accepted", "not-chosen", "saved"] as const).includes(tab as never) ? (tab as AppTab) : "all";
  const withState = jobs.map((j) => ({ ...j, state: applicationState(j.job, me.id) })).filter((j) => j.state);
  const saved = jobs.filter((j) => (j.job.savedBy ?? []).includes(me.id));
  const count = (s: ApplicationState) => withState.filter((j) => j.state === s).length;
  const waiting = withState.filter((j) => j.state === "waiting");
  const decided = withState.filter((j) => j.state !== "waiting");
  const year = String(new Date().getFullYear());
  const sentThisYear = withState.filter((j) => j.state !== "withdrawn" && (myQuote(j.job, me.id)?.sentAt ?? j.job.postedAt).startsWith(year));
  const chosen = sentThisYear.filter((j) => j.state === "accepted").length;
  const href = (t: AppTab) => `${routes.vendorArea.jobs}?tab=applications${t === "all" ? "" : `&show=${t}`}`;

  const row = ({ job, organiser, state }: ProviderJob & { state: ApplicationState | null }) => {
    const quote = myQuote(job, me.id);
    const withdrawn = (job.withdrawn ?? []).find((w) => w.providerId === me.id);
    const sub =
      state === "waiting"
        ? TEXT.waitingLine(organiser.name, quote?.priceLkr ?? 0, day(colomboDay(job.closesAt)))
        : state === "accepted"
          ? TEXT.acceptedLine(organiser.name, quote?.priceLkr ?? 0)
          : state === "withdrawn"
            ? TEXT.withdrewLine(formatShortDate(withdrawn?.at ?? job.postedAt))
            : state === "not-chosen"
              ? TEXT.closedLine(formatShortDate(quote?.decidedAt ?? job.closesAt))
              : TEXT.savedLine(organiser.name, day(colomboDay(job.closesAt)));
    return <Row key={job.id} thumb href={routes.vendorArea.job(job.id)} title={job.title} sub={sub} end={state ? <StateTag state={state} /> : null} />;
  };

  const groups =
    current === "saved"
      ? [{ title: TEXT.savedGroup, items: saved.map((j) => ({ ...j, state: null })) }]
      : current === "all"
        ? [
            { title: TEXT.waitingGroup, items: waiting },
            { title: TEXT.decidedGroup, items: decided },
          ]
        : [{ title: current === "waiting" ? TEXT.waitingGroup : TEXT.decidedGroup, items: withState.filter((j) => j.state === current) }];

  const aside = (
    <Panel title={TEXT.year}>
      <div className={styles.bigNumber}>
        <strong>{sentThisYear.length ? `${Math.round((chosen / sentThisYear.length) * 100)}%` : "–"}</strong>
      </div>
      <p className={styles.rowSub}>{TEXT.chosenShare}</p>
      <PanelRow title={TEXT.sent} sub={String(sentThisYear.length)} />
      <PanelRow title={TEXT.chosen} sub={String(chosen)} />
    </Panel>
  );

  return (
    <Columns aside={aside}>
      <div className={styles.form}>
        <BackLink href={routes.vendorArea.jobs} className={vendor.back} />
        <PageTitle title={TEXT.appsTitle} lede={TEXT.appsLede} />
        <Tabs
          label={TEXT.appsTitle}
          current={current}
          tabs={(["all", "waiting", "accepted", "not-chosen", "saved"] as AppTab[]).map((t) => ({
            key: t,
            label: `${TEXT.appsTabs[t]} · ${t === "all" ? withState.length : t === "saved" ? saved.length : count(t)}`,
            href: href(t),
          }))}
        />
        {groups.every((g) => g.items.length === 0) ? (
          <p className={ui.muted}>{TEXT.noneTab}</p>
        ) : (
          groups
            .filter((g) => g.items.length > 0)
            .map((g) => (
              <section key={g.title} className={styles.card} aria-label={g.title}>
                <h2 className={styles.cardTitleSmall}>{g.title}</h2>
                <div className={styles.rows}>{g.items.map(row)}</div>
              </section>
            ))
        )}
      </div>
    </Columns>
  );
}
