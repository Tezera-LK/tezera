"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import {
  banAccount,
  closeReport,
  decideVerification,
  pickUpReport,
  replyToChat,
  setChatStatus,
  undoVerification,
  unpublishEvent,
  type AdminWrite,
} from "@/lib/data/admin";
import { routes } from "@/lib/routes";

// The admin panel's buttons (Reshan's admin wireframe). Each one checks the admin role again:
// a server action is a public URL, so the page's own check isn't enough.

function refresh() {
  // the sidebar's numbers and the overview change with every decision
  revalidatePath(routes.adminTools, "layout");
  // a decision on the "View as" organiser's request shows on their pages too
  revalidatePath(routes.verification);
  revalidatePath(routes.dashboard);
}

function text(form: FormData, name: string, max = 1000) {
  return String(form.get(name) ?? "").trim().slice(0, max);
}

// back to `to`, or to `to` with ?error= when the write failed (no backend outside preview mode)
function finish(result: AdminWrite, to: string, errorTo: string): never {
  refresh();
  redirect(result.ok ? to : `${errorTo}${errorTo.includes("?") ? "&" : "?"}error=backend`);
}

// ---------- Verification (A11–A14) ----------

export async function approveRequest(form: FormData) {
  const session = await requireRole("admin");
  const id = text(form, "id", 100);
  const result = decideVerification(session, id, "approved");
  finish(result, `${routes.adminVerification}?done=${encodeURIComponent(id)}`, routes.adminVerificationRequest(id));
}

export async function rejectRequest(form: FormData) {
  const session = await requireRole("admin");
  const id = text(form, "id", 100);
  const reason = text(form, "reason");
  // the reason is shown to them word for word, so it can't be empty (A12)
  if (!reason) redirect(`${routes.adminVerificationRequest(id)}?dialog=reject&error=reason`);
  const result = decideVerification(session, id, "rejected", reason);
  finish(result, `${routes.adminVerification}?done=${encodeURIComponent(id)}`, routes.adminVerificationRequest(id));
}

export async function undoDecision(form: FormData) {
  const session = await requireRole("admin");
  const id = text(form, "id", 100);
  finish(undoVerification(session, id), routes.adminVerification, routes.adminVerification);
}

// ---------- Reports (A21–A26) ----------

const CLOSE_OUTCOMES: Record<string, string> = {
  dismiss: "Dismissed",
  hide: "Hidden",
  remove: "Removed",
  warn: "Warned",
};

export async function pickUp(form: FormData) {
  const session = await requireRole("admin");
  const id = text(form, "id", 100);
  finish(pickUpReport(session, id), routes.adminReport(id), routes.adminReport(id));
}

export async function actOnReport(form: FormData) {
  const session = await requireRole("admin");
  const id = text(form, "id", 100);
  const outcome = CLOSE_OUTCOMES[text(form, "action", 20)];
  if (!outcome) redirect(routes.adminReport(id));
  finish(closeReport(session, id, outcome), `${routes.adminReports}?done=${encodeURIComponent(id)}`, routes.adminReport(id));
}

export async function banFromReport(form: FormData) {
  const session = await requireRole("admin");
  const id = text(form, "id", 100);
  const reason = text(form, "reason");
  if (!reason) redirect(`${routes.adminReport(id)}?dialog=ban&error=reason`);
  // an unticked checkbox isn't sent at all
  const hideAll = form.get("hideAll") !== null;
  finish(banAccount(session, id, reason, hideAll),`${routes.adminReports}?done=${encodeURIComponent(id)}`, routes.adminReport(id));
}

export async function unpublishFromReport(form: FormData) {
  const session = await requireRole("admin");
  const id = text(form, "id", 100);
  const reason = text(form, "reason");
  if (!reason) redirect(`${routes.adminReport(id)}?dialog=unpublish&error=reason`);
  finish(unpublishEvent(session, id, reason), `${routes.adminReports}?done=${encodeURIComponent(id)}`, routes.adminReport(id));
}

// ---------- Support inbox (A30, A31) ----------

export async function sendReply(form: FormData) {
  const session = await requireRole("admin");
  const id = text(form, "id", 100);
  const message = text(form, "message", 2000);
  if (!message) redirect(`${routes.adminSupportChat(id)}&error=empty`);
  finish(replyToChat(session, id, message), routes.adminSupportChat(id), routes.adminSupportChat(id));
}

export async function markChat(form: FormData) {
  const session = await requireRole("admin");
  const id = text(form, "id", 100);
  const status = text(form, "status", 10) === "open" ? "open" : "solved";
  finish(setChatStatus(session, id, status), routes.adminSupportChat(id), routes.adminSupportChat(id));
}
