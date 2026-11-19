-- Własne Przypomnienie (#120): kind 'custom' carries its own text — Treść
-- (title), an optional Dopisek (body) — and the key of the app screen a tap
-- opens (target; the app maps it to a path, so no free URL is ever stored).

-- AlterTable
ALTER TABLE "NotificationRule" ADD COLUMN "title" TEXT,
ADD COLUMN "body" TEXT,
ADD COLUMN "target" TEXT;

-- Domain guards the API validates too: a custom rule has a non-blank title and
-- a known target (and no routine — see NotificationRule_routineId_check);
-- other kinds carry none of the custom columns.
ALTER TABLE "NotificationRule" ADD CONSTRAINT "NotificationRule_custom_check" CHECK (
    CASE
        WHEN "kind" = 'custom' THEN
            "title" IS NOT NULL
            AND btrim("title") <> ''
            AND "target" IS NOT NULL
        ELSE "title" IS NULL AND "body" IS NULL AND "target" IS NULL
    END
);

ALTER TABLE "NotificationRule" ADD CONSTRAINT "NotificationRule_target_check" CHECK (
    "target" IS NULL OR "target" IN ('dashboard', 'day-plan', 'training', 'goals')
);
