-- Newest city inspection when it is newer than the stored letter and has no grade.
-- Null on every existing row. The daily cron fills matched CAMIS going forward.
-- No backfill. No UPDATE.

ALTER TABLE "restaurants" ADD COLUMN IF NOT EXISTS "latest_inspection_date" TEXT;
ALTER TABLE "restaurants" ADD COLUMN IF NOT EXISTS "latest_inspection_score" INTEGER;
ALTER TABLE "restaurants" ADD COLUMN IF NOT EXISTS "latest_inspection_type" TEXT;

COMMENT ON COLUMN "restaurants"."latest_inspection_date" IS
  'M/D/YYYY of a newer ungraded NYC DOHMH inspection. NULL means the stored letter is still the newest graded visit we have recorded.';
COMMENT ON COLUMN "restaurants"."latest_inspection_score" IS
  'Score on that newer ungraded inspection. Does not replace inspection_score.';
COMMENT ON COLUMN "restaurants"."latest_inspection_type" IS
  'inspection_type from NYC Open Data for that newer ungraded inspection.';
