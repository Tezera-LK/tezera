import type { OwnQuote, PaymentPart } from "@/lib/data/portal-types";
import { readLkr } from "@/lib/hiring";
import { CANCEL_TERMS, share } from "@/lib/provider-work";
import MaybeLink from "../MaybeLink";
import forms from "../forms.module.css";
import styles from "./Work.module.css";
import { Card } from "./WorkBits";
import { day, lkr } from "./workText";

// The quote form's fields, shared by "Send your own quote" (Figma F09, F55) and "Apply with a quote"
// (F11): price, payment terms, cancellation terms and a message. The field names are the ones
// work-actions.ts reads. Instalments 2 and 3 open under "+ Add an instalment" (a <details>, so it
// works without JavaScript).

export type QuoteQuery = {
  price?: string;
  includes?: string;
  deposit?: string;
  depositDue?: string;
  pay1?: string;
  due1?: string;
  pay2?: string;
  due2?: string;
  pay3?: string;
  due3?: string;
  message?: string;
  cancel?: string;
};

export type QuoteValues = {
  priceText: string;
  priceLkr: number;
  includes: string;
  depositText: string;
  depositShare: string;
  depositDue: string;
  // [amount text, due] for instalments 1–3
  instalments: [string, string][];
  payments: PaymentPart[];
  cancel: string[];
  message: string;
};

const TEXT = {
  price: "Price",
  yourPrice: "Your price",
  includes: "What it includes",
  includesPlaceholder: "300 edited photos, plus a second shooter from 7 PM",
  paymentTerms: "Payment terms",
  replace: "Your terms replace theirs if they accept",
  deposit: "Deposit",
  depositDue: "Deposit due",
  whenAccept: "When they accept",
  daysBefore: (n: number, date: string) => `${n} days before the event (${date})`,
  instalment: (n: number) => `Instalment ${n}`,
  finalInstalment: "Final instalment",
  dueDate: "Due date",
  add: "+ Add an instalment",
  yourQuote: "Your quote",
  onConfirm: "Paid when they confirm",
  cancellation: "Cancellation terms",
  message: "Message to the organiser",
  messagePlaceholder: "Happy to do this. The extra covers a second shooter for the headline sets from 7 PM.",
  attach: "+ Attach file",
  short: (diff: number, should: number) => `${lkr(Math.abs(diff))} ${diff > 0 ? "short" : "over"}. Should be ${lkr(should)}.`,
  dueError: (date: string) => `Must be before the event on ${date}`,
} as const;

const money = (n: number) => (Number.isFinite(n) ? `LKR ${n.toLocaleString("en-GB")}` : "");

// The deposit field's text as an amount: "40%" of the price, or "LKR 78,000".
function depositAmount(text: string, price: number): number {
  return text.trim().endsWith("%") ? Math.round((price * Number(text.replace(/[^\d.]/g, ""))) / 100) : readLkr(text);
}

// What the form shows: what was typed (after a failed send), else your earlier quote, else the
// organiser's own budget and payments to start from.
export function readQuoteQuery(query: QuoteQuery, quote: OwnQuote | null, budget: number, theirs: PaymentPart[]): QuoteValues {
  const typed = query.price !== undefined;
  const start = quote ?? { priceLkr: budget, payments: theirs, cancellation: "", message: "", includes: "" };
  const startDeposit = start.payments[0];
  const priceText = typed ? (query.price ?? "") : money(start.priceLkr);
  const priceLkr = readLkr(priceText);
  const depositText = typed ? (query.deposit ?? "") : startDeposit ? share(startDeposit.amountLkr, start.priceLkr) : "30%";
  const instalments: [string, string][] = typed
    ? [
        [query.pay1 ?? "", query.due1 ?? ""],
        [query.pay2 ?? "", query.due2 ?? ""],
        [query.pay3 ?? "", query.due3 ?? ""],
      ]
    : [0, 1, 2].map((i) => {
        const p = start.payments[i + 1];
        return p ? [money(p.amountLkr), p.due] : ["", ""];
      });
  const deposit = depositAmount(depositText, priceLkr);
  const payments: PaymentPart[] = [
    { label: "Deposit", amountLkr: deposit, due: typed ? (query.depositDue ?? "") : (startDeposit?.due ?? "") },
    ...instalments.flatMap(([amount, due], i): PaymentPart[] =>
      amount || i === 0 ? [{ label: i === 0 && !instalments[1][0] ? "Final instalment" : TEXT.instalment(i + 1), amountLkr: readLkr(amount), due }] : [],
    ),
  ];
  const cancel = typed
    ? (query.cancel ?? "").split(",").filter(Boolean)
    : quote
      ? CANCEL_TERMS.filter((t) => quote.cancellation.toLowerCase().includes(t.text.toLowerCase())).map((t) => t.key)
      : ["late7", "you"];
  return {
    priceText,
    priceLkr,
    includes: typed ? (query.includes ?? "") : (start.includes ?? ""),
    depositText,
    depositShare: Number.isFinite(deposit) && priceLkr > 0 ? share(deposit, priceLkr) : depositText,
    depositDue: payments[0].due,
    instalments,
    payments,
    cancel,
    message: typed ? (query.message ?? "") : start.message,
  };
}

// "2026-12-12" minus n days, or "" when that's already past
function before(date: string, n: number): string {
  const t = Date.parse(`${date}T00:00:00Z`) - n * 86_400_000;
  const out = new Date(t).toISOString().slice(0, 10);
  return t > Date.now() ? out : "";
}

export default function QuoteFields({
  values,
  errors,
  eventDate,
  budgetLine,
  withIncludes = false,
  cancelKeys = ["late7", "late72", "you"],
  messageTitle = TEXT.message,
  attach = false,
  apply = false,
}: {
  values: QuoteValues;
  errors: Record<string, string>;
  eventDate: string;
  budgetLine?: string;
  withIncludes?: boolean;
  cancelKeys?: string[];
  messageTitle?: string;
  attach?: boolean;
  // F11's layout: price and deposit in one "Your quote" card, the deposit due on confirm
  apply?: boolean;
}) {
  const filled = values.instalments.filter(([amount]) => amount).length;
  const lastIndex = Math.max(1, filled);
  const diff = errors.total !== undefined ? Number(errors.total) : 0;
  const dueChoices = [14, 7].map((n) => [n, before(eventDate, n)] as const).filter(([, d]) => d);
  const depositAmountLkr = values.payments[0]?.amountLkr;

  const instalmentRow = (i: number) => {
    const [amount, due] = values.instalments[i - 1];
    const amountError = i === lastIndex && errors.total !== undefined;
    const lastAmount = readLkr(amount);
    return (
      <div key={i} className={styles.fields}>
        <label className={forms.field}>
          <span className={forms.label}>{i === 1 && lastIndex === 1 && apply ? TEXT.finalInstalment : TEXT.instalment(i)}</span>
          <input
            name={`pay${i}`}
            defaultValue={amount}
            inputMode="numeric"
            placeholder="LKR 0"
            required={i === 1}
            aria-invalid={amountError || errors[`pay${i}`] ? true : undefined}
            className={forms.input}
          />
          {amountError && <span className={styles.fieldError}>{TEXT.short(diff, (Number.isFinite(lastAmount) ? lastAmount : 0) + diff)}</span>}
        </label>
        <label className={forms.field}>
          <span className={forms.label}>{TEXT.dueDate}</span>
          <input type="date" name={`due${i}`} defaultValue={due} required={i === 1} aria-invalid={errors[`due${i}`] ? true : undefined} className={forms.input} />
          {errors[`due${i}`] && <span className={styles.fieldError}>{TEXT.dueError(day(eventDate))}</span>}
        </label>
      </div>
    );
  };

  const depositField = (
    <label className={forms.field}>
      <span className={forms.label}>{TEXT.deposit}</span>
      <span className={styles.withHint}>
        <input name="deposit" defaultValue={values.depositText} required aria-invalid={errors.pay0 ? true : undefined} className={forms.input} />
        {Number.isFinite(depositAmountLkr) && values.depositText.includes("%") && <span className={styles.inputHint}>{lkr(depositAmountLkr)}</span>}
      </span>
      {apply && <span className={forms.hint}>{TEXT.onConfirm}</span>}
    </label>
  );
  const more =
    filled > 1 ? (
      [2, 3].filter((i) => values.instalments[i - 1][0]).map(instalmentRow)
    ) : (
      <details className={styles.more}>
        <summary className={styles.addLink}>{TEXT.add}</summary>
        {instalmentRow(2)}
      </details>
    );

  return (
    <>
      {apply ? (
        <Card title={TEXT.yourQuote}>
          <div className={styles.fields}>
            <label className={forms.field}>
              <span className={forms.label}>{TEXT.price}</span>
              <input name="price" defaultValue={values.priceText} inputMode="numeric" required aria-invalid={errors.price ? true : undefined} className={forms.input} />
              {errors.price ? <span className={styles.fieldError}>{errors.price}</span> : budgetLine && <span className={forms.hint}>{budgetLine}</span>}
            </label>
            {depositField}
          </div>
          {instalmentRow(1)}
          {more}
        </Card>
      ) : (
      <>
      <Card title={TEXT.price}>
        <div className={styles.fields}>
          <label className={forms.field}>
            <span className={forms.label}>{TEXT.yourPrice}</span>
            <input name="price" defaultValue={values.priceText} inputMode="numeric" required aria-invalid={errors.price ? true : undefined} className={forms.input} />
            {errors.price ? <span className={styles.fieldError}>{errors.price}</span> : budgetLine && <span className={forms.hint}>{budgetLine}</span>}
          </label>
          {withIncludes && (
            <label className={forms.field}>
              <span className={forms.label}>{TEXT.includes}</span>
              <textarea name="includes" rows={2} maxLength={200} defaultValue={values.includes} placeholder={TEXT.includesPlaceholder} className={`${forms.input} ${styles.shortBox}`} />
            </label>
          )}
        </div>
      </Card>

      <Card title={TEXT.paymentTerms} note={withIncludes ? TEXT.replace : undefined}>
        <div className={styles.fields}>
          {depositField}
          <label className={forms.field}>
            <span className={forms.label}>{TEXT.depositDue}</span>
            <select name="depositDue" defaultValue={values.depositDue} className={forms.input}>
              <option value="">{TEXT.whenAccept}</option>
              {dueChoices.map(([n, d]) => (
                <option key={n} value={d}>
                  {TEXT.daysBefore(n, day(d))}
                </option>
              ))}
              {values.depositDue && !dueChoices.some(([, d]) => d === values.depositDue) && <option value={values.depositDue}>{day(values.depositDue)}</option>}
            </select>
          </label>
        </div>
        {instalmentRow(1)}
        {more}
      </Card>
      </>
      )}

      <Card title={TEXT.cancellation}>
        <div className={styles.rows}>
          {cancelKeys.map((key) => {
            const term = CANCEL_TERMS.find((t) => t.key === key)!;
            return (
              <label key={key} className={`${forms.choice} ${styles.checkChoice}`}>
                <input type="checkbox" name="cancel" value={key} defaultChecked={values.cancel.includes(key)} />
                <span className={forms.choiceText}>
                  <span className={forms.choiceTitle}>{term.title}</span>
                  <span className={styles.rowSub}>{term.detail}</span>
                </span>
                <span className={`${forms.choiceDot} ${styles.dot}`} aria-hidden="true" />
              </label>
            );
          })}
        </div>
      </Card>

      <section className={styles.card} aria-label={messageTitle}>
        <label className={forms.field}>
          <span className={forms.label}>{messageTitle}</span>
          <textarea
            name="message"
            rows={3}
            maxLength={1000}
            defaultValue={values.message}
            placeholder={TEXT.messagePlaceholder}
            aria-invalid={errors.message ? true : undefined}
            className={forms.input}
          />
          {errors.message && <span className={styles.fieldError}>{errors.message}</span>}
        </label>
        {attach && (
          <div className={styles.attachments}>
            {/* files need storage (EN-03) */}
            <MaybeLink className={`${forms.choiceTitle} ${styles.attachChip}`}>{TEXT.attach}</MaybeLink>
          </div>
        )}
      </section>
    </>
  );
}

