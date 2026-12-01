"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getCurrentUser } from "aws-amplify/auth";
// configures Amplify in this browser before getCurrentUser() runs (public pages have no auth layout)
import "@/components/ConfigureAmplify";
import { DEV_USER_ID } from "@/lib/auth/dev-role";
import { readGoing, saveGoing } from "@/lib/going";
import { previewMode } from "@/lib/preview";
import { routes } from "@/lib/routes";
import styles from "./Events.module.css";

const TEXT = {
  // The switch's label. Figma has a button that reads "Going ✓" once you're going (C06, C75); the
  // switch takes that button's place and its position shows on or off, so the label stays put. "Still going" once the event has
  // moved (C39) and you're still going. Screen readers hear it as a switch, on or off.
  going: "Going",
  stillGoing: "Still going",
  saving: "Saving…",
  logIn: "Log in to mark Going",
  failedRead: "Couldn't check if you're going. Reload to try again.",
  failedSave: "That didn't save. Try again.",
} as const;

type State =
  | { kind: "checking" }
  | { kind: "signed-out" }
  | { kind: "ready"; userId: string; going: boolean; saving: boolean; error?: string }
  | { kind: "failed" };

type GoingButtonProps = {
  eventId: string;
  // "action" = the first of the event page's buttons (C75); "row" = the small one on a list row (C06, C22)
  size?: "action" | "row";
  postponed?: boolean;
};

// "Going" on an event (SP-53), for signed-in users. The pages are the same cached HTML for
// everyone, so this works out who's looking and whether they're going after it loads in the browser.
export default function GoingButton({ eventId, size = "action", postponed = false }: GoingButtonProps) {
  const [state, setState] = useState<State>({ kind: "checking" });
  const row = size === "row";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const userId = await signedInUserId();
      if (cancelled) return;
      if (!userId) return setState({ kind: "signed-out" });
      try {
        const going = await readGoing(eventId, userId);
        if (!cancelled) setState({ kind: "ready", userId, going, saving: false });
      } catch (error) {
        console.error(error);
        if (!cancelled) setState({ kind: "failed" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  // shows the new state straight away and puts it back if saving fails
  async function toggle() {
    if (state.kind !== "ready" || state.saving) return;
    const next = !state.going;
    setState({ ...state, going: next, saving: true, error: undefined });
    try {
      await saveGoing(eventId, state.userId, next);
      setState((now) => (now.kind === "ready" ? { ...now, saving: false } : now));
    } catch (error) {
      console.error(error);
      setState((now) => (now.kind === "ready" ? { ...now, going: !next, saving: false, error: TEXT.failedSave } : now));
    }
  }

  // a list row has no room to explain; the event page does
  if (state.kind === "signed-out") {
    return row ? null : (
      <Link href={routes.logIn} className={styles.goingButton}>
        {TEXT.logIn}
      </Link>
    );
  }
  if (state.kind === "failed") {
    return row ? null : <p className={styles.goingNote}>{TEXT.failedRead}</p>;
  }

  const ready = state.kind === "ready";
  const going = ready && state.going;
  const button = (
    <button
      type="button"
      role="switch"
      aria-checked={going}
      className={styles.goingSwitch}
      data-size={size}
      disabled={!ready || state.saving}
      onClick={toggle}
    >
      <span>{going && postponed ? TEXT.stillGoing : TEXT.going}</span>
      <span className={styles.switchTrack} aria-hidden="true">
        <span className={styles.switchThumb} />
      </span>
    </button>
  );
  // polite: announced after the change, without interrupting
  const note = (
    <p className={styles.goingNote} role="status" aria-live="polite">
      {ready ? (state.error ?? (state.saving ? TEXT.saving : "")) : ""}
    </p>
  );

  return row ? (
    <>
      {button}
      {ready && state.error && <span className={styles.goingNote}>{state.error}</span>}
    </>
  ) : (
    <div className={styles.goingAction}>
      {button}
      {note}
    </div>
  );
}

// The signed-in user's id, or null. Preview mode has no real login (lib/preview.ts), so everyone
// there counts as the one dev user, as they do in the portal.
async function signedInUserId(): Promise<string | null> {
  if (previewMode) return DEV_USER_ID;
  try {
    return (await getCurrentUser()).userId;
  } catch {
    return null;
  }
}
