import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import forms from "@/components/portal/forms.module.css";
import ui from "@/components/portal/ui.module.css";
import QuoteFields, { readQuoteQuery, type QuoteQuery } from "@/components/portal/vendor/QuoteFields";
import styles from "@/components/portal/vendor/Work.module.css";
import { Banner, NotePanel, PanelRow, WorkHead } from "@/components/portal/vendor/WorkBits";
import { day, lkr } from "@/components/portal/vendor/workText";
import { requireRole } from "@/lib/auth/session";
import { getMyHireProvider, getMyRequest } from "@/lib/data/portal";
import { colomboDay } from "@/lib/format";
import { checkPayments } from "@/lib/provider-work";
import { routes } from "@/lib/routes";
import { sendQuote } from "../../../work-actions";

export const metadata: Metadata = { title: "Send your own quote" };

const TEXT = {
  title: "Send your own quote",
  lede: (organiser: string, event: string, date: string) => `Reply to ${organiser} · ${event}, ${date}`,
  sees: (name: string) => `What ${name} sees`,
  meLine: (rating: number, badge: string | null, role: string) => [`★ ${rating}`, badge, role].filter(Boolean).join(" · "),
  quote: "Quote",
  depositShare: (share: string) => `Deposit ${share}`,
  onAccept: "on accept",
  cancellation: "Cancellation",
  yourTerms: "Your terms",
  accept: "Accept",
  decline: "Decline",
  nextTitle: "What happens next",
  nextText: "If they accept, the booking is confirmed on your terms. If they decline, the request closes and you are told.",
  notAddUp: "The payments do not add up",
  notAddUpText: (total: number, price: number) => `Deposit and instalments come to ${lkr(total)}, but your price is ${lkr(price)}.`,
  fixFirst: "Some details need fixing",
  fixFirstText: "They're marked below.",
  totals: "Totals",
  price: "Price",
  paymentsTotal: "Deposit + instalments",
  send: "Send quote",
  cancel: "Cancel",
  saveError: "That didn't save. Saving needs the backend (EN-03), which isn't connected yet.",
} as const;

type Props = { params: Promise<{ requestId: string }>; searchParams: Promise<QuoteQuery & { check?: string; error?: string }> };

// "Send your own quote" (Figma F09): your price and what it includes, your payment and cancellation
// terms and a message, with what the organiser will see beside it. When the payments don't add up
// to the price, or fall after the event, it comes back as F55 with the fields marked and the totals.
// An existing quote fills it in, for "Edit quote" (F51).
export default async function SendQuotePage({ params, searchParams }: Props) {
  const session = await requireRole("vendor", "freelancer");
  const { requestId } = await params;
  const query = await searchParams;
  const [item, me] = await Promise.all([getMyRequest(session, requestId), getMyHireProvider(session)]);
  if (!item || !me) notFound();
  const { request, event, organiser } = item;
  if (request.status !== "waiting" && request.status !== "quoted") redirect(routes.vendorArea.request(request.id));

  const values = readQuoteQuery(query, request.quote, request.budgetLkr, request.payments);
  const checking = query.check === "1";
  const check = checkPayments(values.priceLkr, values.payments, request.date, colomboDay(new Date()));
  const errors = checking ? check.errors : {};
  const off = checking && errors.total !== undefined;
  const hasErrors = Object.keys(errors).length > 0;
  const deposit = values.payments[0];

  const aside = off ? (
    <Panel title={TEXT.totals}>
      <PanelRow title={TEXT.price} end={<span className={styles.rowValue}>{lkr(values.priceLkr)}</span>} />
      <PanelRow title={TEXT.paymentsTotal} end={<span className={`${styles.rowValue} ${styles.bad}`}>{lkr(check.total)}</span>} />
    </Panel>
  ) : (
    <>
      <Panel title={TEXT.sees(organiser.name)}>
        <div className={styles.panelRow}>
          <Thumb size={40} shape="round" />
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>{me.name}</span>
            <span className={styles.rowSub}>{TEXT.meLine(me.rating, me.badge, me.role)}</span>
          </span>
        </div>
        <div className={`${styles.panelRow} ${styles.quoteSummary}`}>
          <span className={styles.quoteLine}>
            <b>{TEXT.quote}</b>
            <b>{Number.isFinite(values.priceLkr) ? lkr(values.priceLkr) : "–"}</b>
          </span>
          {deposit && Number.isFinite(deposit.amountLkr) && (
            <span className={styles.quoteLine}>
              <span>{TEXT.depositShare(values.depositShare)}</span>
              <span>{`${lkr(deposit.amountLkr)} ${deposit.due ? `· ${day(deposit.due)}` : TEXT.onAccept}`}</span>
            </span>
          )}
          {values.payments.slice(1).map((p, i) => (
            <span key={i} className={styles.quoteLine}>
              <span>{p.label}</span>
              <span>{[Number.isFinite(p.amountLkr) ? lkr(p.amountLkr) : "–", p.due && day(p.due)].filter(Boolean).join(" · ")}</span>
            </span>
          ))}
          <span className={styles.quoteLine}>
            <span>{TEXT.cancellation}</span>
            <span>{TEXT.yourTerms}</span>
          </span>
        </div>
        {/* what the organiser's buttons will be; nothing to press on your side */}
        <div className={styles.panelButtons} aria-hidden="true">
          <span className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>{TEXT.accept}</span>
          <span className={`${ui.rowButton} ${ui.rowButtonWhite}`}>{TEXT.decline}</span>
        </div>
      </Panel>
      <NotePanel title={TEXT.nextTitle} text={TEXT.nextText} />
    </>
  );

  return (
    <Columns aside={aside}>
      <form action={sendQuote.bind(null, request.id)} className={styles.form}>
        <WorkHead back={routes.vendorArea.request(request.id)} title={TEXT.title} lede={TEXT.lede(organiser.name, event.title, day(request.date))} />
        {query.error === "save" && (
          <p className={forms.alert} role="alert">
            {TEXT.saveError}
          </p>
        )}
        {off ? (
          <Banner tone="warn" title={TEXT.notAddUp} detail={TEXT.notAddUpText(check.total, values.priceLkr)} />
        ) : (
          hasErrors && <Banner tone="warn" title={TEXT.fixFirst} detail={TEXT.fixFirstText} />
        )}
        <QuoteFields
          values={values}
          errors={errors}
          eventDate={request.date}
          budgetLine={`Their budget is ${lkr(request.budgetLkr)}`}
          withIncludes
        />
        <div className={`${styles.actions} ${styles.actionsForm}`}>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.send}
          </button>
          <Link href={routes.vendorArea.request(request.id)} className={forms.bigButton}>
            {TEXT.cancel}
          </Link>
        </div>
      </form>
    </Columns>
  );
}
