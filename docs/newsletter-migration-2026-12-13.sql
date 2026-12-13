-- Apply by hand in Supabase. This touches the production newsletter_subscribers table.
-- It adds two nullable columns and does not update any existing row.
-- Needs approval before it is run.

ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "unsubscribed_at" TIMESTAMP(3);
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "confirmed_at" TIMESTAMP(3);
