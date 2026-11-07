// Generates the Prisma seed migration of the stretching library (#17) from
// Free Exercise DB, pinned to DATASET_COMMIT (see mapping.mjs and README.md).
//
//   node scripts/free-exercise-db-seed/generate-migration.mjs
//   node scripts/free-exercise-db-seed/generate-migration.mjs --input path/to/exercises.json
//
// Without --input the dataset is downloaded from the pinned commit, so the
// output is reproducible either way.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATASET_URL, renderMigration, selectExercises } from './mapping.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = join(here, '../../libs/database/prisma/migrations');
const existingSeedPath = join(
  migrationsDirectory,
  '20260803062942_seed_training_content/migration.sql',
);
const outputPath = join(
  migrationsDirectory,
  '20261107100000_seed_free_exercise_db/migration.sql',
);

// region Inputs

/** id → name of the hand-written seed's exercises, read from its migration. */
function readExistingExercises() {
  const sql = readFileSync(existingSeedPath, 'utf8');
  const rows = sql.matchAll(/\('(10000000-[0-9a-f-]{27})', '((?:[^']|'')*)'/g);
  const existing = new Map(
    [...rows].map(([, id, name]) => [id, name.replaceAll("''", "'")]),
  );
  if (existing.size === 0) {
    throw new Error(`No exercises parsed from ${existingSeedPath}`);
  }
  return existing;
}

async function readDataset(argv) {
  const inputFlag = argv.indexOf('--input');
  if (inputFlag !== -1) {
    const inputPath = argv[inputFlag + 1];
    if (!inputPath) throw new Error('--input needs a path');
    console.log(`Reading dataset from ${inputPath}`);
    return JSON.parse(readFileSync(inputPath, 'utf8'));
  }
  console.log(`Downloading dataset from ${DATASET_URL}`);
  const response = await fetch(DATASET_URL);
  if (!response.ok) {
    throw new Error(`Dataset download failed: HTTP ${response.status}`);
  }
  return response.json();
}

// endregion

const selection = selectExercises(
  await readDataset(process.argv.slice(2)),
  readExistingExercises(),
);
writeFileSync(outputPath, renderMigration(selection));
console.log(
  `Wrote ${outputPath}: ${selection.inserts.length} new exercises, ` +
    `${selection.mediaUpdates.length} photo updates of existing ones`,
);
