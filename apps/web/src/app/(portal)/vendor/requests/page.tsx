import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import ui from "@/components/portal/ui.module.css";
import styles from "@/components/portal/vendor/Work.module.css";
import { PageTitle, Tag } from "@/components/portal/vendor/WorkBits";
import { day, lkr, whenSaid } from "@/components/portal/vendor/workText";
import { requireRole } from "@/lib/auth/session";
import { getMyHireProvider, listMyRequests, type ProviderRequest } from "@/lib/data/portal";
import { colomboDay, formatShortDate } from "@/lib/format";
import { agreedPrice, hoursLeft, requestGroup, responseRate, type RequestGroup } from "@/lib/provider-work";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Booking requests" };

const TEXT = {
  title: "Booking requests",
  lede: "Organisers who want to book you. Reply within 48 hours to keep your response rate up.",
  tabsLabel: "Which requests",
  tabs: { all: "All", new: "New", quoted: "Quotes sent", accepted: "Accepted", declined: "Declined" },
  count: (label: string, n: number) => `${label} · ${n}`,
  sections: { new: "New", quoted: "Quotes sent", accepted: "Accepted", declined: "Declined" },
  newLine: (event: string, date: string, budget: number, received: string, left: number | null) =>
    [event, date, `budget ${lkr(budget)}`, `received ${received}`, left !== null && `${left} hours left`].filter(Boolean).join(" · "),
  quotedLine: (event: string, price: number, sent: string) => `${event} · your quote ${lkr(price)} · sent ${sent}`,
  acceptedLine: (event: string, price: number, on: string) => `${event} · ${lkr(price)} · booking confirmed ${on}`,
  declinedLine: (event: string, on: string) => `${event} · you declined ${on}`,
  cancelledLine: (event: string, on: string) => `${event} · cancelled ${on}`,
  tag: { new: "New", waiting: "Waiting", declined: "Declined", booked: "Booked", cancelled: "Cancelled" },
  empty: {
    all: "No booking requests yet. Organisers find you in provider search and send them here.",
    new: "Nothing new. Requests organisers send you show up here.",
    quoted: "No quotes waiting.",
    accepted: "No accepted requests yet.",
    declined: "Nothing declined.",
  },
  rate: "Response rate",
  rateText: "Replies within 48 hours over the last 90 days. It feeds your rank score.",
  rateNone: "Nothing to count yet",
  great: "Great",
  good: "Good",
  low: "Low",
  freeDates: "Free dates this month",
  calendar: "Calendar",
  noFree: "No free weekend days left this month.",
} as const;

type Tab = "all" | RequestGroup;
const TABS: Tab[] = ["all", "new", "quoted", "accepted", "declined"];

// Booking requests (Figma F47; V08 for vendors): every request organisers sent you, in groups,
// with your response rate and free weekend days. ?tab= keeps one group. Requests from a job post
// (O89) are bookings from the start, so they're on My bookings (F12) instead.
export default async function BookingRequestsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  // this page's own check: the layout's check doesn't re-run when you move between pages inside it
  const session = await requireRole("vendor", "freelancer");
  const query = await searchParams;
  const [all, me] = await Promise.all([listMyRequests(session), getMyHireProvider(session)]);
  const now = new Date();
  const requests = all.filter((r) => !r.request.fromJob);
  const tab: Tab = TABS.includes(query.tab as Tab) ? (query.tab as Tab) : "all";
  const grouped = (g: RequestGroup) => requests.filter((r) => section(r) === g);
  const counts = { all: requests.length, new: 0, quoted: 0, accepted: 0, declined: 0 };
  for (const r of requests) counts[requestGroup(r.request)] += 1;

  const shown: RequestGroup[] = tab === "all" ? ["new", "quoted", "accepted", "declined"] : [tab];
  const rate = responseRate(all.map((r) => r.request), now);

  const aside = (
    <>
      <Panel title={TEXT.rate}>
        <div className={styles.bigNumber}>
          <strong>{rate === null ? "–" : `${rate}%`}</strong>
          {rate !== null && (
            <Tag tone={rate >= 90 ? "good" : rate >= 70 ? "blue" : "warn"}>{rate >= 90 ? TEXT.great : rate >= 70 ? TEXT.good : TEXT.low}</Tag>
          )}
        </div>
        <p className={styles.panelText}>{rate === null ? TEXT.rateNone : TEXT.rateText}</p>
      </Panel>
      <Panel title={TEXT.freeDates} link={{ label: TEXT.calendar, href: routes.vendorArea.availability }}>
        <FreeDays busy={me?.bookedDates ?? []} now={now} />
      </Panel>
    </>
  );

  return (
    <Columns aside={aside}>
      <PageTitle title={TEXT.title} lede={TEXT.lede} />
      <Tabs
        label={TEXT.tabsLabel}
        current={tab}
        tabs={TABS.map((t) => ({
          key: t,
          label: TEXT.count(TEXT.tabs[t], t === "all" ? counts.all : counts[t]),
          href: t === "all" ? routes.vendorArea.requests : `${routes.vendorArea.requests}?tab=${t}`,
        }))}
      />
      {requests.length === 0 || (tab !== "all" && counts[tab] === 0) ? (
        <p className={ui.muted}>{TEXT.empty[tab]}</p>
      ) : (
        shown.map((g) => {
          const list = tab === "all" ? grouped(g) : requests.filter((r) => requestGroup(r.request) === g);
          if (list.length === 0) return null;
          return (
            <section key={g} className={styles.group} aria-labelledby={`group-${g}`}>
              <h2 id={`group-${g}`} className={ui.sectionTitle}>
                {TEXT.sections[g]}
              </h2>
              {list.map((r) => (
                <RequestCard key={r.request.id} item={r} now={now} />
              ))}
            </section>
          );
        })
      )}
    </Columns>
  );
}

// On the All tab a quote the organiser declined stays under Quotes sent, as F47 shows Wave Events.
function section({ request }: ProviderRequest): RequestGroup {
  return request.status === "declined" && request.quote ? "quoted" : requestGroup(request);
}

// One request (F47): an 80px white card with the organiser's circle, "Islander Events Lanka · Stage
// photography", the line under it and its tag. It opens the request (F08, F51, F52, F53).
function RequestCard({ item, now }: { item: ProviderRequest; now: Date }) {
  const { request, event, organiser } = item;
  const service = request.brief.service;
  const title = [organiser.name, service].filter(Boolean).join(" · ");
  let line: string;
  let tag: React.ReactNode;
  switch (request.status) {
    case "waiting": {
      const sameDay = colomboDay(request.sentAt) === colomboDay(now);
      line = TEXT.newLine(event.title, day(request.date), request.budgetLkr, whenSaid(request.sentAt, now), sameDay ? null : hoursLeft(request, now));
      tag = <Tag tone="blue">{TEXT.tag.new}</Tag>;
      break;
    }
    case "quoted":
      line = TEXT.quotedLine(event.title, request.quote?.priceLkr ?? 0, formatShortDate(request.quote?.sentAt ?? request.answeredAt ?? request.sentAt));
      tag = <Tag tone="plain">{TEXT.tag.waiting}</Tag>;
      break;
    case "accepted":
      line = TEXT.acceptedLine(event.title, agreedPrice(request), formatShortDate(request.answeredAt ?? request.sentAt));
      tag = <Tag tone="good">{TEXT.tag.booked}</Tag>;
      break;
    case "cancelled":
      line = TEXT.cancelledLine(event.title, formatShortDate(request.cancelledAt ?? request.sentAt));
      tag = <Tag tone="plain">{TEXT.tag.cancelled}</Tag>;
      break;
    default:
      line = request.quote
        ? TEXT.quotedLine(event.title, request.quote.priceLkr, formatShortDate(request.quote.sentAt ?? request.sentAt))
        : TEXT.declinedLine(event.title, formatShortDate(request.answeredAt ?? request.sentAt));
      tag = <Tag tone="danger">{TEXT.tag.declined}</Tag>;
  }
  return (
    <Link href={routes.vendorArea.request(request.id)} className={styles.listCard}>
      <Thumb size={48} shape="round" />
      <span>
        <span className={styles.listTitle}>{title}</span>
        <span className={styles.listSub} style={{ display: "block" }}>
          {line}
        </span>
      </span>
      {tag}
    </Link>
  );
}

// "Sat 5 Dec  Sun 6 Dec  Sat 19 Dec" (F47): the weekend days left this month you have nothing on.
function FreeDays({ busy, now }: { busy: string[]; now: Date }) {
  const today = colomboDay(now);
  const [y, m] = today.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const free: string[] = [];
  for (let d = Number(today.slice(8)); d <= last && free.length < 3; d++) {
    const date = `${today.slice(0, 8)}${String(d).padStart(2, "0")}`;
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    if ((weekday === 0 || weekday === 6) && !busy.includes(date)) free.push(date);
  }
  if (free.length === 0) return <p className={styles.panelText}>{TEXT.noFree}</p>;
  return (
    <div className={styles.dayChips}>
      {free.map((date) => (
        <Link key={date} href={`${routes.vendorArea.availability}?month=${date.slice(0, 7)}`} className={ui.searchChip} aria-label={`${day(date)}, free`}>
          {day(date)}
        </Link>
      ))}
    </div>
  );
}

