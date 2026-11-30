-- Host-kitchen permit attribution. Null on every existing row.
-- inspection_camis is the DOHMH write key for those listings.
-- These columns must not change partner_status, rating, or organic sort.

ALTER TABLE "restaurants" ADD COLUMN "inspection_camis" TEXT;
ALTER TABLE "restaurants" ADD COLUMN "inspection_permit_dba" TEXT;
ALTER TABLE "restaurants" ADD COLUMN "inspection_attribution" TEXT;

COMMENT ON COLUMN "restaurants"."inspection_camis" IS
  'NYC DOHMH CAMIS for the permit this grade was copied from. Set when a listing is inspected under a host kitchen permit.';
COMMENT ON COLUMN "restaurants"."inspection_permit_dba" IS
  'DBA on that permit. For a host kitchen this is the permit holder, not the brand name.';
COMMENT ON COLUMN "restaurants"."inspection_attribution" IS
  'inspected_under_host_kitchen_permit when the letter belongs to a host kitchen. NULL means the listing''s own matched record.';
