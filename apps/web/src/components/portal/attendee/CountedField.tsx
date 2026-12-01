"use client";

import { useState } from "react";
import forms from "@/components/portal/forms.module.css";

// A textarea with "72 of 160 characters" under it that starts from saved text (C63's Bio).
// Like reviews/CountedTextarea, which always starts empty.
export default function CountedField({ name, label, max, initial }: { name: string; label: string; max: number; initial: string }) {
  const [text, setText] = useState(initial);
  return (
    <label className={forms.field}>
      <span className={forms.label}>{label}</span>
      <textarea name={name} rows={3} maxLength={max} value={text} onChange={(e) => setText(e.target.value)} className={forms.input} />
      <span className={forms.hint} aria-live="polite">{`${text.length} of ${max} characters`}</span>
    </label>
  );
}
