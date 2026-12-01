import Link from "next/link";
import { commentFromFeed, likeFromFeed } from "@/app/(portal)/attendee/home-actions";
import MaybeLink from "@/components/portal/MaybeLink";
import Thumb from "@/components/portal/Thumb";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import shell from "@/components/portal/PortalShell.module.css";
import provider from "@/components/portal/provider/Provider.module.css";
import ui from "@/components/portal/ui.module.css";
import { compactCount } from "@/lib/attendee";
import type { AttendeeState, Promo } from "@/lib/data/attendee-types";
import { formatWhen } from "@/lib/format";
import { ViewSwitch, feedHref, type HomeQuery } from "./FeedBits";
import ReportDialog from "./ReportDialog";
import styles from "./Attendee.module.css";

const TEXT = {
  hint: "▼ for the next one · Event › for the event",
  filters: "Filters",
  video: (duration: string) => `Promo · ${duration}`,
  photos: "Photos",
  photoOf: (n: number, of: number) => `${n} / ${of}`,
  prevPhoto: "Previous photo",
  nextPhoto: "Next photo",
  play: "Videos play once storage is connected (EN-03).",
  following: "Following",
  event: "Event ›",
  previous: "Previous promo",
  next: "Next promo",
  like: (n: string) => `Like, ${n} likes`,
  unlike: (n: string) => `Take back your like, ${n} likes`,
  comments: (n: number) => `Comments, ${n}`,
  share: "Share",
  report: "Report",
  upNext: (p: Promo) => `${p.kind === "video" ? "Promo" : TEXT.photos} · ${p.name}`,
  eventTitle: "Event page",
  eventText: (title: string) => `Opens the ${title} event page, with all the details and its promo album.`,
  none: "No promos from organisers you follow yet.",
  // C25
  close: "Close",
  commentsTitle: "Comments",
  commentsSub: (name: string, event: string, n: number) => `${name} · ${event} · ${n} ${n === 1 ? "comment" : "comments"}`,
  organiser: "organiser",
  noComments: "No comments yet. Say something.",
  write: "Write a comment…",
  post: "Post",
} as const;

// The Promos view of the home feed (Figma C26 a video, C77 a set of photos): one promo at a time
// with ▲ and ▼ to move between them, ‹ › through photos, and Like, Comments (C25), Share (C81) and
// Report (C58) beside it. Opening the event (Figma's swipe left) waits for the event pages (C07).
export default function PromoViewer({ state, now, query }: { state: AttendeeState; now: Date; query: HomeQuery }) {
  const promos = state.promos;
  if (promos.length === 0) {
    return (
      <>
        <ViewSwitch query={query} current="promos" />
        <p className={ui.muted}>{TEXT.none}</p>
      </>
    );
  }
  const index = Math.max(0, promos.findIndex((p) => p.id === query.p));
  const p = promos[index];
  const prev = promos[index - 1];
  const next = promos[index + 1];
  const photo = p.kind === "photos" ? Math.min(Math.max(Number(query.photo) || 1, 1), p.photos) : 0;
  const here = feedHref(query, { view: "promos", p: p.id });
  const eventTitle = state.feed.find((e) => e.id === p.eventId)?.title ?? "";

  return (
    <>
      <div className={styles.promoTop}>
        <ViewSwitch query={query} current="promos" />
        <span className={hiring.sub}>{TEXT.hint}</span>
        <Link href={feedHref(query, { view: null, p: null, photo: null, dialog: "filters" })} className={`${ui.rowButton} ${ui.rowButtonWhite}`}>
          {TEXT.filters}
        </Link>
      </div>

      <div className={styles.promoLayout}>
        <article className={styles.promoStage} aria-label={p.name}>
          <div className={styles.promoLabel}>
            <span className={`${ui.chip} ${styles.pictureChip}`}>{p.kind === "video" ? TEXT.video(p.duration) : TEXT.photos}</span>
            {p.kind === "photos" && <span className={`${ui.chip} ${styles.pictureChip}`}>{TEXT.photoOf(photo, p.photos)}</span>}
          </div>
          {p.kind === "video" ? (
            <span className={styles.playButton} title={TEXT.play}>
              <span aria-hidden="true">▶</span>
              <span className={shell.srOnly}>{TEXT.play}</span>
            </span>
          ) : (
            <div className={styles.photoArrows}>
              {photo > 1 ? (
                <Link href={feedHref(query, { view: "promos", p: p.id, photo: String(photo - 1) })} className={styles.roundButton} aria-label={TEXT.prevPhoto}>
                  ‹
                </Link>
              ) : (
                <span />
              )}
              {photo < p.photos && (
                <Link href={feedHref(query, { view: "promos", p: p.id, photo: String(photo + 1) })} className={styles.roundButton} aria-label={TEXT.nextPhoto}>
                  ›
                </Link>
              )}
            </div>
          )}
          <div className={styles.promoInfo}>
            <span className={styles.byline}>
              <Thumb size={32} shape="round" />
              <span className={ui.rowTitle}>{p.verified ? `${p.organiser} ✓` : p.organiser}</span>
              {p.following && <span className={`${ui.chip} ${ui.chipSoft}`}>{TEXT.following}</span>}
              <span className={hiring.sub}>{formatWhen(p.at, now)}</span>
            </span>
            <p className={provider.foot}>{p.text}</p>
            <div className={`${provider.greyRow} ${styles.eventRow}`}>
              <Thumb size={32} radius={6} />
              <span className={ui.rowText}>
                <span className={ui.rowTitle}>{eventTitle}</span>
                <span className={hiring.sub}>{p.eventLine}</span>
              </span>
              {/* event pages (C07, C30, C75) are a later slice */}
              <MaybeLink className={ui.textLink}>{TEXT.event}</MaybeLink>
            </div>
          </div>
        </article>

        <div className={styles.promoActions}>
          {prev ? (
            <Link href={feedHref(query, { view: "promos", p: prev.id, photo: null })} className={styles.roundButton} aria-label={TEXT.previous}>
              ▲
            </Link>
          ) : (
            <span className={`${styles.roundButton} ${styles.faded}`} aria-hidden="true">
              ▲
            </span>
          )}
          {next ? (
            <Link href={feedHref(query, { view: "promos", p: next.id, photo: null })} className={styles.roundButton} aria-label={TEXT.next}>
              ▼
            </Link>
          ) : (
            <span className={`${styles.roundButton} ${styles.faded}`} aria-hidden="true">
              ▼
            </span>
          )}
          <form action={likeFromFeed.bind(null, p.id, here)} className={styles.promoAction}>
            <button type="submit" aria-pressed={p.liked} className={`${styles.roundButton} ${p.liked ? styles.roundButtonOn : ""}`} aria-label={p.liked ? TEXT.unlike(compactCount(p.likes)) : TEXT.like(compactCount(p.likes))}>
              ♡
            </button>
            <span aria-hidden="true">{compactCount(p.likes)}</span>
          </form>
          <span className={styles.promoAction}>
            <Link href={feedHref(query, { view: "promos", p: p.id, dialog: "comments" })} scroll={false} className={styles.roundButton} aria-label={TEXT.comments(p.commentCount)}>
              …
            </Link>
            <span aria-hidden="true">{compactCount(p.commentCount)}</span>
          </span>
          <span className={styles.promoAction}>
            <Link href={feedHref(query, { view: "promos", p: p.id, dialog: "share", event: p.eventId })} scroll={false} className={styles.roundButton} aria-label={TEXT.share}>
              ↗
            </Link>
            <span aria-hidden="true">{TEXT.share}</span>
          </span>
          <span className={styles.promoAction}>
            <Link href={feedHref(query, { view: "promos", p: p.id, dialog: "report" })} scroll={false} className={styles.roundButton} aria-label={TEXT.report}>
              ⚑
            </Link>
            <span aria-hidden="true">{TEXT.report}</span>
          </span>
        </div>

        <aside className={styles.promoNote}>
          <span className={ui.rowTitle}>{TEXT.eventTitle}</span>
          <p className={provider.foot}>{TEXT.eventText(eventTitle)}</p>
        </aside>
      </div>

      {next && (
        <Link href={feedHref(query, { view: "promos", p: next.id, photo: null })} className={styles.promoPeek}>
          <span className={`${ui.chip} ${styles.pictureChip}`}>{TEXT.upNext(next)}</span>
        </Link>
      )}

      {query.dialog === "comments" && (
        <Dialog title={TEXT.commentsTitle} subtitle={TEXT.commentsSub(p.name, eventTitle, p.commentCount)} closeHref={here} closeLabel={TEXT.close} narrow>
          <div className={provider.greyRow}>
            <Thumb size={32} shape="round" />
            <span className={ui.rowText}>
              <span className={ui.rowTitle}>{`${p.organiser}${p.verified ? " ✓" : ""} · ${TEXT.organiser}`}</span>
              <span className={hiring.sub}>{p.text}</span>
            </span>
          </div>
          {p.comments.length === 0 ? (
            <p className={ui.muted}>{TEXT.noComments}</p>
          ) : (
            <ul className={ui.rows}>
              {p.comments.map((c) => (
                <li key={c.id} className={`${hiring.whiteRow} ${styles.eventRow}`}>
                  <Thumb size={32} shape="round" />
                  <span className={ui.rowText}>
                    <span className={ui.rowTitle}>{c.author}</span>
                    <span className={hiring.sub}>{c.text}</span>
                  </span>
                  <span className={hiring.sub}>{`♡ ${c.likes}`}</span>
                  {!c.mine && (
                    <Link href={feedHref(query, { view: "promos", p: p.id, dialog: "report" })} scroll={false} className={ui.textLink}>
                      {TEXT.report}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form action={commentFromFeed.bind(null, p.id, feedHref(query, { view: "promos", p: p.id, dialog: "comments" }))} className={`${styles.eventRow} ${styles.commentForm}`}>
            <input name="text" required maxLength={500} autoComplete="off" placeholder={TEXT.write} aria-label={TEXT.write} className={forms.input} />
            <button type="submit" className={`${ui.rowButton} ${ui.rowButtonPrimary}`}>
              {TEXT.post}
            </button>
          </form>
        </Dialog>
      )}
      {query.dialog === "report" && (
        <ReportDialog
          subject={{ what: `${p.name}, a promo by ${p.organiser}` }}
          here={feedHref(query, { view: "promos", p: p.id, dialog: "report" })}
          closeHref={here}
          kind="post"
          canBlock={false}
          error={typeof query.error === "string" ? query.error : undefined}
        />
      )}
    </>
  );
}
