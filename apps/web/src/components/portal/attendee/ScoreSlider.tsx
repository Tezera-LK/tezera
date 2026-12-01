"use client";

import { useId, useState } from "react";
import ui from "@/components/portal/ui.module.css";
import styles from "./Attendee.module.css";

const TEXT = {
  value: (n: number) => `${n} / 5`,
  optional: " · optional",
  notRated: "Not rated",
} as const;

// One score on Write a review (Figma C16): its name, "4 / 5" and a bar to drag. An optional score
// starts at 0, "Not rated". The number updates as it moves; without JavaScript the slider still
// works and is sent with the form.
export default function ScoreSlider({ name, label, defaultValue, optional }: { name: string; label: string; defaultValue: number; optional?: boolean }) {
  const [value, setValue] = useState(defaultValue);
  const id = useId();
  return (
    <div className={styles.score}>
      <label htmlFor={id} className={ui.rowTitle}>
        {label}
      </label>
      <output htmlFor={id} className={styles.scoreValue}>
        {value === 0 ? TEXT.notRated : TEXT.value(value)}
        {optional && TEXT.optional}
      </output>
      <input
        id={id}
        type="range"
        name={name}
        min={optional ? 0 : 1}
        max={5}
        step={1}
        defaultValue={defaultValue}
        onChange={(e) => setValue(Number(e.target.value))}
        className={styles.slider}
      />
    </div>
  );
}
