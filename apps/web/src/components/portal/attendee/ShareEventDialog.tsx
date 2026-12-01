import Link from "next/link";
import MaybeLink from "@/components/portal/MaybeLink";
import Thumb from "@/components/portal/Thumb";
import CopyLink from "@/components/portal/events/CopyLink";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import type { FeedEvent } from "@/lib/data/attendee-types";
import { day } from "@/lib/provider";
import { routes } from "@/lib/routes";
import styles from "./Attendee.module.css";

const TEXT = {
  title: (name: string) => `Share ${name}`,
  sub: "The link shows a preview image with the date and venue",
  close: "Close",
  link: "Link",
  copy: "Copy",
  copied: "Copied",
  whatsapp: "WhatsApp",
  story: "Instagram story",
  friend: "Send to a friend",
  more: "More",
  storyNote: "Instagram story makes an image sized for stories, with the event link as a sticker.",
  message: (name: string, link: string) => `${name}: ${link}`,
} as const;

// Share an event (Figma C24 from a card, C81 from a promo, C80 from the event page): a preview, its short link with Copy,
// and where to send it. Short tzra.lk links are US-C15-T4, not live yet; the Instagram story and
// the phone's own share sheet need the app.
// Takes only what it shows, so the event page (C80) can pass its own event too.
export default function ShareEventDialog({ event: e, closeHref }: { event: Pick<FeedEvent, "title" | "date" | "venue" | "shortLink">; closeHref: string }) {
  const url = `https://${e.shortLink}`;
  return (
    <Dialog title={TEXT.title(e.title)} subtitle={TEXT.sub} closeHref={closeHref} closeLabel={TEXT.close} narrow>
      <div className={provider.greyRow}>
        <Thumb size={56} height={56} radius={10} />
        <span className={ui.rowText}>
          <span className={ui.rowTitle}>{e.title}</span>
          <span className={hiring.sub}>{`${day(e.date)} · ${e.venue}`}</span>
          <span className={hiring.sub}>{e.shortLink}</span>
        </span>
      </div>
      <div className={forms.field}>
        <span className={forms.label}>{TEXT.link}</span>
        <div className={`${provider.greyRow} ${styles.eventRow}`}>
          <span className={ui.rowText}>{e.shortLink}</span>
          <CopyLink path={url} label={TEXT.copy} copied={TEXT.copied} />
        </div>
      </div>
      <div className={styles.shareButtons}>
        <a href={`https://wa.me/?text=${encodeURIComponent(TEXT.message(e.title, url))}`} target="_blank" rel="noopener noreferrer" className={ui.wideButton}>
          {TEXT.whatsapp}
        </a>
        <MaybeLink className={ui.wideButton}>{TEXT.story}</MaybeLink>
        <Link href={routes.attendeeArea.messages} className={ui.wideButton}>
          {TEXT.friend}
        </Link>
        <MaybeLink className={ui.wideButton}>{TEXT.more}</MaybeLink>
      </div>
      <p className={provider.foot}>{TEXT.storyNote}</p>
    </Dialog>
  );
}
