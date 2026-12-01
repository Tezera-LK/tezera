"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { REPORT_REASONS, isReportKind, type ReportKind } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { addReport, blockPerson, markConversationReported, markThreadReported } from "@/lib/data/attendee";
import { routes } from "@/lib/routes";

// "Send report" in the Report dialog (Figma C58), from a person's profile (C56), a chat (C52–C55),
// a forum thread (C48) or My reviews (C47).

const r = routes.attendeeArea;

// the word My reports (C69) puts before what was reported: "User · Sanduni Fernando"
const NOUN: Record<ReportKind, string> = { user: "User", event: "Event", post: "Post", message: "Message", review: "Review" };

// What's being reported, as the page knows it. These travel in the form, so each is checked again.
type Subject = { what: string; personId?: string; conversationId?: string; threadId?: string };

// `from` is the page with the dialog open (…?dialog=report), to go back to when the form is wrong.
export async function sendReport(subject: Subject, from: string, form: FormData) {
  const session = await requireRole("attendee");
  // the attendee's pages, or the home feed (C26's Report)
  const here = (from.startsWith("/attendee/") || /^\/dashboard(\?|$)/.test(from)) && !from.includes("//") ? from : r.friends;
  const reason = form.get("reason");
  if (typeof reason !== "string" || !(REPORT_REASONS as readonly string[]).includes(reason)) {
    redirect(`${here}${here.includes("?") ? "&" : "?"}error=reason`);
  }
  const kind = form.get("kind");
  const note = String(form.get("note") ?? "").trim().slice(0, 500);

  await addReport(session, {
    what: `${NOUN[isReportKind(kind) ? kind : "user"]} · ${subject.what.slice(0, 120)}`,
    quote: note ? `“${note}”` : "",
    why: reason,
    at: new Date().toISOString(),
  });
  if (subject.conversationId) await markConversationReported(session, subject.conversationId);
  if (subject.threadId) await markThreadReported(session, subject.threadId);
  if (subject.personId && form.get("block") === "yes") await blockPerson(session, subject.personId, new Date());

  revalidatePath(r.reports);
  revalidatePath(r.friends);
  revalidatePath(r.messages);
  revalidatePath(r.community);
  redirect(`${r.reports}?sent=1`);
}
