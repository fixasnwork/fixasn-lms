BEGIN;

CREATE TABLE "positions" (
  "id" SERIAL PRIMARY KEY,
  "name" VARCHAR(120) NOT NULL UNIQUE CHECK (length(trim("name")) > 0),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "packages" ADD COLUMN "benefits" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "tryouts" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'SKD', ADD COLUMN "positionId" INTEGER;
ALTER TABLE "tryouts" ADD CONSTRAINT "tryouts_type_check" CHECK ("type" IN ('SKD', 'SKB'));
ALTER TABLE "tryouts" ADD CONSTRAINT "tryouts_position_check" CHECK (("type" = 'SKB' AND "positionId" IS NOT NULL) OR ("type" = 'SKD' AND "positionId" IS NULL));
ALTER TABLE "tryouts" ADD CONSTRAINT "tryouts_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "tryouts_positionId_idx" ON "tryouts"("positionId");
ALTER TABLE "questions" ADD COLUMN "usages" TEXT[] NOT NULL DEFAULT ARRAY['SKD']::TEXT[];
ALTER TABLE "questions" ADD CONSTRAINT "questions_usages_check" CHECK (cardinality("usages") > 0 AND "usages" <@ ARRAY['SKD', 'SKB']::TEXT[]);
CREATE TABLE "questionPositions" (
  "questionId" INTEGER NOT NULL REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "positionId" INTEGER NOT NULL REFERENCES "positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  PRIMARY KEY ("questionId", "positionId")
);
CREATE INDEX "questionPositions_positionId_idx" ON "questionPositions"("positionId");
ALTER TABLE "questions" DROP CONSTRAINT "questions_topicId_category_fkey";
ALTER TABLE "questions" ADD CONSTRAINT "questions_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "questionTopics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "questionTopics" DROP CONSTRAINT "questionTopics_category_check";
ALTER TABLE "questionTopics" ADD CONSTRAINT "questionTopics_category_check" CHECK ("category" IN ('TWK', 'TIU', 'TKP', 'SKB'));
ALTER TABLE "tryoutQuestions" ADD COLUMN "optionWeights" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "tryoutQuestions" ADD CONSTRAINT "tryoutQuestions_weights_check" CHECK (cardinality("optionWeights") IN (0, 5) AND 0 <= ALL("optionWeights"));
ALTER TABLE "tryoutAttempts" ADD COLUMN "snapshot" JSONB, ADD COLUMN "snapshotQuestionCount" INTEGER, ADD COLUMN "snapshotDurationMin" INTEGER, ADD COLUMN "type" TEXT NOT NULL DEFAULT 'SKD';
ALTER TABLE "tryoutAttempts" ADD CONSTRAINT "tryoutAttempts_type_check" CHECK ("type" IN ('SKD', 'SKB'));

COMMIT;
