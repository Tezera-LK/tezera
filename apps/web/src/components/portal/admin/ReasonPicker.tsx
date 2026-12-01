"use client";

import { useId, useState } from "react";
import forms from "../forms.module.css";
import styles from "./Admin.module.css";

type ReasonPickerProps = {
  // the quick picks above the box ("Document is blurry or cut off"…) and the text each one fills in
  picks: { label: string; text: string }[];
  // the box's label, e.g. "Reason they'll see"
  label: string;
  hint?: string;
  // the field name the server action reads
  name: string;
  initial: string;
  error?: string;
};

// The reason box in the reject, ban and unpublish dialogs (A12, A23, A25): a quick pick fills in
// a sentence, which the admin can then edit. Without JavaScript the box still works on its own.
export default function ReasonPicker({ picks, label, hint, name, initial, error }: ReasonPickerProps) {
  const [text, setText] = useState(initial);
  const [picked, setPicked] = useState<string | null>(picks.find((p) => p.text === initial)?.label ?? null);
  const id = useId();

  return (
    <>
      {picks.length > 0 && (
        <div className={forms.field}>
          <span className={forms.label}>What&apos;s wrong</span>
          <div className={styles.reasonPicks}>
            {picks.map((p) => (
              <button
                key={p.label}
                type="button"
                className={styles.reasonPick}
                aria-pressed={picked === p.label}
                onClick={() => {
                  setPicked(p.label);
                  setText(p.text);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className={forms.field}>
        <label htmlFor={id} className={forms.label}>
          {label}
        </label>
        <textarea
          id={id}
          name={name}
          className={forms.input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={1000}
          required
          aria-invalid={error ? true : undefined}
        />
        {error ? <p className={forms.error}>{error}</p> : hint && <p className={forms.hint}>{hint}</p>}
      </div>
    </>
  );
}
