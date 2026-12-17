-- Apply by hand in Supabase. This creates grade_change_alerts.
-- It does not change any existing table.
-- Needs approval before it is run.
-- The signup form stays up if this table is missing: it returns a friendly
-- unavailable message instead of a server error.

CREATE TABLE IF NOT EXISTS "grade_change_alerts" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "restaurant_slug" TEXT NOT NULL,
    "restaurant_camis" TEXT,
    "source_path" TEXT NOT NULL,
    "grade_at_signup" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unsubscribed_at" TIMESTAMP(3),

    CONSTRAINT "grade_change_alerts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "grade_change_alerts_email_restaurant_slug_key"
    ON "grade_change_alerts"("email", "restaurant_slug");

CREATE INDEX IF NOT EXISTS "grade_change_alerts_restaurant_slug_idx"
    ON "grade_change_alerts"("restaurant_slug");
