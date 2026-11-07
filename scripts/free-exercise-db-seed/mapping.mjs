// Pure mapping rules: Free Exercise DB entries → lifehub `Exercise` rows → SQL.
// No I/O here, so the rules are unit-testable (mapping.test.mjs); the entry
// point that fetches the dataset and writes the migration is generate-migration.mjs.
import { createHash } from 'node:crypto';

// region Dataset source

/** Upstream commit the seed is pinned to — data AND image URLs. Bumping it is
 * a deliberate act (new migration, see README), never a silent drift. */
export const DATASET_COMMIT = 'f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5';

const DATASET_BASE_URL = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${DATASET_COMMIT}`;

export const DATASET_URL = `${DATASET_BASE_URL}/dist/exercises.json`;

// endregion

// region Selection rules

/** Id prefix of rows seeded from Free Exercise DB (hand-written seed: `10000000-…`). */
const DATASET_ID_PREFIX = '11000000-0000-0000-0000-';

/**
 * Dataset entries already covered by the hand-written seed
 * (`20260803062942_seed_training_content`). They are not inserted again — the
 * existing row (and every routine pointing at it) stays, and only gains the
 * dataset's photos when it has none yet.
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

const IMAGE_PATH = /^[A-Za-z0-9_-]+\/\d+\.jpg$/;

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
    !isStringArray(entry.images)
  ) {
    throw new Error(`Unexpected dataset entry shape: ${label}`);
  }
  const badImage = entry.images.find((path) => !IMAGE_PATH.test(path));
  if (badImage !== undefined) {
    throw new Error(`Unexpected image path in ${label}: ${badImage}`);
  }
}

/** Deterministic row id derived from the dataset id — stable across regenerations
 * and independent of dataset order. */
export function exerciseIdFor(datasetId) {
  const hash = createHash('sha256').update(datasetId).digest('hex');
  return `${DATASET_ID_PREFIX}${hash.slice(0, 12)}`;
}

/** Image path from the dataset → absolute URL pinned to `DATASET_COMMIT`. */
export function imageUrlFor(imagePath) {
  return `${DATASET_BASE_URL}/exercises/${imagePath}`;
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
 * Splits the dataset into rows to insert and photo updates for existing rows.
 * `existingExercises` (id → current name of the hand-written seed) validates
 * the COVERED_BY_EXISTING targets and guards against an unmapped duplicate
 * sneaking in under the same name. `translations` (dataset id → Polish name +
 * steps, see translations-pl.mjs) must cover exactly the inserted entries.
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
  const mediaUpdates = [];
  const seenIds = new Set();
  const seenNames = new Set(
    [...existingExercises.values()].map((name) => name.toLowerCase()),
  );
  for (const entry of selected) {
    const media = entry.images.map(imageUrlFor);
    const existingId = COVERED_BY_EXISTING[entry.id];
    if (existingId !== undefined) {
      mediaUpdates.push({ id: existingId, datasetId: entry.id, media });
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
      media,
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
  return { inserts, mediaUpdates };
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

/** The whole migration.sql for a selection made by `selectExercises`. */
export function renderMigration({ inserts, mediaUpdates }) {
  const insertRows = inserts.map((row, index) => {
    const separator = index < inserts.length - 1 ? ',' : '';
    return `(${sqlLiteral(row.id)}, ${sqlLiteral(row.name)}, ${sqlLiteral(row.description)}, ${sqlTextArray(row.media)})${separator} -- ${row.datasetId}`;
  });
  const updates = mediaUpdates.map(
    (row) =>
      `-- ${row.datasetId}\nUPDATE "Exercise" SET "media" = ${sqlTextArray(row.media)}\nWHERE "id" = ${sqlLiteral(row.id)} AND cardinality("media") = 0;`,
  );
  return [
    '-- GENERATED by scripts/free-exercise-db-seed/generate-migration.mjs — do not edit by hand.',
    '--',
    '-- Stretching library seeded from Free Exercise DB (#17):',
    '-- https://github.com/yuhonas/free-exercise-db (Unlicense / public domain),',
    `-- pinned to commit ${DATASET_COMMIT}; photos are referenced at that commit.`,
    '-- Names and descriptions are Polish translations of the dataset text',
    '-- (scripts/free-exercise-db-seed/translations-pl.mjs).',
    '--',
    `-- ${inserts.length} new exercises (ids ${DATASET_ID_PREFIX}<sha256(dataset id)[:12]>)`,
    `-- + photos for ${mediaUpdates.length} exercises of the hand-written seed that the dataset`,
    '-- also covers (only where they have no media yet, so own photos are never overwritten).',
    '-- Idempotent: inserts are ON CONFLICT DO NOTHING, updates only touch empty media.',
    '',
    'INSERT INTO "Exercise" ("id", "name", "description", "media") VALUES',
    ...insertRows,
    'ON CONFLICT ("id") DO NOTHING;',
    '',
    ...updates.flatMap((update) => [update, '']),
  ].join('\n');
}

// endregion
