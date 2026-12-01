// ─────────────────────────────────────────────────────────────
// ATTENDEE SETUP: "Set up your feed" (designs C04, C18, C19)
// File: src/components/auth/setup/AttendeeSetupForm.tsx
//
// Shown after an attendee verifies their account. Three short steps on
// one page: interests (C04), district (C18), organisers to follow (C19).
// Each step changes the brand panel's wording too (PanelCopy.tsx).
// Everything here is optional: it only helps us show the right events first.
// The choices aren't saved yet (that needs our API); finishing (or "Skip
// for now") marks the account's setup as "done", so the next log in goes
// straight home.
// ─────────────────────────────────────────────────────────────

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import Button from "../Button";
import ChipGroup from "../ChipGroup";
import { useScreenPanelCopy } from "../PanelCopy";
import SelectField from "../SelectField";
import Stepper from "../Stepper";
import formStyles from "../Form.module.css";
import styles from "./Setup.module.css";
import { DISTRICTS } from "@/lib/districts";
import { SAMPLE_ORGANISERS } from "@/lib/temporary";
import { authErrorMessage } from "@/lib/authErrors";
import { routes } from "@/lib/routes";
import { saveSetupStage } from "@/lib/session";

const INTERESTS = [
  "Music", "Food festivals", "Comedy", "Sports", "Tech", "Theatre",
  "Exhibitions", "Fashion", "Family", "Nightlife", "Culture", "Workshops",
];

// C18: the districts offered as one-tap chips under the list.
const POPULAR_DISTRICTS = ["Colombo", "Gampaha", "Kandy", "Galle", "Kalutara", "Jaffna"];

// "Music, Comedy and Tech"
function joinWithAnd(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// Continue on step 1 stays off until this many interests are picked (C04's subtitle).
const MIN_INTERESTS = 3;

// Wording from Figma C04, C18 and C19.
const TEXT = {
  steps: ["Interests", "District", "Organisers"], // three bars, no names shown
  panel: [
    { title: "Pick what you like.", text: "We use it to fill your feed with the right events from day one." },
    { title: "Where are you?", text: "We show events near you first. You can still find events anywhere." },
    { title: "Follow the people behind the events.", text: "You see their posts, promos and new events in your feed." },
  ],
  interestsTitle: "Set up your feed",
  interestsSubtitle: "Step 1 of 3 · pick at least 3 interests",
  interestsLegend: "Interests",
  districtTitle: "Your district",
  districtSubtitle: "Step 2 of 3",
  districtLabel: "District",
  districtPlaceholder: "Choose a district",
  popularLegend: "Popular districts",
  nearby: "Also show events in nearby districts",
  organisersTitle: "Organisers you might like",
  // C19: "Step 3 of 3 · based on Music, Food festivals, Comedy and Tech in Colombo"
  organisersSubtitle: (interests: string[], district: string) => {
    const basis = [interests.length > 0 && `based on ${joinWithAnd(interests)}`, district && `in ${district}`]
      .filter(Boolean)
      .join(" ");
    return basis ? `Step 3 of 3 · ${basis}` : "Step 3 of 3";
  },
  follow: "Follow",
  following: "Following",
  skip: "Skip for now",
  back: "Back",
  next: "Continue",
  finish: "Finish",
};

export default function AttendeeSetupForm() {
  const router = useRouter();

  const [step, setStep] = useState(0); // 0 interests, 1 district, 2 organisers
  const [interests, setInterests] = useState<string[]>([]);
  const [district, setDistrict] = useState("");
  const [nearby, setNearby] = useState(true); // C18 shows it ticked
  // The ids of the organisers they follow. A list (array) of text.
  const [following, setFollowing] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // The brand panel's wording for this step.
  useScreenPanelCopy(TEXT.panel[step]);

  // Follow / unfollow one organiser: add or remove its id from the list.
  function toggleFollow(id: string) {
    setFollowing(following.includes(id) ? following.filter((f) => f !== id) : [...following, id]);
  }

  // Finish and Skip both finish setup; they can change it later.
  async function finish() {
    setBusy(true);
    try {
      // TODO (API step): save interests, district (and nearby) and follows.
      await saveSetupStage("done"); // the next log in goes straight home
      router.push(routes.dashboard);
    } catch (err) {
      setError(authErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div>
      {/* C04: three bars, one per step; the current one and those before it are filled. */}
      <Stepper steps={TEXT.steps} current={step} bare />

      {step === 0 && (
        <>
          <h2 className={formStyles.title}>{TEXT.interestsTitle}</h2>
          <p className={formStyles.subtitle}>{TEXT.interestsSubtitle}</p>
          <div className={formStyles.form}>
            <ChipGroup
              name="interests"
              legend={TEXT.interestsLegend}
              hideLegend
              options={INTERESTS}
              value={interests}
              onChange={setInterests}
              multiple
            />
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <h2 className={formStyles.title}>{TEXT.districtTitle}</h2>
          <p className={formStyles.subtitle}>{TEXT.districtSubtitle}</p>
          <div className={formStyles.form}>
            <SelectField
              id="district"
              label={TEXT.districtLabel}
              options={DISTRICTS}
              value={district}
              onChange={setDistrict}
              placeholder={TEXT.districtPlaceholder}
            />
            {/* C18: one-tap chips for the biggest districts; they set the list above. */}
            <ChipGroup
              name="popular-district"
              legend={TEXT.popularLegend}
              hideLegend
              options={POPULAR_DISTRICTS}
              value={district ? [district] : []}
              onChange={(picked) => setDistrict(picked[0] ?? "")}
            />
            <label className={`${formStyles.checkbox} ${formStyles.checkboxStrong}`}>
              <input type="checkbox" checked={nearby} onChange={(e) => setNearby(e.target.checked)} />
              <span>{TEXT.nearby}</span>
            </label>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <h2 className={formStyles.title}>{TEXT.organisersTitle}</h2>
          <p className={formStyles.subtitle}>{TEXT.organisersSubtitle(interests, district)}</p>
          <div className={formStyles.form}>
            <ul className={styles.orgList}>
              {SAMPLE_ORGANISERS.map((organiser) => {
                const isFollowing = following.includes(organiser.id);
                return (
                  <li key={organiser.id} className={styles.orgRow}>
                    <span className={styles.orgAvatar} aria-hidden="true" />
                    <span className={styles.orgText}>
                      <span className={styles.orgName}>{organiser.name}</span>
                      <span className={styles.orgDetail}>{organiser.detail}</span>
                    </span>
                    {/* C19: solid "Following", or a page-coloured "Follow".
                        aria-pressed tells screen readers it's an on/off button. */}
                    <Button
                      variant={isFollowing ? "primary" : "outline"}
                      size="small"
                      block={false}
                      className={isFollowing ? undefined : styles.follow}
                      aria-pressed={isFollowing}
                      onClick={() => toggleFollow(organiser.id)}
                    >
                      {isFollowing ? TEXT.following : TEXT.follow}
                    </Button>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}

      {/* The buttons sit 16px under the step's content (the form gap). */}
      <div className={`${formStyles.form} ${styles.stepActions}`}>
        {error && (
          <p className={formStyles.error} role="alert">
            {error}
          </p>
        )}

        <div className={formStyles.actions}>
          {/* C04: "Skip for now" on the first step, "Back" on the others. */}
          {step === 0 ? (
            <Button variant="outline" onClick={finish} disabled={busy}>
              {TEXT.skip}
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setStep(step - 1)} disabled={busy}>
              {TEXT.back}
            </Button>
          )}
          {step < 2 ? (
            // step 1 asks for at least 3 interests; "Skip for now" is still there for anyone who doesn't want to pick
            <Button onClick={() => setStep(step + 1)} disabled={busy || (step === 0 && interests.length < MIN_INTERESTS)}>
              {TEXT.next}
            </Button>
          ) : (
            <Button onClick={finish} disabled={busy}>
              {TEXT.finish}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
