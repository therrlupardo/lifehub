-- Zdjęcia pytań (np. „Kto to?”, „Co to za stadion?”). Same bajty trafiają tu z importu
-- (tools/quiz-import) — repo jest publiczne, więc migracja nie zawiera żadnych zdjęć.

-- CreateTable
CREATE TABLE "QuestionImage" (
    "questionId" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "QuestionImage_pkey" PRIMARY KEY ("questionId","role")
);

-- AddForeignKey
ALTER TABLE "QuestionImage" ADD CONSTRAINT "QuestionImage_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
