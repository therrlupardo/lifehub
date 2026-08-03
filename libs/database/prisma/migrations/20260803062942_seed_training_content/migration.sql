-- Seed content for the home-training module (ticket 003, review follow-up).
--
-- Moves the exercise library + starter routines out of TypeScript boot code
-- and into the database, per review comment R1. Routines are per-user
-- (`Routine.userId` is NOT NULL, ADR 0001), but this migration runs BEFORE
-- app boot, so it also provisions the single owner `User` row with a FIXED
-- id. `OwnerService.ensureOwner()` upserts by that SAME id
-- ('00000000-0000-0000-0000-000000000001', see
-- apps/api/src/app/user/owner.constants.ts::OWNER_ID) so runtime and
-- migration agree on one row.
--
-- All ids below are fixed literals so routine items can reference exercises
-- deterministically and this migration is idempotent on retry.

-- Reconcile a pre-existing single owner (installs from before OWNER_ID existed,
-- e.g. a shared/local dev DB) onto the fixed id, instead of inserting a second,
-- disconnected owner. Every User-referencing FK (Goal, ManualEntry, GradeScale,
-- ClimbingSession, Routine, TrainingSession — see their migrations) is
-- `ON UPDATE CASCADE`, so updating the id here cascades to all dependent rows
-- automatically: no orphaned data, no manual per-table repointing needed.
-- Guarded to fire only when there is exactly one User and it isn't already
-- OWNER_ID; a fresh DB has zero User rows and this is a no-op, falling through
-- to the INSERT below. (Multiple pre-existing owners — not expected pre-MVP,
-- single-user only — are left untouched; that scenario needs a manual fix.)
UPDATE "User" SET "id" = '00000000-0000-0000-0000-000000000001'
WHERE "id" <> '00000000-0000-0000-0000-000000000001'
  AND (SELECT count(*) FROM "User") = 1;

-- Owner user (fixed id, matches OWNER_ID in apps/api/src/app/user/owner.constants.ts).
-- Fresh-DB case: no owner exists yet.
INSERT INTO "User" ("id")
VALUES ('00000000-0000-0000-0000-000000000001')
ON CONFLICT ("id") DO NOTHING;

-- Exercises (global content, no userId)
INSERT INTO "Exercise" ("id", "name", "description", "media") VALUES
('10000000-0000-0000-0000-000000000001', 'isometric hang (4, open grip)', 'Hang from a hangboard edge using all four fingers in an open-hand (open grip) position, holding a static, motionless position for the set duration.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000002', 'isometric hang (front 3, open grip)', 'Hang using the front three fingers (index, middle, ring) in an open-hand grip, keeping the pinky off the edge for the set duration.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000003', 'isometric hang (front 2, open grip)', 'Hang using only the front two fingers (index and middle) in an open-hand grip, a demanding two-finger static hold.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000004', 'isometric hang (middle 2, open grip)', 'Hang using the middle two fingers (middle and ring) in an open-hand grip, keeping the index and pinky off the edge.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000005', 'isometric hang (front 2, half crimp)', 'Hang using the front two fingers (index and middle) in a half-crimp grip, first knuckle bent and thumb resting alongside.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000006', 'isometric hang (middle 2, half crimp)', 'Hang using the middle two fingers (middle and ring) in a half-crimp grip, first knuckle bent for the set duration.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000007', 'upward salute', 'Stand tall and reach both arms straight overhead, lengthening the spine and gently arching back.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000008', 'toe touch', 'From standing, hinge forward at the hips and reach toward the toes, letting the head and neck relax.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000009', 'lunge', 'Step one leg forward into a deep lunge, back knee low, stretching the hip flexor of the trailing leg.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-00000000000a', 'upward dog', 'Lying face down, press through the hands to lift the chest and thighs off the floor, opening the front of the body.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-00000000000b', 'child''s pose', 'Kneel and sit back onto the heels, reaching the arms forward and resting the forehead on the floor.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-00000000000c', 'downward dog', 'From hands and knees, lift the hips up and back into an inverted V, pressing the heels toward the floor.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-00000000000d', 'wide leg bend', 'Stand with feet wide apart and fold forward at the hips, letting the head hang toward the floor.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-00000000000e', 'chest opener', 'Clasp the hands behind the back and gently lift the arms while opening the chest and shoulders.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-00000000000f', 'side lunge', 'Step one leg out wide and bend that knee while keeping the other leg straight, stretching the inner thigh.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000010', 'thunderbolt', 'Kneel and sit back onto the heels with the spine tall, stretching the ankles and quadriceps.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000011', 'pigeon', 'From a lunge, bring the front shin across the body and lower the hips to stretch the outer hip and glute.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000012', 'seated twist', 'Sit with legs extended, cross one foot over the opposite knee, and rotate the torso toward the bent leg.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000013', 'knees-to-chest', 'Lying on the back, pull both knees toward the chest to release tension in the lower back.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000014', 'lying figure four', 'Lying on the back, cross one ankle over the opposite knee and pull the far thigh toward the chest.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000015', 'lying hamstring', 'Lying on the back, hold behind one thigh and straighten the leg toward the ceiling to stretch the hamstring.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000016', 'reclined butterfly', 'Lying on the back, bring the soles of the feet together and let the knees fall open to the sides.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000017', 'spinal twist', 'Lying on the back, drop both knees to one side while keeping the shoulders flat on the floor.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000018', 'quad stretch', 'Standing or side-lying, pull one heel toward the glute to stretch the front of the thigh.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-000000000019', 'butterfly', 'Sit with the soles of the feet together and gently press the knees toward the floor.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-00000000001a', 'seated fold', 'Sit with both legs extended forward and fold at the hips, reaching toward the toes.', ARRAY[]::TEXT[]),
('10000000-0000-0000-0000-00000000001b', 'plow', 'Lying on the back, lift the legs overhead and lower the toes toward the floor behind the head.', ARRAY[]::TEXT[])
ON CONFLICT ("id") DO NOTHING;

-- Routine 1: Emil's Sub-max daily fingerboard routine (hangboard), 20s rest between each
INSERT INTO "Routine" ("id", "userId", "name", "type") VALUES
('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Emil''s Sub-max daily fingerboard routine', 'hangboard')
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "RoutineItem" ("id", "routineId", "exerciseId", "order", "sets", "durationS", "reps", "restS") VALUES
('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 0, 6, 10, NULL, 20),
('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 1, 6, 10, NULL, 20),
('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000004', 2, 6, 10, NULL, 20),
('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', 3, 2, 10, NULL, 20),
('30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000004', 4, 2, 10, NULL, 20),
('30000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000005', 5, 2, 10, NULL, 20),
('30000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000006', 6, 2, 10, NULL, 20)
ON CONFLICT ("id") DO NOTHING;

-- Routine 2: Wake Up stretching, 5s rest between each
INSERT INTO "Routine" ("id", "userId", "name", "type") VALUES
('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Wake Up stretching', 'stretching')
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "RoutineItem" ("id", "routineId", "exerciseId", "order", "sets", "durationS", "reps", "restS") VALUES
('30000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000007', 0, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000008', 1, 1, 30, NULL, 5),
('30000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000009', 2, 2, 30, NULL, 5),
('30000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000a', 3, 1, 30, NULL, 5),
('30000000-0000-0000-0000-00000000000c', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000b', 4, 1, 30, NULL, 5),
('30000000-0000-0000-0000-00000000000d', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000c', 5, 1, 30, NULL, 5),
('30000000-0000-0000-0000-00000000000e', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000d', 6, 1, 30, NULL, 5),
('30000000-0000-0000-0000-00000000000f', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000007', 7, 1, 30, NULL, 5)
ON CONFLICT ("id") DO NOTHING;

-- Routine 3: Full body stretching, 5s rest between each
INSERT INTO "Routine" ("id", "userId", "name", "type") VALUES
('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'Full body stretching', 'stretching')
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "RoutineItem" ("id", "routineId", "exerciseId", "order", "sets", "durationS", "reps", "restS") VALUES
('30000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000007', 0, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000011', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000008', 1, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000012', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000000e', 2, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000013', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000000d', 3, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000014', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000000f', 4, 2, 30, NULL, 5),
('30000000-0000-0000-0000-000000000015', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000009', 5, 2, 30, NULL, 5),
('30000000-0000-0000-0000-000000000016', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000000a', 6, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000017', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000000b', 7, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000018', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000000c', 8, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000019', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000010', 9, 1, 30, NULL, 5),
('30000000-0000-0000-0000-00000000001a', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000011', 10, 2, 30, NULL, 5),
('30000000-0000-0000-0000-00000000001b', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000012', 11, 2, 30, NULL, 5),
('30000000-0000-0000-0000-00000000001c', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000013', 12, 1, 30, NULL, 5),
('30000000-0000-0000-0000-00000000001d', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000014', 13, 2, 30, NULL, 5),
('30000000-0000-0000-0000-00000000001e', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000015', 14, 2, 30, NULL, 5),
('30000000-0000-0000-0000-00000000001f', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000016', 15, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000020', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000017', 16, 2, 30, NULL, 5),
('30000000-0000-0000-0000-000000000021', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000018', 17, 2, 30, NULL, 5),
('30000000-0000-0000-0000-000000000022', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000019', 18, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000023', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000001a', 19, 1, 30, NULL, 5),
('30000000-0000-0000-0000-000000000024', '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000001b', 20, 1, 30, NULL, 5)
ON CONFLICT ("id") DO NOTHING;
