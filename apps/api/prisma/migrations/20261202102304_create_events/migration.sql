-- CreateEnum
CREATE TYPE "event_status" AS ENUM ('draft', 'published', 'postponed', 'cancelled', 'unpublished');

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organiser_id" UUID NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "summary" VARCHAR(160),
    "category" VARCHAR(60),
    "age_rating" VARCHAR(3) NOT NULL DEFAULT 'all',
    "starts_at" TIMESTAMPTZ(6),
    "ends_at" TIMESTAMPTZ(6),
    "venue_name" VARCHAR(120),
    "address" VARCHAR(300),
    "district" VARCHAR(40),
    "description" TEXT,
    "lineup" JSONB NOT NULL DEFAULT '[]',
    "entry" JSONB NOT NULL DEFAULT '{"kind": "free"}',
    "know" JSONB NOT NULL DEFAULT '{}',
    "status" "event_status" NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMPTZ(6),
    "postponed_from" TIMESTAMPTZ(6),
    "cancel_reason" VARCHAR(500),
    "unpublished_reason" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "events_organiser_id_starts_at_idx" ON "events"("organiser_id", "starts_at");

-- CreateIndex
CREATE INDEX "events_status_starts_at_idx" ON "events"("status", "starts_at");

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_organiser_id_fkey" FOREIGN KEY ("organiser_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The rules Prisma can't write. Each one is also checked in the API (SP-11), but these stop a bug
-- or a hand-written query from saving a bad row.
ALTER TABLE "events" ADD CONSTRAINT events_title_present
CHECK (length(btrim(title)) > 0);

ALTER TABLE "events" ADD CONSTRAINT events_age_rating_valid
CHECK (age_rating IN ('all', '18+', '21+'));

ALTER TABLE "events" ADD CONSTRAINT events_ends_after_start
CHECK (ends_at IS NULL OR (starts_at IS NOT NULL AND ends_at > starts_at));

-- Anything past draft is shown to people, so it needs what the event page shows.
ALTER TABLE "events" ADD CONSTRAINT events_publishable
CHECK (status = 'draft' OR (
  starts_at IS NOT NULL AND venue_name IS NOT NULL AND district IS NOT NULL AND summary IS NOT NULL
  AND published_at IS NOT NULL
));

ALTER TABLE "events" ADD CONSTRAINT events_cancel_reason_matches
CHECK ((status = 'cancelled') = (cancel_reason IS NOT NULL));

ALTER TABLE "events" ADD CONSTRAINT events_postponed_has_old_start
CHECK (status <> 'postponed' OR postponed_from IS NOT NULL);

ALTER TABLE "events" ADD CONSTRAINT events_lineup_is_list
CHECK (jsonb_typeof(lineup) = 'array');

ALTER TABLE "events" ADD CONSTRAINT events_entry_valid
CHECK (entry->>'kind' IN ('free', 'paid'));

ALTER TABLE "events" ADD CONSTRAINT events_know_is_object
CHECK (jsonb_typeof(know) = 'object');
