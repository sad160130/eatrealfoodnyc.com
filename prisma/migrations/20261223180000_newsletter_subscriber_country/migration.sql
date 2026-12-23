-- Coarse signup country from the Vercel IP country header.
-- Additive only. Existing rows stay unchanged. NULL means the header was absent
-- or the column was not written. Needs approval before it is run in production.

ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "country" TEXT;
