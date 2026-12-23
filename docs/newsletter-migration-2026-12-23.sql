-- Apply by hand in Supabase. This touches the production newsletter_subscribers table.
-- It adds one nullable column and does not update any existing row.
-- Needs approval before it is run.

ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "country" TEXT;
