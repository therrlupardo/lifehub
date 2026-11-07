// Pure mapping rules: Free Exercise DB entries → lifehub `Exercise` rows → SQL.
// No I/O here, so the rules are unit-testable (mapping.test.mjs); the entry
// point that fetches the dataset and writes the migrations is generate-migration.mjs.
import { createHash } from 'node:crypto';

// region Dataset source

/** Upstream commit the seed is pinned to. Bumping it is a deliberate act (new
 * migration, see README), never a silent drift. */
export const DATASET_COMMIT = 'f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5';

export const DATASET_URL = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${DATASET_COMMIT}/dist/exercises.json`;

// endregion

// region Selection rules

/** Id prefix of rows seeded from Free Exercise DB (hand-written seed: `10000000-…`). */
const DATASET_ID_PREFIX = '11000000-0000-0000-0000-';

/**
 * Dataset entries already covered by the hand-written seed
 * (`20260803062942_seed_training_content`). They are not inserted again — the
 * existing row (and every routine pointing at it) stays as it is; its body
 * parts and training types are tagged by hand in
 * `20261107150000_exercise_tags_and_legacy_pl`.
 */
export const COVERED_BY_EXISTING = {
  Childs_Pose: '10000000-0000-0000-0000-00000000000b', // child's pose
  Hug_Knees_To_Chest: '10000000-0000-0000-0000-000000000013', // knees-to-chest
  Standing_Toe_Touches: '10000000-0000-0000-0000-000000000008', // toe touch
  Ankle_On_The_Knee: '10000000-0000-0000-0000-000000000014', // lying figure four
  Upward_Stretch: '10000000-0000-0000-0000-000000000007', // upward salute
  Hamstring_Stretch: '10000000-0000-0000-0000-000000000015', // lying hamstring
  Quad_Stretch: '10000000-0000-0000-0000-000000000018', // quad stretch
  Kneeling_Hip_Flexor: '10000000-0000-0000-0000-000000000009', // lunge
};

/** Partner-assisted (PNF) stretches — useless for solo home training. */
export const EXCLUDED = new Set([
  'Adductor_Groin',
  'Behind_Head_Chest_Stretch',
  'Lying_Bent_Leg_Groin',
  'Lying_Crossover',
  'Lying_Glute',
  'Lying_Hamstring',
  'Lying_Prone_Quadriceps',
  'Overhead_Lat',
  'Overhead_Triceps',
  'Seated_Biceps',
  'Seated_Front_Deltoid',
  'Seated_Glute',
  'Seated_Hamstring',
]);

const SELECTED_CATEGORY = 'stretching';

// endregion

// region Tags

/**
 * Body-part keys in display order — mirrors `BODY_PARTS` in
 * libs/domain/src/lib/training/body-parts.ts (the test keeps them in sync).
 */
export const BODY_PART_KEYS = [
  'neck',
  'shoulders',
  'chest',
  'back',
  'arms',
  'forearms',
  'core',
  'hips',
  'glutes',
  'quads',
  'hamstrings',
  'calves',
];

/** Dataset muscle → app body part. Every muscle the dataset uses must be here,
 * so a new one fails the generator instead of silently losing a tag. */
export const MUSCLE_BODY_PARTS = {
  abdominals: 'core',
  abductors: 'hips',
  adductors: 'hips',
  biceps: 'arms',
  calves: 'calves',
  chest: 'chest',
  forearms: 'forearms',
  glutes: 'glutes',
  hamstrings: 'hamstrings',
  lats: 'back',
  'lower back': 'back',
  'middle back': 'back',
  neck: 'neck',
  quadriceps: 'quads',
  shoulders: 'shoulders',
  traps: 'back',
  triceps: 'arms',
};

/** Body parts the dataset's muscles miss: these hip-flexor and groin stretches
 * list only quadriceps / hamstrings, but the owner looks for them under
 * "Biodra". */
export const EXTRA_BODY_PARTS = {
  Intermediate_Groin_Stretch: ['hips'],
  Intermediate_Hip_Flexor_and_Quad_Stretch: ['hips'],
  Standing_Hip_Flexors: ['hips'],
};

/** Body parts of a dataset entry: primary + secondary muscles mapped through
 * `MUSCLE_BODY_PARTS`, plus `EXTRA_BODY_PARTS`, unique, in display order. */
export function bodyPartsFor(entry) {
  const parts = new Set(
    Object.hasOwn(EXTRA_BODY_PARTS, entry.id) ? EXTRA_BODY_PARTS[entry.id] : [],
  );
  for (const muscle of [...entry.primaryMuscles, ...entry.secondaryMuscles]) {
    if (!Object.hasOwn(MUSCLE_BODY_PARTS, muscle)) {
      throw new Error(
        `Unknown muscle "${muscle}" in ${entry.id} — map it in MUSCLE_BODY_PARTS`,
      );
    }
    parts.add(MUSCLE_BODY_PARTS[muscle]);
  }
  if (parts.size === 0) {
    throw new Error(`No body part for ${entry.id}`);
  }
  return BODY_PART_KEYS.filter((key) => parts.has(key));
}

/** Routine types (TrainingType keys) a dataset entry is offered to, by its
 * category: stretching (foam rolling / SMR included) or strength. */
export function trainingTypesFor(entry) {
  switch (entry.category) {
    case 'stretching':
      return ['stretching'];
    case 'strength':
    case 'powerlifting':
    case 'strongman':
    case 'olympic weightlifting':
    case 'plyometrics':
      return ['strength'];
    default:
      throw new Error(
        `No training type for category "${entry.category}" (${entry.id})`,
      );
  }
}

// endregion

// region Mapping

/** Validates one untrusted dataset entry; throws with the entry id on any surprise. */
function assertEntryShape(entry) {
  const label =
    typeof entry?.id === 'string' ? entry.id : JSON.stringify(entry);
  const isStringArray = (value) =>
    Array.isArray(value) && value.every((item) => typeof item === 'string');
  if (
    typeof entry?.id !== 'string' ||
    typeof entry.name !== 'string' ||
    typeof entry.category !== 'string' ||
    !isStringArray(entry.instructions) ||
    !isStringArray(entry.primaryMuscles) ||
    !isStringArray(entry.secondaryMuscles)
  ) {
    throw new Error(`Unexpected dataset entry shape: ${label}`);
  }
}

/** Deterministic row id derived from the dataset id — stable across regenerations
 * and independent of dataset order. */
export function exerciseIdFor(datasetId) {
  const hash = createHash('sha256').update(datasetId).digest('hex');
  return `${DATASET_ID_PREFIX}${hash.slice(0, 12)}`;
}

/** Polish name + description of a dataset entry; throws when the translation
 * is missing or malformed — English text must never reach the database. */
function translationFor(entry, translations) {
  const translation = Object.hasOwn(translations, entry.id)
    ? translations[entry.id]
    : undefined;
  if (translation === undefined) {
    throw new Error(
      `Missing Polish translation for ${entry.id} ("${entry.name}") — add it to translations-pl.mjs`,
    );
  }
  const steps = Array.isArray(translation.steps)
    ? translation.steps.map((step) =>
        typeof step === 'string' ? step.trim() : '',
      )
    : [];
  const name =
    typeof translation.name === 'string' ? translation.name.trim() : '';
  if (
    name.length === 0 ||
    steps.length === 0 ||
    steps.some((step) => step.length === 0)
  ) {
    throw new Error(`Malformed Polish translation for ${entry.id}`);
  }
  // Steps are ordered; one per line keeps them readable as-is.
  return { name, description: steps.join('\n') };
}

/**
 * Picks the dataset rows to insert, with their Polish text and tags (photos
 * are deliberately not seeded). `existingExercises` (id → current name of the
 * hand-written seed) validates the COVERED_BY_EXISTING targets and guards
 * against an unmapped duplicate sneaking in under the same name.
 * `translations` (dataset id → Polish name + steps, see translations-pl.mjs)
 * must cover exactly the inserted entries.
 */
export function selectExercises(dataset, existingExercises, translations) {
  if (!Array.isArray(dataset)) {
    throw new Error('Dataset is not a JSON array');
  }
  dataset.forEach(assertEntryShape);

  const selected = dataset
    .filter((entry) => entry.category === SELECTED_CATEGORY)
    .filter((entry) => !EXCLUDED.has(entry.id))
    .sort((left, right) => left.id.localeCompare(right.id, 'en'));

  for (const datasetId of [...Object.keys(COVERED_BY_EXISTING), ...EXCLUDED]) {
    if (!dataset.some((entry) => entry.id === datasetId)) {
      throw new Error(`Rule references a missing dataset entry: ${datasetId}`);
    }
  }
  for (const existingId of Object.values(COVERED_BY_EXISTING)) {
    if (!existingExercises.has(existingId)) {
      throw new Error(
        `COVERED_BY_EXISTING targets an unknown row: ${existingId}`,
      );
    }
  }

  const inserts = [];
  const seenIds = new Set();
  const seenNames = new Set(
    [...existingExercises.values()].map((name) => name.toLowerCase()),
  );
  for (const entry of selected) {
    if (Object.hasOwn(COVERED_BY_EXISTING, entry.id)) {
      continue;
    }
    const { name, description } = translationFor(entry, translations);
    const nameKey = name.toLowerCase();
    if (seenNames.has(nameKey)) {
      throw new Error(
        `Name collision for ${entry.id} ("${name}") — map it in COVERED_BY_EXISTING or EXCLUDED`,
      );
    }
    seenNames.add(nameKey);
    const id = exerciseIdFor(entry.id);
    if (seenIds.has(id)) {
      throw new Error(`Id collision for ${entry.id}: ${id}`);
    }
    seenIds.add(id);
    inserts.push({
      id,
      datasetId: entry.id,
      name,
      description,
      bodyParts: bodyPartsFor(entry),
      trainingTypes: trainingTypesFor(entry),
    });
  }
  if (inserts.length === 0) {
    throw new Error('Selection is empty — dataset layout changed?');
  }
  const insertedIds = new Set(inserts.map((row) => row.datasetId));
  const unused = Object.keys(translations).filter((id) => !insertedIds.has(id));
  if (unused.length > 0) {
    throw new Error(
      `Translations for entries that are not inserted: ${unused.join(', ')}`,
    );
  }
  return inserts;
}

// endregion

// region SQL rendering

/** Single-quoted SQL literal (standard_conforming_strings — only `'` needs escaping). */
export function sqlLiteral(value) {
  if (value.includes('\u0000')) {
    throw new Error('NUL byte in SQL literal');
  }
  return `'${value.replaceAll("'", "''")}'`;
}

function sqlTextArray(values) {
  return values.length === 0
    ? 'ARRAY[]::TEXT[]'
    : `ARRAY[${values.map(sqlLiteral).join(', ')}]::TEXT[]`;
}

const GENERATED_HEADER =
  '-- GENERATED by scripts/free-exercise-db-seed/generate-migration.mjs — do not edit by hand.';

/** The seed migration.sql (`20261107100000`) for rows from `selectExercises`.
 * It predates the tag columns, so it inserts the text only — and no photos. */
export function renderSeedMigration(inserts) {
  const insertRows = inserts.map((row, index) => {
    const separator = index < inserts.length - 1 ? ',' : '';
    return `(${sqlLiteral(row.id)}, ${sqlLiteral(row.name)}, ${sqlLiteral(row.description)}, ${sqlTextArray([])})${separator} -- ${row.datasetId}`;
  });
  return [
    GENERATED_HEADER,
    '--',
    '-- Stretching library seeded from Free Exercise DB (#17):',
    '-- https://github.com/yuhonas/free-exercise-db (Unlicense / public domain),',
    `-- pinned to commit ${DATASET_COMMIT}.`,
    '-- Names and descriptions are Polish translations of the dataset text',
    '-- (scripts/free-exercise-db-seed/translations-pl.mjs). No photos: `media` stays',
    '-- empty. Body parts and training types are set by',
    '-- 20261107150100_tag_free_exercise_db, once their columns exist.',
    '--',
    `-- ${inserts.length} new exercises (ids ${DATASET_ID_PREFIX}<sha256(dataset id)[:12]>).`,
    '-- Idempotent: ON CONFLICT DO NOTHING.',
    '',
    'INSERT INTO "Exercise" ("id", "name", "description", "media") VALUES',
    ...insertRows,
    'ON CONFLICT ("id") DO NOTHING;',
    '',
  ].join('\n');
}

/** The tag migration.sql (`20261107150100`): body parts and training types of
 * every seeded dataset row, matched by id. */
export function renderTagMigration(inserts) {
  const valueRows = inserts.map((row, index) => {
    const separator = index < inserts.length - 1 ? ',' : '';
    return `  (${sqlLiteral(row.id)}, ${sqlTextArray(row.bodyParts)}, ${sqlTextArray(row.trainingTypes)})${separator} -- ${row.datasetId}`;
  });
  return [
    GENERATED_HEADER,
    '--',
    '-- Body parts (dataset muscles mapped through MUSCLE_BODY_PARTS) and training',
    '-- types (by dataset category) of the Free Exercise DB rows seeded by',
    '-- 20261107100000_seed_free_exercise_db. Deterministic: rows are matched by id.',
    '',
    'UPDATE "Exercise" AS e',
    'SET "bodyParts" = t.body_parts, "trainingTypes" = t.training_types',
    'FROM (VALUES',
    ...valueRows,
    ') AS t (id, body_parts, training_types)',
    'WHERE e."id" = t.id;',
    '',
  ].join('\n');
}

// endregion
