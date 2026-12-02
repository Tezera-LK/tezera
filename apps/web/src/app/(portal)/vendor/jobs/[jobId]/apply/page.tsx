import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Columns from "@/components/portal/Columns";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import forms from "@/components/portal/forms.module.css";
import QuoteFields, { readQuoteQuery, type QuoteQuery } from "@/components/portal/vendor/QuoteFields";
import styles from "@/components/portal/vendor/Work.module.css";
import { Banner, Card, Facts, OrganiserCheck, WorkHead } from "@/components/portal/vendor/WorkBits";
import { day, lkr } from "@/components/portal/vendor/workText";
import { requireRole } from "@/lib/auth/session";
import { getMyHireProvider, getMyJob } from "@/lib/data/portal";
import type { OwnQuote } from "@/lib/data/portal-types";
import { colomboDay, formatTime } from "@/lib/format";
import { checkPayments, myQuote, takesQuotes } from "@/lib/provider-work";
import { routes } from "@/lib/routes";
import { applyToJob } from "../../../work-actions";

export const metadata: Metadata = { title: "Apply with a quote" };

const TEXT = {
  title: "Apply with a quote",
  lede: (job: string, organiser: string) => `${job} · ${organiser}`,
  thePost: "The post",
  event: "Event",
  requirements: "Requirements",
  budgetRange: "Budget range",
  deadline: "Quote deadline",
  sees: "The organiser sees",
  meLine: (verified: boolean, rating: number, reviews: number, badge: string | null) =>
    [verified ? "Verified" : "Not verified", `★ ${rating} (${reviews})`, badge].filter(Boolean).join(" · "),
  seesText: "Your profile, portfolio and reviews are shown next to your quote.",
  checkOrganiser: "Check the organiser",
  message: "Message",
  messagePlaceholder: "I shot the TechLK meetup in March (photos in my portfolio). A second shooter and same-night edits are included.",
  notAddUp: "The payments do not add up",
  notAddUpText: (total: number, price: number) => `Deposit and instalments come to ${lkr(total)}, but your price is ${lkr(price)}.`,
  fixFirst: "Some details need fixing",
  fixFirstText: "They're marked below.",
  send: "Send application",
  cancel: "Cancel",
  saveError: "That didn't save. Saving needs the backend (EN-03), which isn't connected yet.",
} as const;

type Props = { params: Promise<{ jobId: string }>; searchParams: Promise<QuoteQuery & { check?: string; error?: string }> };

// "Apply with a quote" (Figma F11): the post in short, your price and payments, the cancellation
// terms and a message, with what the organiser sees beside it. Sending again before the organiser
// decides replaces your quote (F58's "Edit your quote").
export default async function ApplyPage({ params, searchParams }: Props) {
  const session = await requireRole("vendor", "freelancer");
  const { jobId } = await params;
  const query = await searchParams;
  const [item, me] = await Promise.all([getMyJob(session, jobId), getMyHireProvider(session)]);
  if (!item || !me) notFound();
  const { job, event, organiser } = item;
  const mine = myQuote(job, me.id);
  if (!takesQuotes(job) || (mine && mine.status !== "open")) redirect(routes.vendorArea.job(job.id));

  const earlier: OwnQuote | null = mine ? { priceLkr: mine.priceLkr, payments: mine.payments ?? [], cancellation: mine.cancellation ?? "", message: mine.message } : null;
  const start = earlier ?? {
    priceLkr: job.budgetMaxLkr,
    payments: [
      { label: "Deposit", amountLkr: Math.round(job.budgetMaxLkr * 0.3), due: "" },
      { label: "Final instalment", amountLkr: job.budgetMaxLkr - Math.round(job.budgetMaxLkr * 0.3), due: job.date },
    ],
    cancellation: "",
    message: "",
  };
  const values = readQuoteQuery(query, earlier ?? { ...start, cancellation: "Deposit kept if they cancel within 7 days · Full refund if you cancel" }, job.budgetMaxLkr, start.payments);
  if (!earlier && query.price === undefined) values.message = "";
  const checking = query.check === "1";
  const check = checkPayments(values.priceLkr, values.payments, job.date, colomboDay(new Date()));
  const errors = checking ? check.errors : {};
  if (checking && (values.message.length < 3 || values.message.length > 1000)) errors.message = "Write a short message, 3 to 1,000 characters.";

  const aside = (
    <>
      <Panel title={TEXT.sees}>
        <div className={styles.panelRow}>
          <Thumb size={40} shape="round" />
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>{me.name}</span>
            <span className={styles.rowSub}>{TEXT.meLine(me.verified, me.rating, me.reviews, me.badge)}</span>
          </span>
        </div>
        <p className={styles.panelText}>{TEXT.seesText}</p>
      </Panel>
      <OrganiserCheck organiser={organiser} title={TEXT.checkOrganiser} short />
    </>
  );

  return (
    <Columns aside={aside}>
      <form action={applyToJob.bind(null, job.id)} className={styles.form}>
        <WorkHead back={routes.vendorArea.job(job.id)} title={TEXT.title} lede={TEXT.lede(job.title, organiser.name)} />
        {query.error === "save" && (
          <p className={forms.alert} role="alert">
            {TEXT.saveError}
          </p>
        )}
        {checking && errors.total !== undefined ? (
          <Banner tone="warn" title={TEXT.notAddUp} detail={TEXT.notAddUpText(check.total, values.priceLkr)} />
        ) : (
          Object.keys(errors).length > 0 && <Banner tone="warn" title={TEXT.fixFirst} detail={TEXT.fixFirstText} />
        )}
        <Card title={TEXT.thePost} tint>
          <Facts
            rows={[
              [TEXT.event, [event.title, day(job.date), event.venueName].filter(Boolean).join(" · ")],
              [TEXT.requirements, [job.brief.service, job.brief.audience && `for ${job.brief.audience}`, job.brief.deliverables].filter(Boolean).join(", ")],
              [TEXT.budgetRange, `${lkr(job.budgetMinLkr)} – ${job.budgetMaxLkr.toLocaleString("en-GB")}`],
              [TEXT.deadline, `${day(colomboDay(job.closesAt))} · ${formatTime(job.closesAt)}`],
            ]}
          />
        </Card>
        <QuoteFields values={values} errors={errors} eventDate={job.date} cancelKeys={["late7", "you"]} messageTitle={TEXT.message} attach apply />
        <div className={`${styles.actions} ${styles.actionsForm}`}>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.send}
          </button>
          <Link href={routes.vendorArea.job(job.id)} className={forms.bigButton}>
            {TEXT.cancel}
          </Link>
        </div>
      </form>
    </Columns>
  );
}
