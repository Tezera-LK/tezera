import styles from "./Events.module.css";

// Where an event photo will go, drawn as Figma's attendee placeholder: a warm grey box with two
// diagonals 8px in from the edge (C06, C75). Event photos need storage (EN-03); until then every
// event shows this. The portal's Thumb draws the organiser's grey-blue version. Its size comes from
// `className`. Hidden from screen readers.
export default function PhotoPlaceholder({ className }: { className: string }) {
  return (
    <span className={`${styles.photo} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path
          d="M0 0 L100 100 M100 0 L0 100"
          fill="none"
          stroke="var(--photo-line)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}
