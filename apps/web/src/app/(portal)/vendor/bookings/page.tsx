import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import shell from "@/components/portal/PortalShell.module.css";
import Tabs from "@/components/portal/Tabs";
import ui from "@/components/portal/ui.module.css";
import styles from "@/components/portal/vendor/Work.module.css";
import { PageTitle, PanelRow, Row, Tag } from "@/components/portal/vendor/WorkBits";
import { day, lkr, lower, shortDay } from "@/components/portal/vendor/workText";
import { requireRole } from "@/lib/auth/session";
import { paymentStates, type PartState } from "@/lib/bookings";
import { listMyPaymentRecords, listMyRequests, type ProviderRequest } from "@/lib/data/portal";
import type { PaymentRecord } from "@/lib/data/portal-types";
import { daysFrom, formatShortDate } from "@/lib/format";
import { agreedPrice, bookingGroup, type BookingGroup } from "@/lib/provider-work";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "My bookings" };

const TEXT = {
  title: "My bookings",
  lede: "Agreed service, dates, prices and terms for every booking",
  calendarView: "Calendar view",
  tabsLabel: "Which bookings",
  tabs: { upcoming: "Upcoming", completed: "Completed", cancelled: "Cancelled" },
  waitingReview: "Completed, waiting for your review",
  completed: "Completed",
  cancelled: "Cancelled",
  sub: (organiser: string, date: string) => `${organiser} · ${date}`,
  markedCompleted: "marked completed",
  cancelledBy: (who: string, on: string) => `cancelled by ${who} ${on}`,
  you: "you",
  review: "Review",
  reviewOf: (name: string) => `Review ${name}`,
  tag: {
    overdue: (label: string) => `${label} overdue`,
    due: (label: string, on: string) => `${label} due ${on}`,
    depositReceived: "Deposit received",
    paidInFull: "Paid in full",
    changeProposed: "Change proposed",
    cancelled: "Cancelled",
    completed: "Completed",
  },
  empty: {
    upcoming: "No upcoming bookings. Accepted requests and chosen quotes show up here.",
    completed: "No completed bookings yet.",
    cancelled: "No cancelled bookings.",
  },
  moneyDue: "Money due to you",
  payments: "Payments",
  across: (n: number) => `across ${n} ${n === 1 ? "booking" : "bookings"}`,
  dueThisWeek: "Due this week",
  overdue: "Overdue",
  nothing: "Nothing",
  reminders: "Reminders",
  remindersText: "We remind you before due dates and events. Turn types off in Settings.",
  reminderSettings: "Reminder settings",
} as const;

type Tab = BookingGroup;
const TABS: Tab[] = ["upcoming", "completed", "cancelled"];

// "December" from a date input's "2026-12-12"
const monthOf = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });

// My bookings (Figma F12; V12 for vendors): upcoming bookings by month with what's next on each,
// the ones completed and waiting for your review, and the money due to you. ?tab= picks Completed
// or Cancelled. Bookings from accepted requests and from job posts (O89) alike.
export default async function MyBookingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const session = await requireRole("vendor", "freelancer");
  const query = await searchParams;
  const [all, records] = await Promise.all([listMyRequests(session), listMyPaymentRecords(session)]);
  const now = new Date();
  const tab: Tab = TABS.includes(query.tab as Tab) ? (query.tab as Tab) : "upcoming";
  const bookings = all.filter((r) => bookingGroup(r.request) !== null).sort((a, b) => a.request.date.localeCompare(b.request.date));
  const of = (g: Tab) => bookings.filter((r) => bookingGroup(r.request) === g);
  // reviews stay open two weeks after the event (O29)
  const toReview = of("completed").filter((r) => daysFrom(now, `${r.request.date}T12:00:00+05:30`) >= -14);

  const upcoming = of("upcoming");
  const owed = upcoming.flatMap((r) => paymentStates(r.request, records, now).filter((s) => s.state !== "paid" && s.state !== "refunded").map((s) => ({ r, s })));
  const weekDue = owed.filter(({ s }) => s.state !== "overdue" && s.due && daysFrom(now, `${s.due}T12:00:00+05:30`) <= 7);
  const overdue = owed.filter(({ s }) => s.state === "overdue");
  const sum = (list: { s: PartState }[]) => list.reduce((n, { s }) => n + s.amountLkr, 0);
  const owedBookings = new Set(owed.map(({ r }) => r.request.id)).size;
  const who = (list: { r: ProviderRequest; s: PartState }[]) =>
    list.length === 0 ? TEXT.nothing : [list[0].r.organiser.name, list[0].s.due ? shortDay(list[0].s.due) : lower(list[0].s.label)].join(" · ");

  const aside = (
    <>
      <Panel title={TEXT.moneyDue} link={{ label: TEXT.payments }}>
        <p className={styles.deadline}>{lkr(sum(owed))}</p>
        <p className={styles.rowSub}>{TEXT.across(owedBookings)}</p>
        <PanelRow title={TEXT.dueThisWeek} sub={who(weekDue)} end={<span className={styles.rowValue}>{lkr(sum(weekDue))}</span>} />
        <PanelRow title={TEXT.overdue} sub={overdue.length ? `${overdue[0].r.organiser.name} · ${lower(overdue[0].s.label)}` : TEXT.nothing} end={<span className={styles.rowValue}>{lkr(sum(overdue))}</span>} />
      </Panel>
      <Panel title={TEXT.reminders}>
        <p className={styles.panelText}>{TEXT.remindersText}</p>
        {/* the vendor's and freelancer's settings page is its own slice (F25) */}
        <MaybeLink className={ui.wideButton}>{TEXT.reminderSettings}</MaybeLink>
      </Panel>
    </>
  );

  const groups: { title: string; items: ProviderRequest[]; review?: boolean }[] =
    tab === "upcoming"
      ? [
          ...[...new Set(upcoming.map((r) => monthOf(r.request.date)))].map((month) => ({ title: month, items: upcoming.filter((r) => monthOf(r.request.date) === month) })),
          ...(toReview.length ? [{ title: TEXT.waitingReview, items: toReview, review: true }] : []),
        ]
      : [{ title: tab === "completed" ? TEXT.completed : TEXT.cancelled, items: of(tab).reverse() }];

  return (
    <Columns aside={aside}>
      <PageTitle
        title={TEXT.title}
        lede={TEXT.lede}
        end={
          <Link href={routes.vendorArea.availability} className={shell.button}>
            {TEXT.calendarView}
          </Link>
        }
      />
      <Tabs
        label={TEXT.tabsLabel}
        current={tab}
        tabs={TABS.map((t) => ({ key: t, label: `${TEXT.tabs[t]} · ${of(t).length}`, href: t === "upcoming" ? routes.vendorArea.bookings : `${routes.vendorArea.bookings}?tab=${t}` }))}
      />
      {groups.every((g) => g.items.length === 0) ? (
        <p className={ui.muted}>{TEXT.empty[tab]}</p>
      ) : (
        groups
          .filter((g) => g.items.length > 0)
          .map((g) => (
            <section key={g.title} className={styles.card} aria-label={g.title}>
              <h2 className={styles.cardTitleSmall}>{g.title}</h2>
              <div className={styles.rows}>
                {g.items.map((item) => (
                  <BookingRow key={item.request.id} item={item} records={records} now={now} review={g.review} />
                ))}
              </div>
            </section>
          ))
      )}
    </Columns>
  );
}

// One booking: "Colombo Music Fest · stage photography", the organiser and day, its price and what's
// next on it ("Instalment due 10 Dec", "Deposit overdue"…), or Review once it's completed.
function BookingRow({ item, records, now, review }: { item: ProviderRequest; records: PaymentRecord[]; now: Date; review?: boolean }) {
  const { request, event, organiser } = item;
  const title = [event.title, lower(request.brief.service)].filter(Boolean).join(" · ");
  const group = bookingGroup(request);
  const extra =
    group === "completed"
      ? TEXT.markedCompleted
      : group === "cancelled"
        ? TEXT.cancelledBy(request.cancelledBy === "provider" ? TEXT.you : organiser.name, formatShortDate(request.cancelledAt ?? request.sentAt))
        : "";
  return (
    <Row
      thumb
      href={routes.vendorArea.booking(request.id)}
      title={title}
      sub={[organiser.name, day(request.date), extra].filter(Boolean).join(" · ")}
      end={
        <>
          <span className={styles.rowValue}>{lkr(agreedPrice(request))}</span>
          {review ? (
            // writing a review of the organiser is its own slice (F20)
            <span className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>{TEXT.review}</span>
          ) : (
            <NextTag item={item} records={records} now={now} />
          )}
        </>
      }
    />
  );
}

function NextTag({ item, records, now }: { item: ProviderRequest; records: PaymentRecord[]; now: Date }) {
  const { request } = item;
  const group = bookingGroup(request);
  if (group === "cancelled") return <Tag tone="plain">{TEXT.tag.cancelled}</Tag>;
  if (group === "completed") return <Tag tone="good">{TEXT.tag.completed}</Tag>;
  if (request.proposedTerms) return <Tag tone="warn">{TEXT.tag.changeProposed}</Tag>;
  const states = paymentStates(request, records, now);
  const late = states.find((s) => s.state === "overdue");
  if (late) return <Tag tone="danger">{TEXT.tag.overdue(late.label)}</Tag>;
  const next = states.find((s) => s.state === "due");
  if (next && next.due && daysFrom(now, `${next.due}T12:00:00+05:30`) <= 14) return <Tag tone="warn">{TEXT.tag.due(next.label === "Deposit" ? "Deposit" : "Instalment", shortDay(next.due))}</Tag>;
  if (states[0]?.state === "paid") return <Tag tone="good">{states.every((s) => s.state === "paid") ? TEXT.tag.paidInFull : TEXT.tag.depositReceived}</Tag>;
  if (next) return <Tag tone="warn">{TEXT.tag.due(next.label === "Deposit" ? "Deposit" : "Instalment", next.due ? shortDay(next.due) : "now")}</Tag>;
  return null;
}
