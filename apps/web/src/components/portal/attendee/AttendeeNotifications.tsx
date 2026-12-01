import Link from "next/link";
import { markAllAttendeeNotificationsRead, saveHowYouGetThem } from "@/app/(portal)/attendee/notification-actions";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Panel from "@/components/portal/Panel";
import Tabs from "@/components/portal/Tabs";
import Thumb from "@/components/portal/Thumb";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import shell from "@/components/portal/PortalShell.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import { AutoSaveForm } from "@/components/portal/settings/SettingsBits";
import ui from "@/components/portal/ui.module.css";
import type { AttendeeNotification, AttendeeNotificationTab, AttendeeState } from "@/lib/data/attendee-types";
import { daysFrom, formatWhen } from "@/lib/format";
import { routes } from "@/lib/routes";
import styles from "./Attendee.module.css";

const TEXT = {
  title: "Notifications",
  settings: "Settings",
  markAllRead: "Mark all read",
  tabsLabel: "Notification types",
  tabs: { all: "All", changes: "Event changes", reminders: "Reminders", friends: "Friends" },
  today: "Today",
  earlier: "Earlier",
  unread: "Unread",
  sms: "SMS sent",
  none: "Nothing here yet.",
  howTitle: "How you get them",
  how: { push: ["Push and in the app", "All notifications"], sms: ["SMS for urgent ones", "Event cancelled or moved"] },
  saveHow: "Save how you get them",
  always: "Event changes for events you’re going to can’t be switched off.",
} as const;

type TabKey = "all" | AttendeeNotificationTab;
const KEYS: TabKey[] = ["all", "changes", "reminders", "friends"];

// The attendee's notifications (Figma C15): tabs by kind, Today and Earlier, urgent event changes
// highlighted, and how they arrive on the right. The shared /notifications page shows this for
// attendees, as it shows ProviderNotifications for vendors and freelancers.
export default function AttendeeNotifications({ state, list, now, type }: { state: AttendeeState; list: AttendeeNotification[]; now: Date; type?: string }) {
  const tab: TabKey = KEYS.find((k) => k === type) ?? "all";
  const href = (k: TabKey) => (k === "all" ? routes.notifications : `${routes.notifications}?type=${k}`);
  const here = href(tab);
  const shown = list.filter((n) => tab === "all" || n.tab === tab);
  const groups: [string, AttendeeNotification[]][] = [
    [TEXT.today, shown.filter((n) => daysFrom(now, n.at) === 0)],
    [TEXT.earlier, shown.filter((n) => daysFrom(now, n.at) !== 0)],
  ];
  const { channels } = state.settings;

  const aside = (
    <Panel title={TEXT.howTitle}>
      <AutoSaveForm action={saveHowYouGetThem.bind(null, here)} saveLabel={TEXT.saveHow}>
        <div className={provider.stack}>
          {(["push", "sms"] as const).map((key) => (
            <label key={key} className={hiring.whiteRow}>
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{TEXT.how[key][0]}</span>
                <span className={hiring.sub}>{TEXT.how[key][1]}</span>
              </span>
              <span className={forms.switch}>
                <input type="checkbox" name={key} defaultChecked={channels[key]} aria-label={TEXT.how[key][0]} />
              </span>
            </label>
          ))}
        </div>
      </AutoSaveForm>
      <p className={provider.foot}>{TEXT.always}</p>
    </Panel>
  );

  return (
    <Columns aside={aside}>
      <header className={hiring.pageHead}>
        <div className={hiring.pageHeadText}>
          <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        </div>
        <div className={styles.rowActions}>
          <Link href={`${routes.attendeeArea.settings}#notify`} className={`${ui.rowButton} ${ui.rowButtonWhite}`}>
            {TEXT.settings}
          </Link>
          {list.some((n) => n.unread) && (
            <form action={markAllAttendeeNotificationsRead.bind(null, here)}>
              <button type="submit" className={`${ui.rowButton} ${ui.rowButtonWhite}`}>
                {TEXT.markAllRead}
              </button>
            </form>
          )}
        </div>
      </header>
      <Tabs label={TEXT.tabsLabel} current={tab} tabs={KEYS.map((k) => ({ key: k, label: TEXT.tabs[k], href: href(k) }))} />
      {shown.length === 0 && <p className={ui.muted}>{TEXT.none}</p>}
      {groups.map(
        ([title, items]) =>
          items.length > 0 && (
            <section key={title} className={provider.stack} aria-label={title}>
              <h2 className={ui.sectionTitle}>{title}</h2>
              <ul className={ui.rows}>
                {items.map((n) => (
                  <li key={n.id} className={`${provider.bigRow} ${styles.eventRow} ${n.urgent ? styles.urgentRow : ""}`}>
                    <Thumb size={36} shape="round" />
                    <span className={ui.rowText}>
                      <span className={ui.rowTitle}>
                        {n.unread && <span className={shell.srOnly}>{`${TEXT.unread}: `}</span>}
                        {n.title}
                      </span>
                      <span className={hiring.sub}>{n.detail}</span>
                    </span>
                    <span className={styles.rowActions}>
                      <span className={hiring.sub}>{formatWhen(n.at, now)}</span>
                      {n.sms && <Chip tone="warn">{TEXT.sms}</Chip>}
                      {n.unread && <span className={provider.dot} aria-hidden="true" />}
                      {/* event pages (C07, C39, C40), the map (C08) and reviews (C16) are later slices */}
                      <MaybeLink href={n.action.href} className={ui.rowButton}>
                        {n.action.label}
                      </MaybeLink>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </Columns>
  );
}
