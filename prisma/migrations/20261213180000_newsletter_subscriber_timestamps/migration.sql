-- Unsubscribe and confirm timestamps. Additive only.
-- Existing rows stay unchanged. NULL means the event was not recorded.

ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "unsubscribed_at" TIMESTAMP(3);
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "confirmed_at" TIMESTAMP(3);
