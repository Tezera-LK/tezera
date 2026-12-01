import Link from "next/link";
import { sendReport } from "@/app/(portal)/attendee/report-actions";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import Choice from "@/components/portal/provider/Choice";
import tables from "@/components/portal/tables.module.css";
import { REPORT_KINDS, REPORT_REASONS, type ReportKind } from "@/lib/attendee";
import styles from "./Attendee.module.css";

const TEXT = {
  title: "Report",
  sub: "An admin looks at it. The person isn’t told who reported them.",
  close: "Close",
  what: "What are you reporting?",
  why: "Why?",
  reasonError: "Pick a reason.",
  more: "Tell us more (optional)",
  alsoBlock: "Also block this person",
  cancel: "Cancel",
  send: "Send report",
} as const;

type ReportDialogProps = {
  // what My reports (C69) will call it, and who or which chat it's about
  subject: { what: string; personId?: string; conversationId?: string; threadId?: string };
  // the page with this dialog open, and the same page closed
  here: string;
  closeHref: string;
  // which "What are you reporting?" pill starts picked
  kind: ReportKind;
  // offers "Also block this person" when there is one person to block
  canBlock: boolean;
  error?: string;
};

// The Report dialog (Figma C58), opened with ?dialog=report from a person's profile (C56) or a chat
// (C52–C55). Sending it lands on My reports (C69).
export default function ReportDialog({ subject, here, closeHref, kind, canBlock, error }: ReportDialogProps) {
  return (
    <Dialog title={TEXT.title} subtitle={TEXT.sub} closeHref={closeHref} closeLabel={TEXT.close} narrow>
      <form action={sendReport.bind(null, subject, here)} className={tables.dialogForm}>
        <fieldset className={hiring.plainFieldset}>
          <legend className={forms.label}>{TEXT.what}</legend>
          <div className={styles.choicePills}>
            {(Object.keys(REPORT_KINDS) as ReportKind[]).map((k) => (
              <label key={k} className={styles.choicePill}>
                <input type="radio" name="kind" value={k} defaultChecked={k === kind} />
                {REPORT_KINDS[k]}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className={hiring.plainFieldset}>
          <legend className={forms.label}>{TEXT.why}</legend>
          {REPORT_REASONS.map((reason) => (
            <Choice key={reason} type="radio" name="reason" value={reason} title={reason} required />
          ))}
        </fieldset>
        {error === "reason" && <p className={forms.error}>{TEXT.reasonError}</p>}
        <label className={forms.field}>
          <span className={forms.label}>{TEXT.more}</span>
          <textarea name="note" rows={3} maxLength={500} className={forms.input} />
        </label>
        {canBlock && <Choice type="checkbox" name="block" value="yes" title={TEXT.alsoBlock} />}
        <div className={tables.dialogActions}>
          <Link href={closeHref} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.cancel}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.send}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
