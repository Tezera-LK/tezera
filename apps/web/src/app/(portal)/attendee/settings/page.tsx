import type { Metadata } from "next";
import Link from "next/link";
import AudienceSelect from "@/components/portal/attendee/AudienceSelect";
import attendee from "@/components/portal/attendee/Attendee.module.css";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import Choice from "@/components/portal/provider/Choice";
import { AutoSaveForm, LogOutButton } from "@/components/portal/settings/SettingsBits";
import styles from "@/components/portal/settings/Settings.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { DELETE_AFTER_DAYS, LEAVING_REASONS, PRIVACY_KEYS } from "@/lib/attendee";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import type { AttendeeSettings, AttendeeState, Privacy } from "@/lib/data/attendee-types";
import { formatCount, formatShortDate } from "@/lib/format";
import { routes } from "@/lib/routes";
import { saveWhoCanSee } from "../profile/actions";
import {
  changeAttendeePassword,
  confirmAttendeeContactChange,
  deleteMyAccount,
  keepMyAccount,
  requestMyData,
  saveAttendeeNotifications,
  saveAttendeePreferences,
  startAttendeeContactChange,
} from "./actions";

export const metadata: Metadata = { title: "Settings" };

const TEXT = {
  title: "Settings",
  lede: "Privacy, notifications, language and your data",
  privacy: "Privacy",
  savePrivacy: "Save privacy",
  privacyRows: {
    profile: ["Who can see my profile", ""],
    going: ["Going and Interested status", "Private by default"],
    friendsList: ["Friends list", ""],
    eventsAttended: ["Events attended", ""],
    messages: ["Who can message me", "Default: friends"],
  } satisfies Record<keyof Privacy, [string, string]>,
  notifications: "Notifications",
  saveNotifications: "Save notifications",
  alwaysTitle: "Event changes and announcements",
  alwaysText: "Always on in the app · SMS for cancelled or moved events",
  notifyRows: [
    ["reminders", "Event reminders"],
    ["newEvents", "New events from organisers I follow"],
    ["friends", "Friend activity"],
    ["nearby", "Hot events near me"],
  ] satisfies [keyof AttendeeSettings["notify"], string][],
  language: "Language",
  languages: [
    ["en", "English"],
    ["si", "සිංහල"],
    ["ta", "தமிழ்"],
  ],
  theme: "Theme",
  themes: [
    ["light", "Light"],
    ["dark", "Dark"],
    ["system", "System"],
  ],
  later: "coming later",
  account: "Account",
  contact: "Email or phone",
  password: "Password",
  changed: (when: string) => `Changed ${when}`,
  change: "Change ›",
  logOut: "Log out",
  safety: "Safety",
  blocked: "Blocked accounts",
  manage: "Manage ›",
  reports: "My reports",
  openReports: (n: number) => (n === 0 ? "None open" : `${formatCount(n)} open`),
  view: "View ›",
  help: "Help and support",
  yourData: "Your data",
  download: "Download my data",
  downloadText: "A copy of everything, under the PDPA",
  deleteTitle: "Delete my account",
  deleteText: `Permanent after ${DELETE_AFTER_DAYS} days`,
  delete: "Delete",
  saved: {
    notifications: "Notifications saved.",
    contact: "Your email or phone is changed.",
    password: "Your password is changed.",
  } as Record<string, string>,
  dataSaved: (to: string) => `We're putting your file together. The link goes to ${to} within 48 hours.`,
  deleting: (on: string) => `Your account will be deleted on ${on}. Changed your mind?`,
  keep: "Keep my account",
  emptyTitle: "Settings aren't available yet",
  emptyText: "They need the backend (EN-03), which isn't connected yet.",
} as const;

type Query = { dialog?: string; step?: string; error?: string; saved?: string };

// Settings for attendees (Figma C11): privacy, notifications, language and theme, account, safety
// and your data. ?dialog= opens change email or phone (C71), change password (C72), download my
// data (C65), delete account (C66) or log out (C67). Blocked accounts, my reports and help are pages.
export default async function AttendeeSettingsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const query = await searchParams;
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const { settings } = state;
  const r = routes.attendeeArea;
  const open = (name: string) => `${r.settings}?dialog=${name}`;
  const deleteOn = settings.deletionRequestedAt ? new Date(Date.parse(settings.deletionRequestedAt) + DELETE_AFTER_DAYS * 86_400_000).toISOString() : null;

  return (
    <div className={styles.page}>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.lede}</p>
      </header>
      {query.saved && TEXT.saved[query.saved] && (
        <p className={styles.notice} role="status">
          {TEXT.saved[query.saved]}
        </p>
      )}
      {query.saved === "data" && settings.dataRequest && (
        <p className={styles.notice} role="status">
          {TEXT.dataSaved(settings.dataRequest.to)}
        </p>
      )}
      {deleteOn && (
        <form action={keepMyAccount} className={`${styles.notice} ${attendee.choiceRow}`} role="status">
          <span>{TEXT.deleting(formatShortDate(deleteOn))}</span>
          <button type="submit" className={`${ui.rowButton} ${ui.rowButtonWhite}`}>
            {TEXT.keep}
          </button>
        </form>
      )}

      <Section id="privacy" title={TEXT.privacy}>
        <AutoSaveForm action={saveWhoCanSee.bind(null, r.settings)} saveLabel={TEXT.savePrivacy}>
          <div className={styles.card}>
            {PRIVACY_KEYS.map((key) => {
              const [title, detail] = TEXT.privacyRows[key];
              return (
                <label key={key} className={styles.row}>
                  <span className={styles.square} aria-hidden="true" />
                  <span className={ui.rowText}>
                    <span className={ui.rowTitle}>{title}</span>
                    {detail && <span className={styles.small}>{detail}</span>}
                  </span>
                  <AudienceSelect name={key} value={state.privacy[key]} />
                </label>
              );
            })}
          </div>
        </AutoSaveForm>
      </Section>

      <Section id="notify" title={TEXT.notifications}>
        <AutoSaveForm action={saveAttendeeNotifications} saveLabel={TEXT.saveNotifications}>
          <div className={styles.card}>
            <Row title={TEXT.alwaysTitle} detail={TEXT.alwaysText} />
            {TEXT.notifyRows.map(([key, title]) => (
              <label key={key} className={styles.row}>
                <span className={styles.square} aria-hidden="true" />
                <span className={ui.rowText}>
                  <span className={ui.rowTitle}>{title}</span>
                </span>
                <span className={forms.switch}>
                  <input type="checkbox" name={key} defaultChecked={settings.notify[key]} aria-label={title} />
                </span>
              </label>
            ))}
          </div>
        </AutoSaveForm>
      </Section>

      <div className={styles.pair}>
        <Preference title={TEXT.language} name="language" options={TEXT.languages} current={settings.language} enabled={["en"]} />
        <Preference title={TEXT.theme} name="theme" options={TEXT.themes} current={settings.theme} enabled={["light"]} />
      </div>

      <Section id="account" title={TEXT.account}>
        <div className={styles.card}>
          <Row title={TEXT.contact} detail={[settings.email, settings.phone].filter(Boolean).join(" · ")} action={<DialogLink href={open("contact")} label={TEXT.change} />} />
          <Row title={TEXT.password} detail={TEXT.changed(formatShortDate(settings.passwordChangedAt))} action={<DialogLink href={open("password")} label={TEXT.change} />} />
          <ArrowRow href={open("logout")} title={TEXT.logOut} dialog />
        </div>
      </Section>

      <Section id="safety" title={TEXT.safety}>
        <div className={styles.card}>
          <Row title={TEXT.blocked} detail={formatCount(state.blocked.length)} action={<Link href={r.blocked} className={styles.rowLink}>{TEXT.manage}</Link>} />
          <Row
            title={TEXT.reports}
            detail={TEXT.openReports(state.reports.filter((x) => x.status === "open").length)}
            action={<Link href={r.reports} className={styles.rowLink}>{TEXT.view}</Link>}
          />
          <ArrowRow href={r.help} title={TEXT.help} />
        </div>
      </Section>

      <Section id="data" title={TEXT.yourData}>
        <div className={styles.card}>
          <ArrowRow href={open("data")} title={TEXT.download} detail={TEXT.downloadText} dialog />
          <Row title={TEXT.deleteTitle} detail={TEXT.deleteText} action={<DialogLink href={open("delete")} label={TEXT.delete} />} />
        </div>
      </Section>

      {query.dialog === "contact" && <ContactDialog settings={settings} codeStep={query.step === "code"} error={query.error} />}
      {query.dialog === "password" && <PasswordDialog error={query.error} />}
      {query.dialog === "data" && <DataDialog state={state} error={query.error} />}
      {query.dialog === "delete" && <DeleteDialog error={query.error} />}
      {query.dialog === "logout" && (
        <Dialog title={DIALOG.logOutTitle} closeHref={r.settings} closeLabel={DIALOG.close} narrow>
          <p className={tables.panelText}>{DIALOG.logOutText}</p>
          <div className={tables.dialogActions}>
            <CancelLink />
            <LogOutButton label={DIALOG.logOut} />
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section className={tables.section} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={ui.sectionTitle}>
        {title}
      </h2>
      {children}
    </section>
  );
}

// One pale row: a square, a title and a line, and something on the right.
function Row({ title, detail, action }: { title: string; detail?: string; action?: React.ReactNode }) {
  return (
    <div className={styles.row}>
      <span className={styles.square} aria-hidden="true" />
      <span className={ui.rowText}>
        <span className={ui.rowTitle}>{title}</span>
        {detail && <span className={styles.small}>{detail}</span>}
      </span>
      {action}
    </div>
  );
}

// A whole row that's a link, with › on the right ("Log out", "Help and support").
function ArrowRow({ href, title, detail, dialog }: { href: string; title: string; detail?: string; dialog?: boolean }) {
  return (
    <Link href={href} scroll={dialog ? false : undefined} className={`${styles.row} ${styles.rowAsLink}`}>
      <span className={styles.square} aria-hidden="true" />
      <span className={ui.rowText}>
        <span className={ui.rowTitle}>{title}</span>
        {detail && <span className={styles.small}>{detail}</span>}
      </span>
      <span className={styles.arrow} aria-hidden="true">
        ›
      </span>
    </Link>
  );
}

function DialogLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} scroll={false} className={styles.rowLink}>
      {label}
    </Link>
  );
}

// Language or Theme: pills, the current one filled. Only English and Light exist so far.
function Preference({ title, name, options, current, enabled }: { title: string; name: "language" | "theme"; options: readonly (readonly string[])[]; current: string; enabled: string[] }) {
  return (
    <section className={styles.card} aria-label={title}>
      <h2 className={hiring.cardTitle}>{title}</h2>
      <form action={saveAttendeePreferences} className={styles.pills}>
        {options.map(([value, label]) => (
          <button
            key={value}
            type="submit"
            name={name}
            value={value}
            className={`${styles.pill} ${current === value ? styles.pillOn : ""}`}
            aria-pressed={current === value}
            disabled={!enabled.includes(value)}
            title={enabled.includes(value) ? undefined : TEXT.later}
          >
            {label}
          </button>
        ))}
      </form>
    </section>
  );
}

const DIALOG = {
  close: "Close",
  cancel: "Cancel",
  contactTitle: "Change email or phone",
  contactSubtitle: "We send a code to the new one to check it’s yours",
  current: "Current",
  next: "New email or phone",
  password: "Password",
  confirm: "To confirm it’s you",
  sendCode: "Send code",
  codeTitle: "Enter the code",
  codeSubtitle: (to: string) => `Code sent to ${to}`,
  code: "Code",
  devCode: "Preview: any 6 digits work, as no code is really sent (EN-04).",
  verify: "Verify and save",
  passwordTitle: "Change password",
  currentPassword: "Current password",
  newPassword: "New password",
  rules: "At least 8 characters, with a number",
  again: "Repeat new password",
  otherDevices: "Log out on other devices",
  savePassword: "Save password",
  dataTitle: "Download my data",
  dataSubtitle: "Your rights under Sri Lanka’s Personal Data Protection Act",
  dataText: "We put together a file with your profile, events, friends, messages, posts and reviews. It can take up to 48 hours.",
  sendTo: "Send the link to",
  json: "JSON",
  pdf: "PDF summary",
  format: "File type",
  requestData: "Request my data",
  deleteTitle: "Delete your account?",
  deleteSubtitle: "You have 30 days to change your mind by logging back in",
  deleteWarn1: "This removes your profile, friends, messages and reviews",
  deleteWarn2: "Posts on boards show “Deleted user”. This can’t be undone after 30 days.",
  why: "Why are you leaving? (optional)",
  pickReason: "Pick a reason",
  typeDelete: "Type DELETE to confirm",
  copyFirst: "Email me a copy of my data first",
  keep: "Keep my account",
  deleteAccount: "Delete account",
  logOutTitle: "Log out of Tezera?",
  logOutText: "You’ll still get SMS for urgent event changes. Push notifications stop on this device.",
  logOut: "Log out",
  errors: {
    contact: "An email like name@example.com, or a phone like +94 71 234 5678.",
    password: "Type your password to confirm.",
    code: "The code is 6 digits.",
    current: "Type your current password.",
    rules: "Use 8 or more characters, with a number.",
    match: "The two new passwords don't match.",
    same: "The new password is the same as the current one.",
    to: "An email like name@example.com.",
    confirm: "Type DELETE in capitals to confirm.",
    reason: "Pick one of the reasons, or leave it blank.",
  } as Record<string, string>,
} as const;

const close = routes.attendeeArea.settings;

function CancelLink({ label = DIALOG.cancel }: { label?: string }) {
  return (
    <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
      {label}
    </Link>
  );
}

function ErrorLine({ error }: { error?: string }) {
  const message = error ? DIALOG.errors[error] : undefined;
  return message ? (
    <p className={forms.error} role="alert">
      {message}
    </p>
  ) : null;
}

// "Change email or phone" (Figma C71), then the code step.
function ContactDialog({ settings, codeStep, error }: { settings: AttendeeSettings; codeStep: boolean; error?: string }) {
  if (codeStep && settings.pendingContact) {
    return (
      <Dialog title={DIALOG.codeTitle} subtitle={DIALOG.codeSubtitle(settings.pendingContact)} closeHref={close} closeLabel={DIALOG.close} narrow>
        <form action={confirmAttendeeContactChange} className={tables.dialogForm}>
          <label className={forms.field}>
            <span className={forms.label}>{DIALOG.code}</span>
            <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required className={forms.input} aria-invalid={Boolean(error) || undefined} />
            <span className={forms.hint}>{DIALOG.devCode}</span>
          </label>
          <ErrorLine error={error} />
          <div className={tables.dialogActions}>
            <CancelLink />
            <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
              {DIALOG.verify}
            </button>
          </div>
        </form>
      </Dialog>
    );
  }
  return (
    <Dialog title={DIALOG.contactTitle} subtitle={DIALOG.contactSubtitle} closeHref={close} closeLabel={DIALOG.close} narrow>
      <form action={startAttendeeContactChange} className={tables.dialogForm}>
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG.current}</span>
          <input value={settings.email} readOnly className={`${forms.input} ${hiring.readOnly}`} />
        </label>
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG.next}</span>
          <input name="contact" required autoComplete="email" className={forms.input} aria-invalid={error === "contact" || undefined} />
        </label>
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG.password}</span>
          <input name="password" type="password" required autoComplete="current-password" className={forms.input} aria-invalid={error === "password" || undefined} />
          <span className={forms.hint}>{DIALOG.confirm}</span>
        </label>
        <ErrorLine error={error} />
        <div className={tables.dialogActions}>
          <CancelLink />
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {DIALOG.sendCode}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// "Change password" (Figma C72).
function PasswordDialog({ error }: { error?: string }) {
  return (
    <Dialog title={DIALOG.passwordTitle} closeHref={close} closeLabel={DIALOG.close} narrow>
      <form action={changeAttendeePassword} className={tables.dialogForm}>
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG.currentPassword}</span>
          <input name="current" type="password" required autoComplete="current-password" className={forms.input} aria-invalid={error === "current" || undefined} />
        </label>
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG.newPassword}</span>
          <input name="next" type="password" required minLength={8} autoComplete="new-password" className={forms.input} aria-invalid={error === "rules" || error === "same" || undefined} />
          <span className={forms.hint}>{DIALOG.rules}</span>
        </label>
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG.again}</span>
          <input name="again" type="password" required autoComplete="new-password" className={forms.input} aria-invalid={error === "match" || undefined} />
        </label>
        <Choice type="checkbox" name="otherDevices" value="on" title={DIALOG.otherDevices} />
        <ErrorLine error={error} />
        <div className={tables.dialogActions}>
          <CancelLink />
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {DIALOG.savePassword}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// "Download my data" (Figma C65).
function DataDialog({ state, error }: { state: AttendeeState; error?: string }) {
  return (
    <Dialog title={DIALOG.dataTitle} subtitle={DIALOG.dataSubtitle} closeHref={close} closeLabel={DIALOG.close} narrow>
      <form action={requestMyData} className={tables.dialogForm}>
        <p className={tables.panelText}>{DIALOG.dataText}</p>
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG.sendTo}</span>
          <input name="to" type="email" required defaultValue={state.settings.email} autoComplete="email" className={forms.input} aria-invalid={error === "to" || undefined} />
        </label>
        <fieldset className={hiring.plainFieldset}>
          <legend className={forms.label}>{DIALOG.format}</legend>
          <div className={hiring.chipRow}>
            <label className={hiring.filterPill}>
              <input type="radio" name="format" value="json" defaultChecked />
              <span>{DIALOG.json}</span>
            </label>
            <label className={hiring.filterPill}>
              <input type="radio" name="format" value="pdf" />
              <span>{DIALOG.pdf}</span>
            </label>
          </div>
        </fieldset>
        <ErrorLine error={error} />
        <div className={tables.dialogActions}>
          <CancelLink />
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {DIALOG.requestData}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// "Delete your account?" (Figma C66). Needs DELETE typed; the reason is optional.
function DeleteDialog({ error }: { error?: string }) {
  return (
    <Dialog title={DIALOG.deleteTitle} subtitle={DIALOG.deleteSubtitle} closeHref={close} closeLabel={DIALOG.close} narrow>
      <form action={deleteMyAccount} className={tables.dialogForm}>
        <div className={attendee.warnBox}>
          <strong>{DIALOG.deleteWarn1}</strong>
          <span>{DIALOG.deleteWarn2}</span>
        </div>
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG.why}</span>
          <select name="reason" defaultValue="" className={forms.input} aria-invalid={error === "reason" || undefined}>
            <option value="">{DIALOG.pickReason}</option>
            {LEAVING_REASONS.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG.typeDelete}</span>
          <input name="confirm" required autoComplete="off" spellCheck={false} className={forms.input} aria-invalid={error === "confirm" || undefined} />
        </label>
        <Choice type="checkbox" name="copy" value="on" title={DIALOG.copyFirst} />
        <ErrorLine error={error} />
        <div className={tables.dialogActions}>
          <CancelLink label={DIALOG.keep} />
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonDanger}`}>
            {DIALOG.deleteAccount}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
