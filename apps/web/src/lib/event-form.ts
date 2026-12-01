// Reading and checking the create and edit event forms (Figma O08, O54).
// Used by the server actions; the form's checklist (EventForm.tsx) uses `checklist` to show the
// same rules while the organiser types.
import type { AgeRating, EventDraft } from "@/lib/data/portal-types";
import {
  checkDistrict,
  checkEventDate,
  checkEventSummary,
  checkEventTime,
  checkEventTitle,
} from "@/lib/validation";

// The field names the form sends; one place, so the form and the parser can't drift apart.
export const FIELD = {
  title: "title",
  summary: "summary",
  category: "category",
  ageRating: "ageRating",
  date: "date",
  startTime: "startTime",
  endTime: "endTime",
  venueName: "venueName",
  address: "address",
  district: "district",
  description: "description",
  lineupTime: "lineupTime",
  lineupAct: "lineupAct",
  entry: "entry",
  price: "price",
  ticketUrl: "ticketUrl",
  dressCode: "dressCode",
  bring: "bring",
  parking: "parking",
  rules: "rules",
  foodPrices: "foodPrices",
  ifRains: "ifRains",
  // which button was pressed: "draft", "publish" or "preview"
  intent: "intent",
} as const;

export type Intent = "draft" | "publish" | "preview";

// The categories in the form's list. "Music · concert" is the Figma example.
export const CATEGORIES = [
  "Music · concert",
  "Music · club night",
  "Food · festival",
  "Arts · exhibition",
  "Theatre · show",
  "Sport · tournament",
  "Community · meetup",
  "Business · conference",
  "Family · kids",
  "Other",
];

export const AGE_RATINGS: { value: AgeRating; label: string }[] = [
  { value: "all", label: "All ages" },
  { value: "18+", label: "18+" },
  { value: "21+", label: "21+" },
];

// The fields that can show an error, and the field names of everything else
export type FieldErrors = Partial<
  Record<"title" | "summary" | "category" | "date" | "startTime" | "venueName" | "district" | "price", string>
>;

export const EMPTY_DRAFT: EventDraft = {
  title: "",
  summary: "",
  category: "",
  ageRating: "all",
  date: "",
  startTime: "",
  endTime: "",
  venueName: "",
  address: "",
  district: "",
  description: "",
  lineup: [],
  entry: { kind: "free" },
  know: { dressCode: "", bring: "", parking: "", rules: "", foodPrices: "", ifRains: "" },
};

// One text field from the form, trimmed; "" when it's missing.
function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

// Turns the submitted form into an EventDraft. Line-up rows with no act are dropped.
export function readEventForm(form: FormData): { draft: EventDraft; intent: Intent } {
  const times = form.getAll(FIELD.lineupTime).map(String);
  const acts = form.getAll(FIELD.lineupAct).map((value) => String(value).trim());
  const age = text(form, FIELD.ageRating);
  const intent = text(form, FIELD.intent);
  const price = Number(text(form, FIELD.price).replace(/[^\d]/g, ""));

  const draft: EventDraft = {
    title: text(form, FIELD.title),
    summary: text(form, FIELD.summary),
    category: text(form, FIELD.category),
    ageRating: age === "18+" || age === "21+" ? age : "all",
    date: text(form, FIELD.date),
    startTime: text(form, FIELD.startTime),
    endTime: text(form, FIELD.endTime),
    venueName: text(form, FIELD.venueName),
    address: text(form, FIELD.address),
    district: text(form, FIELD.district),
    description: text(form, FIELD.description),
    lineup: acts.flatMap((act, i) => (act ? [{ time: times[i] ?? "", act }] : [])),
    entry:
      text(form, FIELD.entry) === "paid"
        ? { kind: "paid", priceLkr: price > 0 ? price : null, ticketUrl: text(form, FIELD.ticketUrl) }
        : { kind: "free" },
    know: {
      dressCode: text(form, FIELD.dressCode),
      bring: text(form, FIELD.bring),
      parking: text(form, FIELD.parking),
      rules: text(form, FIELD.rules),
      foodPrices: text(form, FIELD.foodPrices),
      ifRains: text(form, FIELD.ifRains),
    },
  };
  return { draft, intent: intent === "publish" || intent === "preview" ? intent : "draft" };
}

// What has to be filled in. A draft only needs a title, so it can be found again (anything else
// it has must still be valid); publishing needs everything people need to find it and turn up:
// title, summary, category, date, start time, venue and district, and a price for paid events.
// The field rules themselves live in lib/validation.ts.
export function checkEventDraft(draft: EventDraft, publish: boolean): FieldErrors {
  const found: FieldErrors = {
    title: checkEventTitle(draft.title) ?? undefined,
    summary: checkEventSummary(draft.summary, publish) ?? undefined,
    district: checkDistrict(draft.district, publish) ?? undefined,
  };
  if (publish) {
    if (!draft.category) found.category = "Pick a category.";
    found.date = checkEventDate(draft.date) ?? undefined;
    found.startTime = checkEventTime(draft.startTime) ?? undefined;
    if (!draft.venueName) found.venueName = "Add where it's happening.";
    if (draft.entry.kind === "paid" && !draft.entry.priceLkr) found.price = "Add the ticket price, or choose free entry.";
  }
  // only the fields that have an error, so callers can count them with Object.keys
  return Object.fromEntries(Object.entries(found).filter(([, message]) => message)) as FieldErrors;
}

// The right-hand checklist (O08): which sections are done. "Know before you go" is optional,
// so it's only ticked once something's in it.
export function checklist(draft: EventDraft) {
  return {
    basics: Boolean(draft.title && draft.summary && draft.category && draft.date && draft.startTime),
    venue: Boolean(draft.venueName && draft.district),
    about: Boolean(draft.description),
    lineup: draft.lineup.length > 0,
    entry: draft.entry.kind === "free" || Boolean(draft.entry.priceLkr),
    know: Object.values(draft.know).some(Boolean),
  };
}
