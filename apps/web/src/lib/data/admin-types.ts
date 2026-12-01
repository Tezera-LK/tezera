// The admin panel's records (Reshan's admin wireframe, A01–A31). Shapes only; the sample values are
// in admin-samples.ts and the functions pages call are in admin.ts.

// The three roles an admin verifies (PRD AC-08, AC-09). Attendees aren't verified.
export type VerifiedRole = "organiser" | "vendor" | "freelancer";

export type VerificationStatus = "waiting" | "approved" | "rejected";

// One uploaded file, e.g. "Business registration certificate · PDF · page 1 of 1".
export type VerificationFile = { title: string; meta: string };

// One line of "Check before approving" (A11): ok = ticked, note = what looks wrong.
export type VerificationCheck = { label: string; ok: boolean; note?: string };

// An earlier rejected attempt, shown when the documents were sent again (A15).
export type EarlierAttempt = { by: string; at: string; reason: string };

// One verification request in the queue (A10) and its review page (A11).
export type VerificationRequest = {
  id: string;
  name: string;
  role: VerifiedRole;
  // the line under the name, after the role: "company", "makeup artist", "food"
  kind: string;
  // the queue's "Document" column: "Business registration", "NIC"
  document: string;
  sentAt: string;
  accountMadeAt: string;
  status: VerificationStatus;
  decidedAt: string | null;
  decidedBy: string | null;
  // the rejection reason, shown to the user word for word
  reason: string;
  files: VerificationFile[];
  // "What they entered": label and value pairs
  entered: [string, string][];
  checks: VerificationCheck[];
  // "Their note to the admin"
  note: string;
  earlier: EarlierAttempt | null;
};

export type ReportKind = "event" | "review" | "user" | "message" | "thread" | "stall" | "comment";
export type ReportStatus = "open" | "closed";

// One reporter's words (A21), or for an event one reason with how many chose it (A22).
export type ReportVoice = { who: string; reason: string; quote: string };

// The reported review, message, post or comment itself, as the admin sees it.
export type ReportedContent = { author: string; meta: string; stars?: number; text: string; where: string };

// The reported event (A22): what it is and who an unpublish would affect.
export type ReportedEvent = {
  name: string;
  when: string;
  where: string;
  published: boolean;
  organiser: string;
  organiserMeta: string;
  organiserVerified: boolean;
  tags: string[];
  affects: [string, string][];
  linkedChatId: string | null;
};

// One item in the reports queue (A20): several reports of the same thing are grouped into one.
export type Report = {
  id: string;
  kind: ReportKind;
  // "What was reported", and the small line under it
  title: string;
  byline: string;
  mainReason: string;
  count: number;
  oldestAt: string;
  status: ReportStatus;
  // "me" = the signed-in admin; another admin's name; null = nobody yet
  pickedBy: string | null;
  // what happened, once closed: "Dismissed", "kasun_92 banned"…
  outcome: string | null;
  // the account an admin would ban from this report
  account: string;
  voices: ReportVoice[];
  content: ReportedContent | null;
  event: ReportedEvent | null;
  // "About kasun_92": label and value pairs
  about: [string, string][];
  // a warning the panel shows, e.g. "Looks like a fake account"
  flag: { title: string; text: string } | null;
};

export type SupportStatus = "open" | "waiting" | "solved";

export type SupportMessage = { from: "them" | "admin"; author: string; text: string; at: string };

// A link in the support chat's side panel: a report or a verification request.
export type SupportLink = { label: string; title: string; detail: string; href: string };

// One "Message Tezera support" chat (A30).
export type SupportChat = {
  id: string;
  name: string;
  // "Vendor · not verified"
  meta: string;
  // "Vendor · food · Colombo", over the conversation
  headline: string;
  status: SupportStatus;
  // "me", another admin's name, or null (not answered yet)
  assignee: string | null;
  messages: SupportMessage[];
  about: [string, string][];
  links: SupportLink[];
};

// One row of "Recent admin actions" (A01).
export type AdminAction = { id: string; who: string; what: string; detail: string; at: string };

// One admin in "Team today" (A01).
export type AdminTeammate = { name: string; doing: string; online: boolean };

// The read-only numbers page (A03).
export type PlatformNumbers = {
  stats: { value: string; label: string }[];
  accountsPerWeek: { label: string; value: number }[];
  byRole: { label: string; value: number }[];
  reportsPerWeek: { label: string; value: number }[];
  busiest: { name: string; detail: string }[];
};

// Everything the admin store keeps.
export type AdminData = {
  verifications: VerificationRequest[];
  reports: Report[];
  chats: SupportChat[];
  actions: AdminAction[];
  banned: string[];
};
