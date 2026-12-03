ALTER TABLE "tryouts" ADD COLUMN "passingGrade" JSONB;

-- Existing tryout definitions receive the default; immutable attempts stay untouched.
UPDATE "tryouts"
SET "passingGrade" = '{"type":"SKD","preset":"cpns-2026","twk":65,"tiu":80,"tkp":166}'::jsonb
WHERE "type" = 'SKD';
