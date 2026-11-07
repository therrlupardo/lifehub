-- Exercise tags (body parts, training types) and Polish text for the legacy
-- boot-seeded training content.
--
-- 1. Schema: Exercise.bodyParts (BODY_PARTS keys of @lifehub/domain) and
--    Exercise.trainingTypes (TrainingType keys). The exercise picker filters by
--    both; a routine is offered only exercises of its own type.
-- 2. Photos are no longer used: the Free Exercise DB image URLs that earlier
--    versions of 20261107100000_seed_free_exercise_db wrote are cleared (the
--    `media` column itself stays).
-- 3. The hand-written seed (10000000-…, deployed) is tagged by id.
-- 4. The legacy TrainingSeedService (TypeScript boot seed, removed in 7861f02)
--    created 10 English exercises and 2 routines with RANDOM ids in databases
--    that ran it, so they are matched BY THEIR ORIGINAL ENGLISH NAME (and
--    description): tagged first, then translated. Where the rows don't exist
--    every statement is a no-op.
-- 5. Any other exercise still without a training type (one the owner created
--    before this migration) is offered to every type, so it doesn't vanish
--    from the picker. Free Exercise DB rows (11000000-…) are tagged by the
--    generated 20261107150100_tag_free_exercise_db.

-- region Schema

ALTER TABLE "Exercise" ADD COLUMN "bodyParts" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Exercise" ADD COLUMN "trainingTypes" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- endregion

-- region Photos

UPDATE "Exercise" SET "media" = ARRAY[]::TEXT[]
WHERE EXISTS (
  SELECT 1 FROM unnest("media") AS photo
  WHERE photo LIKE 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/%'
);

-- endregion

-- region Hand-written seed tags

UPDATE "Exercise" AS e
SET "bodyParts" = t.body_parts, "trainingTypes" = t.training_types
FROM (VALUES
  ('10000000-0000-0000-0000-000000000001', ARRAY['shoulders', 'forearms']::TEXT[], ARRAY['hangboard']::TEXT[]), -- isometric hang (4, open grip)
  ('10000000-0000-0000-0000-000000000002', ARRAY['shoulders', 'forearms']::TEXT[], ARRAY['hangboard']::TEXT[]), -- isometric hang (front 3, open grip)
  ('10000000-0000-0000-0000-000000000003', ARRAY['shoulders', 'forearms']::TEXT[], ARRAY['hangboard']::TEXT[]), -- isometric hang (front 2, open grip)
  ('10000000-0000-0000-0000-000000000004', ARRAY['shoulders', 'forearms']::TEXT[], ARRAY['hangboard']::TEXT[]), -- isometric hang (middle 2, open grip)
  ('10000000-0000-0000-0000-000000000005', ARRAY['shoulders', 'forearms']::TEXT[], ARRAY['hangboard']::TEXT[]), -- isometric hang (front 2, half crimp)
  ('10000000-0000-0000-0000-000000000006', ARRAY['shoulders', 'forearms']::TEXT[], ARRAY['hangboard']::TEXT[]), -- isometric hang (middle 2, half crimp)
  ('10000000-0000-0000-0000-000000000007', ARRAY['shoulders', 'back', 'core']::TEXT[], ARRAY['stretching']::TEXT[]), -- upward salute
  ('10000000-0000-0000-0000-000000000008', ARRAY['back', 'hamstrings', 'calves']::TEXT[], ARRAY['stretching']::TEXT[]), -- toe touch
  ('10000000-0000-0000-0000-000000000009', ARRAY['hips', 'quads']::TEXT[], ARRAY['stretching']::TEXT[]), -- lunge
  ('10000000-0000-0000-0000-00000000000a', ARRAY['chest', 'back', 'core']::TEXT[], ARRAY['stretching']::TEXT[]), -- upward dog
  ('10000000-0000-0000-0000-00000000000b', ARRAY['shoulders', 'back', 'glutes']::TEXT[], ARRAY['stretching']::TEXT[]), -- child's pose
  ('10000000-0000-0000-0000-00000000000c', ARRAY['shoulders', 'back', 'hamstrings', 'calves']::TEXT[], ARRAY['stretching']::TEXT[]), -- downward dog
  ('10000000-0000-0000-0000-00000000000d', ARRAY['back', 'hips', 'hamstrings']::TEXT[], ARRAY['stretching']::TEXT[]), -- wide leg bend
  ('10000000-0000-0000-0000-00000000000e', ARRAY['shoulders', 'chest']::TEXT[], ARRAY['stretching']::TEXT[]), -- chest opener
  ('10000000-0000-0000-0000-00000000000f', ARRAY['hips', 'quads']::TEXT[], ARRAY['stretching']::TEXT[]), -- side lunge
  ('10000000-0000-0000-0000-000000000010', ARRAY['quads', 'calves']::TEXT[], ARRAY['stretching']::TEXT[]), -- thunderbolt
  ('10000000-0000-0000-0000-000000000011', ARRAY['hips', 'glutes']::TEXT[], ARRAY['stretching']::TEXT[]), -- pigeon
  ('10000000-0000-0000-0000-000000000012', ARRAY['back', 'glutes']::TEXT[], ARRAY['stretching']::TEXT[]), -- seated twist
  ('10000000-0000-0000-0000-000000000013', ARRAY['back', 'glutes']::TEXT[], ARRAY['stretching']::TEXT[]), -- knees-to-chest
  ('10000000-0000-0000-0000-000000000014', ARRAY['hips', 'glutes']::TEXT[], ARRAY['stretching']::TEXT[]), -- lying figure four
  ('10000000-0000-0000-0000-000000000015', ARRAY['hamstrings']::TEXT[], ARRAY['stretching']::TEXT[]), -- lying hamstring
  ('10000000-0000-0000-0000-000000000016', ARRAY['hips']::TEXT[], ARRAY['stretching']::TEXT[]), -- reclined butterfly
  ('10000000-0000-0000-0000-000000000017', ARRAY['chest', 'back', 'glutes']::TEXT[], ARRAY['stretching']::TEXT[]), -- spinal twist
  ('10000000-0000-0000-0000-000000000018', ARRAY['quads']::TEXT[], ARRAY['stretching']::TEXT[]), -- quad stretch
  ('10000000-0000-0000-0000-000000000019', ARRAY['hips']::TEXT[], ARRAY['stretching']::TEXT[]), -- butterfly
  ('10000000-0000-0000-0000-00000000001a', ARRAY['back', 'hamstrings']::TEXT[], ARRAY['stretching']::TEXT[]), -- seated fold
  ('10000000-0000-0000-0000-00000000001b', ARRAY['neck', 'back', 'hamstrings']::TEXT[], ARRAY['stretching']::TEXT[]) -- plow
) AS t (id, body_parts, training_types)
WHERE e."id" = t.id;

-- endregion

-- region Legacy boot seed (matched by English name)

UPDATE "Exercise" AS e
SET "bodyParts" = t.body_parts, "trainingTypes" = t.training_types
FROM (VALUES
  ('Hamstring floor stretch', ARRAY['back', 'hamstrings']::TEXT[], ARRAY['stretching']::TEXT[]),
  ('Hip flexor lunge stretch', ARRAY['hips', 'quads']::TEXT[], ARRAY['stretching']::TEXT[]),
  ('Cat-cow spinal mobility', ARRAY['back', 'core']::TEXT[], ARRAY['stretching']::TEXT[]),
  ('Shoulder doorway stretch', ARRAY['shoulders', 'chest']::TEXT[], ARRAY['stretching']::TEXT[]),
  ('Standing quad stretch', ARRAY['quads']::TEXT[], ARRAY['stretching']::TEXT[]),
  ('Seated forward fold', ARRAY['back', 'hamstrings']::TEXT[], ARRAY['stretching']::TEXT[]),
  ('Half-crimp hang, 20mm edge', ARRAY['shoulders', 'forearms']::TEXT[], ARRAY['hangboard']::TEXT[]),
  ('Open-hand hang, jug', ARRAY['shoulders', 'forearms']::TEXT[], ARRAY['hangboard']::TEXT[]),
  ('Three-finger pocket hang', ARRAY['shoulders', 'forearms']::TEXT[], ARRAY['hangboard']::TEXT[]),
  ('Hangboard pull-up', ARRAY['shoulders', 'back', 'arms', 'forearms']::TEXT[], ARRAY['hangboard', 'strength']::TEXT[])
) AS t (en, body_parts, training_types)
WHERE e."name" = t.en;

-- Descriptions only while they still hold the original English text.
UPDATE "Exercise" AS e SET "description" = t.pl
FROM (VALUES
  ('Hamstring floor stretch',
   'Sit with one leg extended, the other bent, and reach toward the extended foot, keeping the back straight.',
   'Usiądź z jedną nogą wyprostowaną, drugą ugiętą.' || E'\n' || 'Sięgnij w stronę stopy wyprostowanej nogi, trzymając plecy prosto.'),
  ('Hip flexor lunge stretch',
   'Kneel in a low lunge with the back knee down and gently push the hips forward.',
   'Uklęknij w niskim wykroku, tylne kolano na podłodze.' || E'\n' || 'Delikatnie wypchnij biodra do przodu.'),
  ('Cat-cow spinal mobility',
   'On hands and knees, alternate arching and rounding the spine in a slow, controlled flow.',
   'Uklęknij w podporze na dłoniach i kolanach.' || E'\n' || 'Na przemian wyginaj kręgosłup w dół i zaokrąglaj plecy w górę — powoli i płynnie.'),
  ('Shoulder doorway stretch',
   'Place a forearm on a doorframe and lean forward through the door to open the chest and shoulder.',
   'Oprzyj przedramię o futrynę drzwi.' || E'\n' || 'Pochyl się do przodu przez drzwi, otwierając klatkę piersiową i bark.'),
  ('Standing quad stretch',
   'Standing on one leg, pull the opposite heel toward the glute, keeping knees together.',
   'Stań na jednej nodze i przyciągnij piętę drugiej do pośladka.' || E'\n' || 'Trzymaj kolana razem.'),
  ('Seated forward fold',
   'Sit with both legs extended and hinge at the hips to reach toward the toes.',
   'Usiądź z obiema nogami wyprostowanymi.' || E'\n' || 'Pochyl się z bioder, sięgając do palców stóp.'),
  ('Half-crimp hang, 20mm edge',
   'Hang from a 20mm edge in a half-crimp grip, shoulders engaged, feet off the ground or lightly assisted.',
   'Zwis na listwie 20 mm w półzacisku, barki aktywne.' || E'\n' || 'Stopy w powietrzu albo lekko odciążone na podłodze.'),
  ('Open-hand hang, jug',
   'Hang from a large jug hold in an open-hand grip to build base finger and shoulder strength.',
   'Zwis na dużej klamie w chwycie otwartym.' || E'\n' || 'Buduje podstawową siłę palców i barków.'),
  ('Three-finger pocket hang',
   'Hang from a medium pocket using the middle three fingers, alternating hands across sets.',
   'Zwis w średniej dziurce na trzech środkowych palcach.' || E'\n' || 'Między seriami zmieniaj ręce.'),
  ('Hangboard pull-up',
   'From a dead hang on the hangboard jugs, pull up until the chin clears the board.',
   'Zacznij od swobodnego zwisu na klamach chwytotablicy.' || E'\n' || 'Podciągnij się, aż broda znajdzie się nad chwytotablicą.')
) AS t (name, en, pl)
WHERE e."name" = t.name AND e."description" = t.en;

UPDATE "Exercise" AS e SET "name" = t.pl
FROM (VALUES
  ('Hamstring floor stretch', 'Rozciąganie tyłu uda w siadzie'),
  ('Hip flexor lunge stretch', 'Rozciąganie zginacza biodra w wykroku'),
  ('Cat-cow spinal mobility', 'Kot-krowa (mobilizacja kręgosłupa)'),
  ('Shoulder doorway stretch', 'Rozciąganie barku w futrynie'),
  ('Standing quad stretch', 'Rozciąganie przodu uda na stojąco'),
  ('Seated forward fold', 'Skłon do przodu w siadzie'),
  ('Half-crimp hang, 20mm edge', 'Zwis w półzacisku na listwie 20 mm'),
  ('Open-hand hang, jug', 'Zwis w chwycie otwartym na klamie'),
  ('Three-finger pocket hang', 'Zwis na trzech palcach w dziurce'),
  ('Hangboard pull-up', 'Podciąganie na chwytotablicy')
) AS t (en, pl)
WHERE e."name" = t.en;

UPDATE "Routine" SET "name" = 'Wieczorne rozciąganie'
WHERE "name" = 'Evening stretch routine';

UPDATE "Routine" SET "name" = 'Siłowy trening na chwytotablicy'
WHERE "name" = 'Hangboard strength session';

-- endregion

-- region Untagged own exercises

UPDATE "Exercise"
SET "trainingTypes" = ARRAY['stretching', 'strength', 'hangboard']::TEXT[]
WHERE cardinality("trainingTypes") = 0 AND "id" NOT LIKE '11000000-%';

-- endregion
