import ui from "./ui.module.css";

// good = green ("Published"), warn = amber ("Running late"), neutral = grey ("Postponed"),
// soft = pale ("Draft", "Rising"), strong = role colour ("Top Rated"), danger = red ("Unpublished by an admin")
export type ChipTone = "good" | "warn" | "neutral" | "soft" | "strong" | "danger";

const TONE: Record<ChipTone, string> = {
  good: ui.chipGood,
  warn: ui.chipWarn,
  neutral: ui.chipNeutral,
  soft: ui.chipSoft,
  strong: ui.chipStrong,
  danger: ui.chipDanger,
};

type ChipProps = {
  tone: ChipTone;
  // Figma's "Tag" with a 6px status dot in the text colour and semibold text, as on My events (O07):
  // "● Published", "● Running late", "● Unpublished by an admin". Off by default, because other
  // screens draw the plain pill.
  dot?: boolean;
  children: React.ReactNode;
};

// A 22px status pill.
export default function Chip({ tone, dot = false, children }: ChipProps) {
  return <span className={`${ui.chip} ${TONE[tone]} ${dot ? ui.chipDot : ""}`}>{children}</span>;
}
