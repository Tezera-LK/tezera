import type { Metadata } from "next";
import Link from "next/link";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import Thumb from "@/components/portal/Thumb";
import CountedField from "@/components/portal/attendee/CountedField";
import ProfileAside from "@/components/portal/attendee/ProfileAside";
import forms from "@/components/portal/forms.module.css";
import hiring from "@/components/portal/hiring/Hiring.module.css";
import styles from "@/components/portal/provider/Provider.module.css";
import tables from "@/components/portal/tables.module.css";
import ui from "@/components/portal/ui.module.css";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { getAttendeeState } from "@/lib/data/attendee";
import { DISTRICTS } from "@/lib/districts";
import { routes } from "@/lib/routes";
import { saveMyProfile } from "../actions";

export const metadata: Metadata = { title: "Edit profile" };

const TEXT = {
  back: "‹ Back",
  title: "Edit profile",
  lede: "What other people see, depending on your privacy settings",
  changePhoto: "Change photo",
  photoHint: "Square, at least 400 × 400",
  changeCover: "Change cover",
  name: "Name",
  handle: "Handle",
  bio: "Bio",
  district: "District",
  interests: "Interests",
  editInterests: "+ Edit",
  cancel: "Cancel",
  save: "Save changes",
  errors: {
    name: "Type your name, up to 60 characters.",
    handle: "A handle is 3 to 20 letters, numbers, dots or underscores.",
    bio: "Keep your bio to 160 characters.",
    district: "Pick your district.",
  } as Record<string, string>,
  emptyTitle: "Your profile isn't available yet",
  emptyText: "It needs the backend (EN-03), which isn't connected yet.",
} as const;

type Props = { searchParams: Promise<{ error?: string; name?: string; handle?: string; bio?: string; district?: string }> };

// Edit profile (Figma C63): photo and cover, name, handle, bio, district and interests. After an
// error the form keeps what was typed. Photos need storage (EN-03), so those buttons wait for it.
export default async function EditProfilePage({ searchParams }: Props) {
  const session = await requireRole("attendee");
  const state = await getAttendeeState(session);
  const query = await searchParams;
  if (!state) return <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} />;
  const p = state.profile;
  const value = {
    name: query.error ? (query.name ?? "") : p.name,
    handle: query.error ? (query.handle ?? "") : p.handle,
    bio: query.error ? (query.bio ?? "") : p.bio,
    district: query.error ? (query.district ?? "") : p.district,
  };
  const message = query.error ? TEXT.errors[query.error] : undefined;
  const r = routes.attendeeArea;

  return (
    <Columns aside={<ProfileAside state={state} from={r.editProfile} />}>
      <Link href={r.profile} className={ui.textLink}>
        {TEXT.back}
      </Link>
      <header className={hiring.pageHeadText}>
        <h1 className={hiring.pageTitle}>{TEXT.title}</h1>
        <p className={hiring.lede}>{TEXT.lede}</p>
      </header>
      <form action={saveMyProfile} className={styles.post}>
        <div className={hiring.cardHead}>
          <div className={hiring.profileTop}>
            <Thumb size={88} shape="round" />
            <div className={hiring.providerText}>
              <MaybeLink className={ui.rowButton}>{TEXT.changePhoto}</MaybeLink>
              <span className={ui.muted}>{TEXT.photoHint}</span>
            </div>
          </div>
          <MaybeLink className={ui.rowButton}>{TEXT.changeCover}</MaybeLink>
        </div>

        <div className={styles.pair}>
          <label className={forms.field}>
            <span className={forms.label}>{TEXT.name}</span>
            <input name="name" defaultValue={value.name} required maxLength={60} autoComplete="name" className={forms.input} aria-invalid={query.error === "name" || undefined} />
          </label>
          <label className={forms.field}>
            <span className={forms.label}>{TEXT.handle}</span>
            <input name="handle" defaultValue={`@${value.handle}`} required maxLength={21} autoComplete="username" className={forms.input} aria-invalid={query.error === "handle" || undefined} />
          </label>
        </div>
        <CountedField name="bio" label={TEXT.bio} max={160} initial={value.bio} />
        <label className={forms.field}>
          <span className={forms.label}>{TEXT.district}</span>
          <select name="district" defaultValue={value.district} className={forms.input} aria-invalid={query.error === "district" || undefined}>
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <fieldset className={hiring.plainFieldset}>
          <legend className={forms.label}>{TEXT.interests}</legend>
          <div className={hiring.chipRow}>
            {/* untick one to drop it; picking new ones is the Interests page (C29) */}
            {p.interests.map((tag) => (
              <label key={tag} className={hiring.filterPill}>
                <input type="checkbox" name="interests" value={tag} defaultChecked />
                <span>{tag}</span>
              </label>
            ))}
            <MaybeLink href={routes.attendeeArea.interests} className={ui.textLink}>
              {TEXT.editInterests}
            </MaybeLink>
          </div>
        </fieldset>

        {message && (
          <p className={forms.error} role="alert">
            {message}
          </p>
        )}
        <div className={tables.dialogActions}>
          <Link href={r.profile} className={`${forms.bigButton} ${forms.bigButtonQuiet}`}>
            {TEXT.cancel}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
            {TEXT.save}
          </button>
        </div>
      </form>
    </Columns>
  );
}
