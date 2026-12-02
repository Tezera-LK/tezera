import type { Metadata } from "next";
import Link from "next/link";
import Chip from "@/components/portal/Chip";
import Columns from "@/components/portal/Columns";
import MaybeLink from "@/components/portal/MaybeLink";
import PageHeader from "@/components/portal/PageHeader";
import Panel from "@/components/portal/Panel";
import Thumb from "@/components/portal/Thumb";
import Dialog from "@/components/portal/events/Dialog";
import forms from "@/components/portal/forms.module.css";
import ui from "@/components/portal/ui.module.css";
import styles from "@/components/portal/vendor/Listing.module.css";
import vendorStyles from "@/components/portal/vendor/Vendor.module.css";
import { ago, dayLabel, lkr } from "@/components/portal/vendor/vendorText";
import EmptyState from "@/components/states/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { getStallsForVendor, listVendorStallEvents, type VendorStallEvent } from "@/lib/data/portal";
import type { ApprovedStall, EventStalls, ListingItem } from "@/lib/data/portal-types";
import { routes } from "@/lib/routes";
import { BLURB_MAX, ITEM_KINDS, neighbours, otherZones, ruleList, searchWords, zoneLetter, zoneOf } from "@/lib/vendor-stalls";
import { askToShowListing, removeListingItem, saveListing, saveListingItem } from "../listing-actions";

export const metadata: Metadata = { title: "My stall listing" };

const TEXT = {
  title: (event: string) => `My stall at ${event}`,
  stall: (number: string | null) => (number ? `Stall ${number}` : "Stall number coming soon"),
  zone: (letter: string, name: string) => (letter ? `Zone ${letter}, ${name.toLowerCase()}` : name),
  approvedBy: (organiser: string) => `approved by ${organiser}`,
  changeEvent: "Change event ▾",
  changeEventLabel: "Your stalls at other events",
  eventLine: (stall: string | null, day: string) => [stall && `Stall ${stall}`, day].filter(Boolean).join(" · "),
  hiddenTag: "Hidden by organiser",
  listingTitle: "Stall listing",
  blurbLabel: "Short description",
  blurbPlaceholder: "Kottu, isso wade and cold drinks. Halal kitchen, fast queue.",
  blurbHint: `${BLURB_MAX} characters max · shown on the map and the event page`,
  itemsTitle: "Items and prices for this event",
  profilePrices: "Use prices from my profile",
  edit: "Edit",
  editItem: (name: string) => `Edit ${name}`,
  remove: "Remove",
  removeItem: (name: string) => `Remove ${name}`,
  add: "+ Add an item",
  noItems: "No items yet. Add what you sell and its price at this event.",
  breaksRules: "breaks event rules",
  hiddenByOrganiser: "hidden by the organiser",
  soldOut: "sold out",
  noteTitle: "Only approved stalls are listed",
  noteText: "The organiser can hide entries that break the event rules.",
  hidListing: (organiser: string) => `${organiser} hid your listing`,
  hidItems: (organiser: string, names: string[]) => `${organiser} hid ${names.join(", ")}`,
  reason: (reasons: string[]) => (reasons.length ? `Reason: ${reasons.join("; ")}.` : "They didn't give a reason."),
  showAgain: "Edit your items, then ask them to show it again.",
  itemsStay: "Hidden items stay hidden until they show them again.",
  asked: (when: string) => `You asked them to show it again ${when}.`,
  save: "Save listing",
  viewEvent: "View event page",
  askShow: "Save and ask to show it again",
  message: "Message organiser",
  saved: "Listing saved. Guests see it on the map and the event page.",
  askedNow: "Sent. The organiser sees your request when they check your listing.",
  venueMap: "Venue map",
  mapLabel: (number: string) => `Your stall ${number} on the venue map`,
  // "Zone C · Drinks" (V15): a name like "Drinks zone" drops its "zone", already said up front
  zoneTile: (letter: string, name: string) => (letter ? `Zone ${letter} · ${name.replace(/\s+zone$/i, "")}` : name),
  openMap: "Open the full map",
  mapText: "Your stall number shows on the venue map and the event page. ‘Find on map’ from the vendor list jumps here.",
  noNumber: "The organiser hasn't given your stall a number yet. It shows on the venue map once they do.",
  consumers: "What consumers see",
  stallLine: (number: string | null, type: string) => [number && `Stall ${number}`, type].filter(Boolean).join(" · "),
  noBlurb: "Add a short description so guests know what you sell.",
  viewProfile: "View profile ›",
  search: "Found by item search",
  searchText: (words: string[], letter: string, type: string) =>
    `${words.length ? `Searching ${words.map((w) => `‘${w}’`).join(" or ")} highlights your stall. You are also in` : "Add items with search words and guests find your stall by them. You are already in"} ${letter ? `Zone ${letter}’s` : "your zone’s"} stall list and the ${type} filter.`,
  rules: "Event rules",
  noRules: "The organiser hasn't listed any rules for your stall type.",
  emptyTitle: "No stall to list yet",
  emptyText: "Your listing opens once an organiser approves you for a stall. Apply for stall slots at events first.",
  emptyAction: "Go to Stalls",
  errors: {
    blurb: `Keep the short description to ${BLURB_MAX} characters.`,
    save: "That didn't save. Saving needs the backend (EN-03), which isn't connected yet.",
  } as Record<string, string>,
} as const;

type Query = { event?: string; dialog?: string; item?: string; error?: string; saved?: string; asked?: string };

// The vendor's listing at one event where they have a stall (Figma V15), and the same page once
// the organiser has hidden it (V82). ?event= picks the event ("Change event"); ?dialog=add (V77)
// and ?dialog=edit&item= open an item over it. It reads and writes the stall's `listing`, the
// record the organiser checks on their Stalls tab (O13) and in "Check a stall listing" (O75).
// Vendors only: freelancers don't take stalls (PRD section 3).
export default async function VendorListingPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await requireRole("vendor");
  const query = await searchParams;
  const rows = (await listVendorStallEvents(session)).filter((r) => r.myStall);
  const row = rows.find((r) => r.event.id === query.event) ?? firstUpcoming(rows);
  const found = row ? await getStallsForVendor(session, row.event.id) : null;
  const stall = found?.stalls.approved.find((s) => s.vendor.id === found.vendor.id);

  if (!row || !found || !stall) {
    return (
      <>
        <PageHeader title={TEXT.emptyTitle} />
        <EmptyState title={TEXT.emptyTitle} description={TEXT.emptyText} action={{ label: TEXT.emptyAction, href: routes.vendorArea.stalls }} />
      </>
    );
  }

  const { event, organiser } = row;
  const { stalls } = found;
  const zone = zoneOf(stalls, stall);
  const letter = zoneLetter(stall.number);
  const items = stall.listing?.items ?? [];
  const hiddenItems = items.filter((i) => i.hidden);
  const listingHidden = stall.hidden;
  const rules = ruleList(stalls.slots.find((s) => s.type === stall.type)?.rules ?? "");
  const where = [TEXT.stall(stall.number), TEXT.zone(letter, zone.name)];
  const switcher = <EventSwitcher rows={rows} current={event.id} />;

  const alerts = (
    <>
      {query.error && TEXT.errors[query.error] && (
        <p className={forms.alert} role="alert">
          {TEXT.errors[query.error]}
        </p>
      )}
      {(query.saved || query.asked) && (
        <p className={`${ui.row} ${vendorStyles.row}`} role="status">
          {query.asked ? TEXT.askedNow : TEXT.saved}
        </p>
      )}
    </>
  );

  // V82: the organiser hid the whole listing
  if (listingHidden) {
    return (
      <>
        <Columns aside={<RulesPanel rules={rules} />}>
          <PageHeader
            title={TEXT.title(event.title)}
            description={where.join(" · ")}
            actions={
              <>
                <Chip tone="danger" dot>
                  {TEXT.hiddenTag}
                </Chip>
                {rows.length > 1 && switcher}
              </>
            }
          />
          {alerts}
          <HiddenNote stall={stall} organiser={organiser.name} items={items} whole />
          {/* V82 has no "+ Add an item": new items wait until the listing is back */}
          <section className={`${styles.card} ${styles.itemsCard} ${styles.itemsCardHidden}`} aria-labelledby="items-title">
            <div className={styles.cardHead}>
              <h2 id="items-title" className={styles.cardTitle}>
                {TEXT.itemsTitle}
              </h2>
            </div>
            <ItemRows eventId={event.id} items={items} />
          </section>
          <div className={`${styles.buttons} ${styles.buttonsHidden}`}>
            <form action={askToShowListing.bind(null, event.id)}>
              <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
                {TEXT.askShow}
              </button>
            </form>
            {/* vendors' messages (V22) are a later slice */}
            <MaybeLink className={forms.bigButton}>{TEXT.message}</MaybeLink>
          </div>
        </Columns>
        <ItemDialog row={row} stall={stall} query={query} />
      </>
    );
  }

  const aside = (
    <>
      <MapPanel stalls={stalls} stall={stall} />
      <PreviewPanel stall={stall} items={items} />
      <Panel title={TEXT.search}>
        {searchWords(items)[0] && <p className={styles.searchBox}>{searchWords(items)[0]}</p>}
        <p className={vendorStyles.panelText}>{TEXT.searchText(searchWords(items).slice(0, 2), letter, stall.type)}</p>
      </Panel>
    </>
  );

  return (
    <>
      <Columns aside={aside}>
        <PageHeader title={TEXT.title(event.title)} description={[...where, TEXT.approvedBy(organiser.name)].join(" · ")} actions={switcher} />
        {alerts}
        {hiddenItems.length > 0 && <HiddenNote stall={stall} organiser={organiser.name} items={items} />}

        <section className={styles.card} aria-labelledby="listing-title">
          <h2 id="listing-title" className={styles.cardTitle}>
            {TEXT.listingTitle}
          </h2>
          <label className={forms.field}>
            <span className={forms.label}>{TEXT.blurbLabel}</span>
            <input
              form="listing-form"
              name="blurb"
              maxLength={BLURB_MAX}
              defaultValue={stall.listing?.blurb ?? ""}
              placeholder={TEXT.blurbPlaceholder}
              aria-invalid={query.error === "blurb" ? true : undefined}
              aria-describedby="blurb-hint"
              className={`${forms.input} ${styles.blurb}`}
            />
            <span id="blurb-hint" className={styles.hint}>
              {TEXT.blurbHint}
            </span>
          </label>
        </section>

        <section className={`${styles.card} ${styles.itemsCard}`} aria-labelledby="items-title">
          <div className={styles.cardHead}>
            <h2 id="items-title" className={styles.cardTitle}>
              {TEXT.itemsTitle}
            </h2>
            {/* Saved with "Save listing". The profile has no item price list yet (V16), so this
                keeps the vendor's choice until it does; see saveListing. */}
            <label className={styles.switchLabel}>
              {TEXT.profilePrices}
              <span className={`${forms.switch} ${styles.switchOff}`}>
                <input form="listing-form" type="checkbox" name="profilePrices" role="switch" defaultChecked={stall.listing?.useProfilePrices ?? false} />
              </span>
            </label>
          </div>
          <ItemRows eventId={event.id} items={items} />
          <Link href={routes.vendorArea.listingFor(event.id, { dialog: "add" })} scroll={false} className={styles.addLink}>
            {TEXT.add}
          </Link>
        </section>

        <div className={`${vendorStyles.banner} ${styles.noteBlue}`} role="note">
          <span className={styles.dot} aria-hidden="true" />
          <span className={vendorStyles.bannerText}>
            <span className={ui.rowTitle}>{TEXT.noteTitle}</span>
            <span className={vendorStyles.bannerDetail}>{TEXT.noteText}</span>
          </span>
        </div>

        <div className={styles.buttons}>
          <form id="listing-form" action={saveListing.bind(null, event.id)}>
            <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary}`}>
              {TEXT.save}
            </button>
          </form>
          <Link href={routes.vendorArea.event(event.id)} className={forms.bigButton}>
            {TEXT.viewEvent}
          </Link>
        </div>
      </Columns>
      <ItemDialog row={row} stall={stall} query={query} />
    </>
  );
}

// The stall shown when ?event= names none of yours: the next one coming up, else the latest.
function firstUpcoming(rows: VendorStallEvent[]): VendorStallEvent | undefined {
  const now = Date.now();
  return rows.find((r) => Date.parse(r.event.endsAt ?? r.event.startsAt ?? "") >= now) ?? rows[rows.length - 1];
}

// "Change event ▾" (V15): the events where you have a stall, as links to ?event=. A <details>
// menu, so it works without JavaScript.
function EventSwitcher({ rows, current }: { rows: VendorStallEvent[]; current: string }) {
  return (
    <details className={styles.switcher}>
      <summary className={ui.searchChip}>{TEXT.changeEvent}</summary>
      <ul className={styles.switcherMenu} aria-label={TEXT.changeEventLabel}>
        {rows.map((r) => (
          <li key={r.event.id}>
            <Link href={routes.vendorArea.listingFor(r.event.id)} aria-current={r.event.id === current ? "page" : undefined}>
              {r.event.title}
              <span>{TEXT.eventLine(r.myStall?.number ?? null, r.event.startsAt ? dayLabel(r.event.startsAt.slice(0, 10)) : "")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

// The organiser's note on a rule an item breaks is written to them ("breaks your “no alcohol”
// rule"); the vendor reads it as the event's rule.
const forVendor = (note: string) => note.replace(/\byour\b/g, "the event’s");

// "Islander Events Lanka hid your listing" (V82): #f1e2b9 with the reason, from the notes on the items
// that break the event's rules. Also shown above V15 when only some items are hidden.
function HiddenNote({ stall, organiser, items, whole = false }: { stall: ApprovedStall; organiser: string; items: ListingItem[]; whole?: boolean }) {
  const hidden = items.filter((i) => i.hidden);
  const reasons = items.filter((i) => i.note && (whole || i.hidden)).map((i) => `${i.name} ${forVendor(i.note!)}`);
  const asked = stall.listing?.showAsked;
  return (
    <div className={`${vendorStyles.banner} ${styles.noteYellow}`} role="note">
      <span className={styles.dot} aria-hidden="true" />
      <span className={vendorStyles.bannerText}>
        <span className={ui.rowTitle}>{whole ? TEXT.hidListing(organiser) : TEXT.hidItems(organiser, hidden.map((i) => i.name))}</span>
        <span className={vendorStyles.bannerDetail}>
          {[TEXT.reason(reasons), whole ? TEXT.showAgain : TEXT.itemsStay, whole && asked && TEXT.asked(ago(asked))].filter(Boolean).join(" ")}
        </span>
      </span>
    </div>
  );
}

// The items with their type and price (V15): Edit opens V77. An item the organiser hid is tinted
// and says why (V82), with Remove beside Edit; it stays hidden until the organiser shows it.
function ItemRows({ eventId, items }: { eventId: string; items: ListingItem[] }) {
  if (items.length === 0) return <p className={styles.empty}>{TEXT.noItems}</p>;
  return (
    <ul className={ui.rows}>
      {items.map((item) => {
        const meta = [item.kind, item.hidden && (item.note ? TEXT.breaksRules : TEXT.hiddenByOrganiser), item.soldOut && TEXT.soldOut];
        return (
          <li key={item.id} className={`${ui.row} ${styles.item} ${item.hidden ? styles.itemHidden : ""}`}>
            <span className={ui.rowText}>
              <span className={ui.rowTitle}>{item.name}</span>
              <span className={ui.muted}>{meta.filter(Boolean).join(" · ")}</span>
            </span>
            <span className={styles.price}>{lkr(item.priceLkr)}</span>
            <span className={styles.itemButtons}>
              <Link
                href={routes.vendorArea.listingFor(eventId, { dialog: "edit", item: item.id })}
                scroll={false}
                className={ui.searchChip}
                aria-label={TEXT.editItem(item.name)}
              >
                {TEXT.edit}
              </Link>
              {item.hidden && (
                <form action={removeListingItem.bind(null, eventId, item.id)}>
                  <button type="submit" className={ui.searchChip} aria-label={TEXT.removeItem(item.name)}>
                    {TEXT.remove}
                  </button>
                </form>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// "Venue map" (V15): a mini map of your stall's row from the event's zones: the other zones on
// top, your number and its neighbours, your zone's name. The full map (V81) is its own slice, so
// "Open the full map" doesn't click yet.
function MapPanel({ stalls, stall }: { stalls: EventStalls; stall: ApprovedStall }) {
  const zone = zoneOf(stalls, stall);
  const letter = zoneLetter(stall.number);
  const others = otherZones(stalls, letter);
  return (
    <Panel title={TEXT.venueMap}>
      {stall.number ? (
        <div className={styles.map} role="img" aria-label={TEXT.mapLabel(stall.number)}>
          <svg className={styles.mapLines} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0 L100 100 M100 0 L0 100" stroke="#c5c3bc" strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none" />
          </svg>
          {others.length > 0 && (
            <ul className={styles.zones}>
              {others.map((z) => (
                <li key={z.letter} className={styles.zone}>
                  {TEXT.zoneTile(z.letter, z.name)}
                </li>
              ))}
            </ul>
          )}
          <ul className={styles.stalls}>
            {neighbours(zone, stall.number).map((n) => (
              <li key={n} className={`${styles.stall} ${n === stall.number ? styles.stallMine : ""}`}>
                {n}
              </li>
            ))}
          </ul>
          <p className={styles.zoneName}>{TEXT.zoneTile(letter, zone.name)}</p>
        </div>
      ) : (
        <p className={vendorStyles.panelText}>{TEXT.noNumber}</p>
      )}
      <MaybeLink className={ui.wideButton}>{TEXT.openMap}</MaybeLink>
      {stall.number && <p className={vendorStyles.panelText}>{TEXT.mapText}</p>}
    </Panel>
  );
}

// "What consumers see" (V15): the listing as the event page shows it, with the first two items
// guests can see. "View profile" goes to the vendor's profile (V16), a later slice.
function PreviewPanel({ stall, items }: { stall: ApprovedStall; items: ListingItem[] }) {
  const shown = items.filter((i) => !i.hidden).slice(0, 2);
  return (
    <Panel title={TEXT.consumers}>
      <div className={styles.preview}>
        <div className={styles.previewHead}>
          <Thumb size={44} shape="round" />
          <span className={ui.rowText}>
            <span className={ui.rowTitle}>{stall.vendor.name}</span>
            <span className={ui.muted}>{TEXT.stallLine(stall.number, stall.type)}</span>
          </span>
        </div>
        <p className={styles.previewBlurb}>{stall.listing?.blurb || TEXT.noBlurb}</p>
        {shown.length > 0 && (
          <ul className={styles.previewItems}>
            {shown.map((i) => (
              <li key={i.id}>
                <span>{i.name}</span>
                <b>{lkr(i.priceLkr)}</b>
              </li>
            ))}
          </ul>
        )}
        <MaybeLink className={ui.textLink}>{TEXT.viewProfile}</MaybeLink>
      </div>
    </Panel>
  );
}

// "Event rules" (V82): the rules of your stall type's slot, one white row each.
function RulesPanel({ rules }: { rules: string[] }) {
  return (
    <Panel title={TEXT.rules} empty={TEXT.noRules}>
      {rules.length > 0 && (
        <ul className={ui.rows}>
          {rules.map((r) => (
            <li key={r} className={`${ui.row} ${styles.rule}`}>
              <span className={ui.rowTitle}>{r}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// ---------- Add an item (V77) ----------

const DIALOG_TEXT = {
  addTitle: "Add an item",
  editTitle: "Edit item",
  subtitle: (event: string, number: string | null) => [event, number && `stall ${number}`].filter(Boolean).join(" · "),
  close: "Close",
  name: "Item name",
  namePlaceholder: "Cheese kottu",
  type: "Type",
  price: "Price for this event",
  pricePlaceholder: "LKR 1,400",
  keywords: "Search words",
  keywordsPlaceholder: "kottu, cheese",
  keywordsHint: "Guests searching these find your stall",
  soldOut: "Sold out",
  soldOutHint: "Hides it from item search until you switch it back",
  hiddenNote: (reason: string) => `The organiser hid this item${reason ? `: it ${reason}` : ""}. It stays hidden until they show it again.`,
  delete: "Delete item",
  cancel: "Cancel",
  save: "Save item",
  errors: {
    name: "Give the item a name, up to 60 characters.",
    kind: "Pick what kind of item it is.",
    price: "Enter the price as a whole number of rupees, more than 0.",
  } as Record<string, string>,
} as const;

// "Add an item" (V77) at ?dialog=add, and the same form filled in at ?dialog=edit&item=<id>,
// with "Delete item". The price is for this event only.
function ItemDialog({ row, stall, query }: { row: VendorStallEvent; stall: ApprovedStall; query: Query }) {
  if (query.dialog !== "add" && query.dialog !== "edit") return null;
  const item = query.dialog === "edit" ? stall.listing?.items.find((i) => i.id === query.item) : undefined;
  if (query.dialog === "edit" && !item) return null;
  const eventId = row.event.id;
  const close = routes.vendorArea.listingFor(eventId);
  const kind = item?.kind ?? ITEM_KINDS[0];

  return (
    <Dialog
      title={item ? DIALOG_TEXT.editTitle : DIALOG_TEXT.addTitle}
      subtitle={DIALOG_TEXT.subtitle(row.event.title, stall.number)}
      closeHref={close}
      closeLabel={DIALOG_TEXT.close}
      width={560}
    >
      <form action={saveListingItem.bind(null, eventId, item?.id ?? null)} className={styles.form}>
        {query.error && DIALOG_TEXT.errors[query.error] && (
          <p className={forms.alert} role="alert">
            {DIALOG_TEXT.errors[query.error]}
          </p>
        )}
        {item?.hidden && <p className={styles.dialogNote}>{DIALOG_TEXT.hiddenNote(item.note ? forVendor(item.note) : "")}</p>}
        <label className={forms.field}>
          <span className={forms.label}>{DIALOG_TEXT.name}</span>
          <input
            name="name"
            required
            maxLength={60}
            defaultValue={item?.name ?? ""}
            placeholder={DIALOG_TEXT.namePlaceholder}
            aria-invalid={query.error === "name" ? true : undefined}
            className={forms.input}
          />
        </label>
        <fieldset className={styles.typeField}>
          <legend className={styles.typeTitle}>{DIALOG_TEXT.type}</legend>
          <div className={vendorStyles.typePicker}>
            {ITEM_KINDS.map((k) => (
              <label key={k} className={`${ui.searchChip} ${vendorStyles.typeChip}`}>
                <input type="radio" name="kind" value={k} defaultChecked={k === kind} required />
                {k}
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.pair}>
          <label className={forms.field}>
            <span className={forms.label}>{DIALOG_TEXT.price}</span>
            <input
              name="price"
              required
              inputMode="numeric"
              defaultValue={item ? lkr(item.priceLkr) : ""}
              placeholder={DIALOG_TEXT.pricePlaceholder}
              aria-invalid={query.error === "price" ? true : undefined}
              className={forms.input}
            />
          </label>
          <label className={forms.field}>
            <span className={forms.label}>{DIALOG_TEXT.keywords}</span>
            <input
              name="keywords"
              defaultValue={item?.keywords?.join(", ") ?? ""}
              placeholder={DIALOG_TEXT.keywordsPlaceholder}
              aria-describedby="keywords-hint"
              className={forms.input}
            />
            <span id="keywords-hint" className={styles.pairHint}>
              {DIALOG_TEXT.keywordsHint}
            </span>
          </label>
        </div>
        <label className={styles.sold}>
          <input type="checkbox" name="soldOut" defaultChecked={item?.soldOut ?? false} aria-describedby="sold-hint" />
          <span className={styles.soldText}>
            {DIALOG_TEXT.soldOut}
            <span id="sold-hint">{DIALOG_TEXT.soldOutHint}</span>
          </span>
        </label>
        <div className={styles.dialogButtons}>
          {item && (
            <button
              type="submit"
              formAction={removeListingItem.bind(null, eventId, item.id)}
              formNoValidate
              className={`${forms.bigButton} ${forms.bigButtonDanger} ${styles.delete}`}
            >
              {DIALOG_TEXT.delete}
            </button>
          )}
          <Link href={close} scroll={false} className={`${forms.bigButton} ${forms.bigButtonQuiet} ${styles.cancel}`}>
            {DIALOG_TEXT.cancel}
          </Link>
          <button type="submit" className={`${forms.bigButton} ${forms.bigButtonPrimary} ${styles.saveItem}`}>
            {DIALOG_TEXT.save}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
