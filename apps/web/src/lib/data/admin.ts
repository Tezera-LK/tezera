import "server-only";
import { cache } from "react";
import { ADMIN_LATER_COUNTS } from "@/lib/data/admin-samples";
import { storedAdminData, updateStoredAdminData } from "@/lib/data/admin-store";
import { storedProfile } from "@/lib/data/profile-store";
import { saveStoredVerification, storedVerification } from "@/lib/data/verification-store";
import type { Verification } from "@/lib/data/portal-types";
import type { AdminData, Report, ReportKind, SupportChat, VerificationRequest, VerificationStatus, VerifiedRole } from "@/lib/data/admin-types";
import type { AdminCounts } from "@/components/portal/nav";
import type { Session } from "@/lib/auth/session";
import { previewMode } from "@/lib/preview";

// What the admin pages call (Reshan's admin wireframe, A01–A31). Pages never touch the store.
//
// STAND-IN until the admin API exists (SP-31 verify API, EN-03 data): sample records from
// admin-samples.ts in preview mode, nothing in other builds, so the live site never shows made-up
// people. Every function takes the session, because the real versions will act as that admin.

const useSamples = previewMode;

// what writes return when there's no backend to write to
export const NO_ADMIN_BACKEND = "The admin tools need the backend (SP-31), which isn't connected yet.";

function isAdmin(session: Session) {
  return session.role === "admin";
}

// Everything the admin store holds, or null outside preview mode. The organiser you can "View as"
// (Islander Events Lanka) keeps its verification in its own store (verification-store.ts); once it has
// sent documents it shows in the admin queue too, so the whole demo path works: the organiser
// uploads on /organiser/verification, an admin decides here, the organiser sees the result.
// cache() compares its arguments by identity, and requireRole makes a new session object on every
// call, so the cache is keyed on the session's plain values instead. The layout and the page then
// share one copy of the store per request.
export function getAdminData(session: Session): Promise<AdminData | null> {
  return adminDataFor(session.userId, session.role);
}

const adminDataFor = cache(async (_userId: string, role: Session["role"]): Promise<AdminData | null> => {
  if (!useSamples || role !== "admin") return null;
  const data = storedAdminData();
  const own = organiserRequest(storedVerification());
  if (own) data.verifications.unshift(own);
  return data;
});

// the id of the "View as" organiser's request in the admin queue
export const ORGANISER_REQUEST_ID = "ver-view-as-organiser";

const ORGANISER_STATUS: Record<Verification["status"], VerificationStatus | null> = {
  "not-started": null,
  pending: "waiting",
  approved: "approved",
  rejected: "rejected",
};

// The organiser's own verification record, shaped as an admin queue item. null before they send anything.
function organiserRequest(v: Verification): VerificationRequest | null {
  const status = ORGANISER_STATUS[v.status];
  if (!status || !v.submittedAt) return null;
  const profile = storedProfile();
  return {
    id: ORGANISER_REQUEST_ID,
    name: profile.name,
    role: "organiser",
    kind: "company",
    document: [...new Set(v.documents.map((d) => d.kind))].join(", ") || "Documents",
    sentAt: v.submittedAt,
    accountMadeAt: v.submittedAt,
    status,
    decidedAt: v.decidedAt,
    decidedBy: v.decidedAt ? "an admin" : null,
    reason: v.reason,
    files: v.documents.map((d) => ({ title: d.kind, meta: d.name })),
    entered: [
      ["Organiser name", profile.name],
      ["Based in", profile.basedIn],
      ["Contact email", profile.email],
      ["Contact phone", profile.phone],
    ],
    checks: [
      { label: "Name matches the account", ok: true },
      { label: "Whole document is readable", ok: true },
      { label: "Not expired", ok: true },
    ],
    note: "",
    earlier: null,
  };
}

// Approve, reject or undo on the organiser's own record (verification-store.ts).
function decideOrganiser(status: Verification["status"], reason: string) {
  const v = storedVerification();
  const decided = status === "approved" || status === "rejected";
  saveStoredVerification({
    ...v,
    status,
    decidedAt: decided ? new Date().toISOString() : null,
    reason,
    documents: v.documents.map((d) => ({ ...d, state: status === "approved" ? "ok" : status === "rejected" ? "fix" : "sent" })),
  });
}

// The numbers on the admin sidebar's pills.
export async function getAdminCounts(session: Session): Promise<AdminCounts | null> {
  const data = await getAdminData(session);
  if (!data) return null;
  return {
    verification: data.verifications.filter((v) => v.status === "waiting").length,
    reports: data.reports.filter((r) => r.status === "open").length,
    support: data.chats.filter((c) => c.status === "open").length,
    ...ADMIN_LATER_COUNTS,
  };
}

// ---------- Verification (A10–A15) ----------

// Organisers are told "usually 1 to 2 working days", vendors and freelancers "3 working days" (A10).
export function promiseDays(role: VerifiedRole) {
  return role === "organiser" ? 2 : 3;
}

export function waitingDays(v: VerificationRequest, now: Date) {
  return Math.floor((now.getTime() - new Date(v.sentAt).getTime()) / (24 * 60 * 60 * 1000));
}

export function isOverdue(v: VerificationRequest, now: Date) {
  return v.status === "waiting" && waitingDays(v, now) >= promiseDays(v.role);
}

// One tab of the queue, oldest first; decided ones newest decision first.
export function filterVerifications(all: VerificationRequest[], status: VerificationStatus, role?: VerifiedRole) {
  const list = all.filter((v) => v.status === status && (!role || v.role === role));
  return status === "waiting"
    ? list.sort((a, b) => a.sentAt.localeCompare(b.sentAt))
    : list.sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""));
}

export async function getVerificationRequest(session: Session, id: string) {
  const data = await getAdminData(session);
  return data?.verifications.find((v) => v.id === id) ?? null;
}

export type AdminWrite = { ok: true } | { ok: false; error: string };

function write(session: Session, change: (data: AdminData) => void): AdminWrite {
  if (!useSamples || !isAdmin(session)) return { ok: false, error: NO_ADMIN_BACKEND };
  updateStoredAdminData(change);
  return { ok: true };
}

function logAction(data: AdminData, what: string, detail: string) {
  data.actions.unshift({ id: `act-${Date.now().toString(36)}`, who: "You", what, detail, at: new Date().toISOString() });
}

const ROLE_WORD: Record<VerifiedRole, string> = { organiser: "Organiser", vendor: "Vendor", freelancer: "Freelancer" };

export function decideVerification(session: Session, id: string, decision: "approved" | "rejected", reason = ""): AdminWrite {
  if (id === ORGANISER_REQUEST_ID) {
    if (!useSamples || !isAdmin(session)) return { ok: false, error: NO_ADMIN_BACKEND };
    if (storedVerification().status !== "pending") return { ok: true };
    decideOrganiser(decision, reason);
    return write(session, (data) => logAction(data, `${decision} ${storedProfile().name}`, "Organiser · documents"));
  }
  return write(session, (data) => {
    const v = data.verifications.find((x) => x.id === id);
    if (!v || v.status !== "waiting") return;
    v.status = decision;
    v.decidedAt = new Date().toISOString();
    v.decidedBy = "You";
    v.reason = reason;
    logAction(data, `${decision === "approved" ? "approved" : "rejected"} ${v.name}`, `${ROLE_WORD[v.role]} · ${v.document}`);
  });
}

// How long after a decision the toast offers Undo (A14). After that, or from an old ?done= link,
// a decision stays as it is.
export const UNDO_MINUTES = 10;

export function canUndo(decidedAt: string | null, now: Date = new Date()) {
  return decidedAt !== null && now.getTime() - Date.parse(decidedAt) <= UNDO_MINUTES * 60_000;
}

// "Undo" on the toast after a decision (A14): back to waiting. Only the admin who decided ("You"),
// and only within UNDO_MINUTES.
export function undoVerification(session: Session, id: string): AdminWrite {
  if (id === ORGANISER_REQUEST_ID) {
    if (!useSamples || !isAdmin(session)) return { ok: false, error: NO_ADMIN_BACKEND };
    const own = storedVerification();
    if (own.status === "pending" || !canUndo(own.decidedAt)) return { ok: true };
    decideOrganiser("pending", "");
    return write(session, (data) => logAction(data, `undid the decision on ${storedProfile().name}`, "Verification"));
  }
  return write(session, (data) => {
    const v = data.verifications.find((x) => x.id === id);
    if (!v || v.status === "waiting" || v.decidedBy !== "You" || !canUndo(v.decidedAt)) return;
    v.status = "waiting";
    v.decidedAt = null;
    v.decidedBy = null;
    v.reason = "";
    logAction(data, `undid the decision on ${v.name}`, "Verification");
  });
}

// ---------- Reports (A20–A26) ----------

// Events and harassment go to the top (A20), then the oldest.
function reportRank(r: Report) {
  if (r.kind === "event") return 0;
  return /harass/i.test(r.mainReason) ? 1 : 2;
}

export function filterReports(all: Report[], tab: "open" | "mine" | "closed", kind?: ReportKind) {
  return all
    .filter((r) => (tab === "closed" ? r.status === "closed" : r.status === "open" && (tab === "open" || r.pickedBy === "me")))
    .filter((r) => !kind || r.kind === kind)
    .sort((a, b) => reportRank(a) - reportRank(b) || a.oldestAt.localeCompare(b.oldestAt));
}

export async function getReport(session: Session, id: string) {
  const data = await getAdminData(session);
  return data?.reports.find((r) => r.id === id) ?? null;
}

export function pickUpReport(session: Session, id: string): AdminWrite {
  return write(session, (data) => {
    const r = data.reports.find((x) => x.id === id);
    if (r && r.status === "open") r.pickedBy = "me";
  });
}

// Dismiss, hide, remove or warn: the report closes with what was done. An event report only offers
// Dismiss (the event itself is unpublished instead), so the other outcomes are refused for it here
// too: a server action is a public URL, and the page's buttons aren't a check.
export function closeReport(session: Session, id: string, outcome: string): AdminWrite {
  return write(session, (data) => {
    const r = data.reports.find((x) => x.id === id);
    if (!r || r.status !== "open") return;
    if (r.kind === "event" && outcome !== "Dismissed") return;
    r.status = "closed";
    r.pickedBy = "me";
    r.outcome = outcome;
    logAction(data, `${outcome.toLowerCase()}: ${r.title}`, "Reports");
  });
}

// Ban (A25): no time limit; the account's reports close too. Only from an open report, as the page
// offers it. `hideAll` is the dialog's "Also hide everything they've posted"; until there's a
// backend to hide posts in, it's kept in the outcome and the action log.
export function banAccount(session: Session, id: string, reason: string, hideAll: boolean): AdminWrite {
  return write(session, (data) => {
    const r = data.reports.find((x) => x.id === id);
    if (!r || r.status !== "open") return;
    if (!data.banned.includes(r.account)) data.banned.push(r.account);
    const outcome = hideAll ? `${r.account} banned, posts hidden` : `${r.account} banned`;
    for (const other of data.reports) {
      if (other.account === r.account && other.status === "open") {
        other.status = "closed";
        other.pickedBy = "me";
        other.outcome = outcome;
      }
    }
    logAction(data, hideAll ? `banned ${r.account} and hid their posts` : `banned ${r.account}`, reason || "Reports");
  });
}

// Unpublish (A23): the event is hidden, nothing is deleted, the report closes.
export function unpublishEvent(session: Session, id: string, reason: string): AdminWrite {
  return write(session, (data) => {
    const r = data.reports.find((x) => x.id === id);
    if (!r?.event || !r.event.published) return;
    r.event.published = false;
    r.status = "closed";
    r.pickedBy = "me";
    r.outcome = "Event unpublished";
    logAction(data, `unpublished ${r.event.name}`, reason || "Reports");
  });
}

// ---------- Support inbox (A30, A31) ----------

export function filterChats(all: SupportChat[], tab: "open" | "waiting" | "solved") {
  return all.filter((c) => c.status === tab).sort((a, b) => lastAt(b).localeCompare(lastAt(a)));
}

export function lastAt(c: SupportChat) {
  return c.messages[c.messages.length - 1]?.at ?? "";
}

export function replyToChat(session: Session, id: string, text: string): AdminWrite {
  return write(session, (data) => {
    const c = data.chats.find((x) => x.id === id);
    if (!c) return;
    c.messages.push({ from: "admin", author: "You · Tezera support", text, at: new Date().toISOString() });
    c.status = "waiting";
    c.assignee = "me";
    logAction(data, `answered ${c.name}`, "Support");
  });
}

export function setChatStatus(session: Session, id: string, status: "open" | "solved"): AdminWrite {
  return write(session, (data) => {
    const c = data.chats.find((x) => x.id === id);
    if (!c) return;
    c.status = status;
    if (status === "solved") logAction(data, `marked ${c.name} solved`, "Support");
  });
}
