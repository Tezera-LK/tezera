import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import ui from "@/components/portal/ui.module.css";
import styles from "@/components/portal/vendor/Work.module.css";
import { NotePanel, PageTitle, PanelRow, Tag } from "@/components/portal/vendor/WorkBits";
import { day } from "@/components/portal/vendor/workText";
import { requireRole } from "@/lib/auth/session";
import { getMyHireProvider, listMyJobs, listMyMarkedDays, listMyRequests } from "@/lib/data/portal";
import type { MarkedDays } from "@/lib/data/portal-types";
import { colomboDay } from "@/lib/format";
import { myQuote } from "@/lib/provider-work";
import { routes } from "@/lib/routes";
import { clearDays, markDays } from "../work-actions";

export const metadata: Metadata = { title: "Availability" };

const TEXT = {
  title: "Availability",
  lede: "Organisers can filter providers by free date. Confirmed bookings are added for you.",
  prev: "Previous month",
  next: "Next month",
  markBooked: "Mark booked",
  markUnavailable: "Mark unavailable",
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  booked: "Booked",
  unavailable: "Unavailable",
  quoteSent: "Quote sent",
  free: "Free",
  quoteOut: "Quote out",
  legend: "What the colours mean",
  pickEnd: (date: string) => `From ${date}: pick the last day, or the same day again.`,
  cancelPick: "Cancel",
  dayLabel: (date: string, state: string) => `${date}, ${state}`,
  onCalendar: "On your calendar",
  confirmedBooking: (event: string) => `${event} · confirmed booking`,
  markedBy: (kind: string) => `Marked ${kind.toLowerCase()} by you`,
  auto: "Auto",
  clear: "Clear",
  nothing: "Nothing on your calendar this month.",
  howTitle: "How organisers see it",
  howText: (date: string | null) =>
    date
      ? `In provider search, an organiser who picks ${date} will not see you as free that day.`
      : "In provider search, organisers only see you as free on days with nothing on your calendar.",
  // F42
  markTitle: (from: string, to: string) => (from === to ? `Mark ${from}` : `Mark ${from} – ${to}`),
  selected: (n: number) => `${n} ${n === 1 ? "day" : "days"} selected`,
  markSubtitle: "Pick the days",
  from: "From",
  to: "To",
  bookedOption: "Booked",
  bookedDetail: "An event outside Tezera. Organisers see you as busy.",
  unavailableOption: "Unavailable",
  unavailableDetail: "Holiday or time off. Organisers see you as busy.",
  kindLabel: "What kind of day",
  note: "Note for yourself",
  notePlaceholder: "Family trip to Nuwara Eliya",
  onlyYou: "Only you see this",
  cancel: "Cancel",
  close: "Close",
  errors: {
    dates: "Pick a first and last day, the last one on or after the first.",
    past: "Pick days that haven't passed.",
    kind: "Pick booked or unavailable.",
    note: "Keep the note under 200 characters.",
    save: "That didn't save. Saving needs the backend (EN-03), which isn't connected yet.",
  } as Record<string, string>,
} as const;

type Query = { month?: string; dialog?: string; from?: string; to?: string; kind?: string; pick?: string; error?: string };
type DayState = { kind: "booked" | "unavailable" | "quote"; label: string };

const isDate = (v?: string) => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const span = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;

// The availability calendar (Figma F17; V17 for vendors): the month with booked days (your
// confirmed bookings, added for you, and days you marked), unavailable days and days a quote of
// yours is out. Organiser search (O17) treats booked and unavailable days as busy. Picking a day,
// then the last day, or "Mark booked" / "Mark unavailable", opens F42 (?dialog=mark).
export default async function AvailabilityPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await requireRole("vendor", "freelancer");
  const query = await searchParams;
  const [requests, marked, jobs, me] = await Promise.all([listMyRequests(session), listMyMarkedDays(session), listMyJobs(session), getMyHireProvider(session)]);
  const today = colomboDay(new Date());
  const month = /^\d{4}-\d{2}$/.test(query.month ?? "") ? query.month! : today.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const first = `${month}-01`;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const monthName = new Date(`${first}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const shift = (n: number) => new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
  const page = (extra: Record<string, string>) => `${routes.vendorArea.availability}?${new URLSearchParams({ month, ...extra })}`;

  // what's on each day: confirmed bookings first, then marked days, then quotes still out
  const states = new Map<string, DayState>();
  const bookings = requests.filter((r) => r.request.status === "accepted");
  for (const r of bookings) states.set(r.request.date, { kind: "booked", label: shortTitle(r.event.title) });
  for (const d of marked) {
    for (let date = d.from; date <= d.to; date = addDays(date, 1)) {
      if (!states.has(date)) states.set(date, { kind: d.kind, label: d.kind === "booked" ? (d.note || TEXT.booked) : TEXT.unavailable });
    }
  }
  for (const r of requests) if (r.request.status === "quoted" && !states.has(r.request.date)) states.set(r.request.date, { kind: "quote", label: TEXT.quoteSent });
  for (const { job } of jobs) {
    const q = me ? myQuote(job, me.id) : null;
    if (q?.status === "open" && !states.has(job.date)) states.set(job.date, { kind: "quote", label: TEXT.quoteSent });
  }

  const pick = isDate(query.pick) ? query.pick! : null;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const inMonth = (date: string) => date.startsWith(month);
  const entries = [
    ...bookings.filter((r) => inMonth(r.request.date)).map((r) => ({ date: r.request.date, title: day(r.request.date), sub: TEXT.confirmedBooking(r.event.title), marked: null as MarkedDays | null })),
    ...marked
      .filter((d) => inMonth(d.from) || inMonth(d.to))
      .map((d) => ({ date: d.from, title: d.from === d.to ? day(d.from) : `${Number(d.from.slice(8))} – ${day(d.to).replace(/^\w+ /, "")}`, sub: TEXT.markedBy(d.kind), marked: d })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const firstBusy = [...states.entries()].filter(([d, s]) => s.kind !== "quote" && d >= today).sort()[0]?.[0] ?? null;

  const aside = (
    <>
      <Panel title={TEXT.onCalendar}>
        {entries.length === 0 && <p className={styles.panelText}>{TEXT.nothing}</p>}
        {entries.map((e) => (
          <PanelRow
            key={`${e.date}-${e.sub}`}
            title={e.title}
            sub={e.sub}
            end={
              e.marked ? (
                <form action={clearDays.bind(null, e.marked.id, month)}>
                  <button type="submit" className={`${ui.rowButton} ${styles.greyButton}`}>
                    {TEXT.clear}
                  </button>
                </form>
              ) : (
                <Tag tone="blue">{TEXT.auto}</Tag>
              )
            }
          />
        ))}
      </Panel>
      <NotePanel title={TEXT.howTitle} text={TEXT.howText(firstBusy ? day(firstBusy) : null)} />
    </>
  );

  const tone = { booked: styles.dayBooked, unavailable: styles.dayUnavailable, quote: styles.dayQuote };

  return (
    <>
      <Columns aside={aside}>
        <PageTitle title={TEXT.title} lede={TEXT.lede} />
        <div className={styles.monthBar}>
          <div className={styles.month}>
            <Link href={`${routes.vendorArea.availability}?month=${shift(-1)}`} className={styles.monthStep} aria-label={TEXT.prev} scroll={false}>
              ‹
            </Link>
            <h2 className={styles.monthName}>{monthName}</h2>
            <Link href={`${routes.vendorArea.availability}?month=${shift(1)}`} className={styles.monthStep} aria-label={TEXT.next} scroll={false}>
              ›
            </Link>
          </div>
          <div className={styles.markButtons}>
            <Link href={page({ dialog: "mark", kind: "booked" })} scroll={false} className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
              {TEXT.markBooked}
            </Link>
            <Link href={page({ dialog: "mark", kind: "unavailable" })} scroll={false} className={`${ui.rowButton} ${styles.markBlue}`}>
              {TEXT.markUnavailable}
            </Link>
          </div>
        </div>
        {pick && (
          <p className={ui.muted} role="status">
            {TEXT.pickEnd(day(pick))}{" "}
            <Link href={page({})} className={ui.textLink}>
              {TEXT.cancelPick}
            </Link>
          </p>
        )}
        <div className={styles.calendar} role="grid" aria-label={monthName}>
          {TEXT.weekdays.map((w) => (
            <span key={w} className={styles.weekday} role="columnheader">
              {w}
            </span>
          ))}
          {cells.map((date, i) => {
            if (!date) return <span key={`e${i}`} className={styles.dayEmpty} aria-hidden="true" />;
            const state = states.get(date);
            const open = !state && date >= today;
            const href = open
              ? pick && date >= pick
                ? page({ dialog: "mark", from: pick, to: date, kind: "unavailable" })
                : page({ pick: date })
              : null;
            const className = `${styles.dayCell} ${state ? tone[state.kind] : ""} ${pick === date ? styles.dayPicked : ""}`;
            const body = (
              <>
                <span className={styles.dayNum}>{Number(date.slice(8))}</span>
                {state && <span className={styles.dayLabel}>{state.label}</span>}
              </>
            );
            const label = TEXT.dayLabel(day(date), state ? state.label : TEXT.free);
            return href ? (
              <Link key={date} href={href} scroll={false} className={className} aria-label={label} role="gridcell">
                {body}
              </Link>
            ) : (
              <span key={date} className={className} aria-label={label} role="gridcell">
                {body}
              </span>
            );
          })}
        </div>
        <ul className={styles.legend} aria-label={TEXT.legend}>
          <li style={{ "--swatch": "var(--p)" } as React.CSSProperties}>{TEXT.booked}</li>
          <li style={{ "--swatch": "#d3dce4" } as React.CSSProperties}>{TEXT.unavailable}</li>
          <li style={{ "--swatch": "#dfe5d6" } as React.CSSProperties}>{TEXT.quoteOut}</li>
          <li style={{ "--swatch": "var(--card)" } as React.CSSProperties}>{TEXT.free}</li>
        </ul>
      </Columns>
      {query.dialog === "mark" && <MarkDialog query={query} today={today} close={page({})} />}
    </>
  );
}

// "Colombo Music Fest" → "Music Fest": the calendar's tiles have room for two words (F17)
function shortTitle(title: string): string {
  const words = title.replace(/\(sample\)/i, "").trim().split(/\s+/);
  return words.length > 2 ? words.slice(-2).join(" ") : words.join(" ");
}

// "Mark 28 – 30 Dec" (F42): booked or unavailable, and a note only you see. Opened from two
// picked days, or from Mark booked / Mark unavailable with the days to fill in.
function MarkDialog({ query, today, close }: { query: Query; today: string; close: string }) {
  const from = isDate(query.from) ? query.from! : "";
  const to = isDate(query.to) ? query.to! : from;
  const picked = Boolean(from && to);
  const kind = query.kind === "booked" ? "booked" : "unavailable";
  return (
    <Dialog
      title={picked ? TEXT.markTitle(day(from), day(to)) : TEXT.markSubtitle}
      subtitle={picked ? TEXT.selected(span(from, to)) : undefined}
      closeHref={close}
      closeLabel={TEXT.close}
      width={560}
    >
      <form action={markDays} className={styles.dialogBody}>
        {query.error && TEXT.errors[query.error] && (
          <p className={forms.alert} role="alert">
            {TEXT.errors[query.error]}
          </p>
        )}
        {picked && !query.error ? (
          <>
            <input type="hidden" name="from" value={from} />
            <input type="hidden" name="to" value={to} />
          </>
        ) : (
          <div className={styles.fields}>
            <label className={forms.field}>
              <span className={forms.label}>{TEXT.from}</span>
              <input type="date" name="from" min={today} defaultValue={from || today} required className={forms.input} />
            </label>
            <label className={forms.field}>
              <span className={forms.label}>{TEXT.to}</span>
              <input type="date" name="to" min={today} defaultValue={to || from || today} required className={forms.input} />
            </label>
          </div>
        )}
        <div role="radiogroup" aria-label={TEXT.kindLabel} className={styles.rows}>
          {(
            [
              ["booked", TEXT.bookedOption, TEXT.bookedDetail],
              ["unavailable", TEXT.unavailableOption, TEXT.unavailableDetail],
            ] as const
          ).map(([value, title, detail]) => (
            <label key={value} className={forms.choice}>
              <input type="radio" name="kind" value={value} defaultChecked={kind === value} required />
              <span className={forms.choiceText}>
                <span className={forms.choiceTitle}>{title}</span>
                <span className={styles.rowSub}>{detail}</span>
              </span>
              <span className={`${forms.choiceDot} ${styles.dot}`} aria-hidden="true" />
            </label>
          ))}
        </div>
        <label className={forms.field}>
          <span className={forms.label}>{TEXT.note}</span>
          <input name="note" maxLength={200} placeholder={TEXT.notePlaceholder} className={forms.input} />
          <span className={forms.hint}>{TEXT.onlyYou}</span>
        </label>
        <div className={styles.dialogActions}>
          <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.cancel}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {kind === "booked" ? TEXT.markBooked : TEXT.markUnavailable}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

