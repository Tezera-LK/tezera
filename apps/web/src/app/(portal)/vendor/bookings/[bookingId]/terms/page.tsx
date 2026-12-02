import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import forms from "@/components/portal/forms.module.css";
import styles from "@/components/portal/vendor/Work.module.css";
import { Banner, Card, PanelRow, Row, Tag, WorkHead } from "@/components/portal/vendor/WorkBits";
import { day, lkr } from "@/components/portal/vendor/workText";
import { requireRole } from "@/lib/auth/session";
import { paymentStates } from "@/lib/bookings";
import { getMyRequest, listMyPaymentRecords } from "@/lib/data/portal";
import { colomboDay, formatShortDate } from "@/lib/format";
import { readLkr } from "@/lib/hiring";
import { CANCEL_TERMS, agreedPrice, checkPayments } from "@/lib/provider-work";
import { routes } from "@/lib/routes";
import { proposeTerms } from "../../../work-actions";

export const metadata: Metadata = { title: "Propose new terms" };

const TEXT = {
  title: "Propose new terms",
  lede: (event: string, organiser: string) => `${event} · ${organiser} must accept before anything changes`,
  price: "Price",
  current: "Current",
  newPrice: "New price",
  paymentTerms: "Payment terms",
  received: "Received",
  cannotChange: (on: string) => `Received ${on} · cannot change`,
  was: (n: number) => `was ${n.toLocaleString("en-GB")}`,
  dueDate: "Due date",
  cancellation: "Cancellation terms",
  keep: "Keep as they are",
  change: "Change them",
  why: "Why the change",
  whyPlaceholder: "You added the after-party on Sunday. This covers 90 more minutes and 60 more edited photos.",
  send: (name: string) => `Send to ${name}`,
  cancel: "Cancel",
  beforeAfter: "Before and after",
  arrow: (a: string, b: string) => `${a} → ${b}`,
  noChange: "No change",
  fix: "Some details need fixing",
  notAddUp: (total: number, price: number) => `The payments come to ${lkr(total)}, but the new price is ${lkr(price)}.`,
  dueError: (date: string) => `Must be before the event on ${date}`,
  whyError: "Say why, in 3 to 1,000 characters.",
  saveError: "That didn't save. Saving needs the backend (EN-03), which isn't connected yet.",
  waiting: "You already sent new terms. Withdraw them on the booking first.",
} as const;

type Props = { params: Promise<{ bookingId: string }>; searchParams: Promise<Record<string, string | undefined>> };

// "Propose new terms" (Figma F65): a new price, the instalments still to pay and the cancellation
// terms, with why. Payments already received can't change. The organiser accepts or declines on
// their booking page (O22); until then the booking keeps its terms (F66).
export default async function ProposeTermsPage({ params, searchParams }: Props) {
  const session = await requireRole("vendor", "freelancer");
  const { bookingId } = await params;
  const query = await searchParams;
  const [item, records] = await Promise.all([getMyRequest(session, bookingId), listMyPaymentRecords(session)]);
  if (!item) notFound();
  const { request, event, organiser } = item;
  if (request.status !== "accepted" || request.completedAt || request.proposedTerms) redirect(routes.vendorArea.booking(request.id));
  const states = paymentStates(request, records, new Date());
  const price = agreedPrice(request);
  const checking = query.check === "1";
  const typedPrice = checking ? (query.price ?? "") : "";
  const newPrice = readLkr(typedPrice);
  const amounts = request.payments.map((p, i) => (states[i]?.state === "paid" ? p.amountLkr : readLkr(query[`pay${i}`] ?? "")));
  const check = checking
    ? checkPayments(
        newPrice,
        request.payments.map((p, i) => ({ ...p, amountLkr: amounts[i], due: states[i]?.state === "paid" ? "" : (query[`due${i}`] ?? p.due) })),
        // an instalment may fall after the event (O22), so only past days are refused here
        "9999-12-31",
        colomboDay(new Date()),
      )
    : { errors: {} as Record<string, string>, total: 0 };
  const errors = check.errors;
  const whyBad = checking && ((query.why ?? "").length < 3 || (query.why ?? "").length > 1000);

  const aside = (
    <Panel title={TEXT.beforeAfter}>
      <PanelRow title={TEXT.price} sub={Number.isFinite(newPrice) && newPrice > 0 ? TEXT.arrow(lkr(price), newPrice.toLocaleString("en-GB")) : lkr(price)} />
      {request.payments.map((p, i) =>
        states[i]?.state === "paid" ? null : (
          <PanelRow
            key={i}
            title={p.label}
            sub={checking && Number.isFinite(amounts[i]) ? TEXT.arrow(lkr(p.amountLkr), amounts[i].toLocaleString("en-GB")) : lkr(p.amountLkr)}
          />
        ),
      )}
      <PanelRow title={TEXT.cancellation} sub={query.cancelChange === "change" ? TEXT.change : TEXT.noChange} />
    </Panel>
  );

  return (
    <Columns aside={aside}>
      <form action={proposeTerms.bind(null, request.id)} className={styles.form}>
        <WorkHead back={routes.vendorArea.booking(request.id)} title={TEXT.title} lede={TEXT.lede(event.title, organiser.name)} />
        {query.error === "save" && (
          <p className={forms.alert} role="alert">
            {TEXT.saveError}
          </p>
        )}
        {checking && (Object.keys(errors).length > 0 || whyBad) && (
          <Banner tone="warn" title={TEXT.fix} detail={errors.total !== undefined ? TEXT.notAddUp(check.total, newPrice) : undefined} />
        )}
        <Card title={TEXT.price}>
          <div className={styles.fields}>
            <label className={forms.field}>
              <span className={forms.label}>{TEXT.current}</span>
              <input readOnly value={lkr(price)} className={forms.input} />
            </label>
            <label className={forms.field}>
              <span className={forms.label}>{TEXT.newPrice}</span>
              <input name="price" required inputMode="numeric" defaultValue={typedPrice || lkr(price)} aria-invalid={errors.price ? true : undefined} className={forms.input} />
              {errors.price && <span className={styles.fieldError}>{errors.price}</span>}
            </label>
          </div>
        </Card>
        <Card title={TEXT.paymentTerms}>
          {request.payments.map((p, i) =>
            states[i]?.state === "paid" ? (
              <Row key={i} title={`${p.label} · ${lkr(p.amountLkr)}`} sub={TEXT.cannotChange(formatShortDate(states[i].paid!.at))} end={<Tag tone="good">{TEXT.received}</Tag>} />
            ) : (
              <div key={i} className={styles.fields}>
                <label className={forms.field}>
                  <span className={forms.label}>{p.label}</span>
                  <span className={styles.withHint}>
                    <input
                      name={`pay${i}`}
                      required
                      inputMode="numeric"
                      defaultValue={checking ? (query[`pay${i}`] ?? "") : lkr(p.amountLkr)}
                      aria-invalid={errors.total !== undefined ? true : undefined}
                      className={forms.input}
                    />
                    <span className={styles.inputHint}>{TEXT.was(p.amountLkr)}</span>
                  </span>
                </label>
                <label className={forms.field}>
                  <span className={forms.label}>{TEXT.dueDate}</span>
                  <input type="date" name={`due${i}`} defaultValue={checking ? (query[`due${i}`] ?? p.due) : p.due} className={forms.input} />
                  {errors[`due${i}`] && <span className={styles.fieldError}>{TEXT.dueError(day(request.date))}</span>}
                </label>
              </div>
            ),
          )}
        </Card>
        <Card title={TEXT.cancellation}>
          <div role="radiogroup" aria-label={TEXT.cancellation} className={styles.rows}>
            <label className={forms.choice}>
              <input type="radio" name="cancelChange" value="keep" defaultChecked={query.cancelChange !== "change"} />
              <span className={forms.choiceTitle}>{TEXT.keep}</span>
              <span className={`${forms.choiceDot} ${styles.dot}`} aria-hidden="true" />
            </label>
            <label className={forms.choice}>
              <input type="radio" name="cancelChange" value="change" defaultChecked={query.cancelChange === "change"} />
              <span className={forms.choiceTitle}>{TEXT.change}</span>
              <span className={`${forms.choiceDot} ${styles.dot}`} aria-hidden="true" />
              <span className={`${forms.choiceMore} ${styles.rows}`}>
                {CANCEL_TERMS.map((t) => (
                  <span key={t.key} className={styles.agree}>
                    <input type="checkbox" name="cancel" value={t.key} defaultChecked={t.key !== "late72"} aria-label={`${t.title}: ${t.detail}`} />
                    {`${t.title}: ${t.detail.toLowerCase()}`}
                  </span>
                ))}
              </span>
            </label>
          </div>
        </Card>
        <section className={styles.card} aria-label={TEXT.why}>
          <label className={forms.field}>
            <span className={forms.label}>{TEXT.why}</span>
            <textarea name="why" rows={3} required minLength={3} maxLength={1000} defaultValue={query.why ?? ""} placeholder={TEXT.whyPlaceholder} aria-invalid={whyBad ? true : undefined} className={forms.input} />
            {whyBad && <span className={styles.fieldError}>{TEXT.whyError}</span>}
          </label>
        </section>
        <div className={`${styles.actions} ${styles.actionsForm}`}>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.send(organiser.name)}
          </button>
          <Link href={routes.vendorArea.booking(request.id)} className={forms.bigButton}>
            {TEXT.cancel}
          </Link>
        </div>
      </form>
    </Columns>
  );
}
