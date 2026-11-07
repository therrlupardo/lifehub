// Generates the Prisma seed + tag migrations of the stretching library (#17) from
// Free Exercise DB, pinned to DATASET_COMMIT (see mapping.mjs and README.md).
//
//   node scripts/free-exercise-db-seed/generate-migration.mjs
//   node scripts/free-exercise-db-seed/generate-migration.mjs --input path/to/exercises.json
//
// Without --input the dataset is downloaded from the pinned commit, so the
// output is reproducible either way.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DATASET_URL,
  renderSeedMigration,
  renderTagMigration,
  selectExercises,
} from './mapping.mjs';
import { TRANSLATIONS_PL } from './translations-pl.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = join(here, '../../libs/database/prisma/migrations');
const existingSeedPath = join(
  migrationsDirectory,
  '20260803062942_seed_training_content/migration.sql',
);
const existingTranslationPath = join(
  migrationsDirectory,
  '20261107130000_translate_training_content_pl/migration.sql',
);
const seedOutputPath = join(
  migrationsDirectory,
  '20261107100000_seed_free_exercise_db/migration.sql',
);
const tagOutputPath = join(
  migrationsDirectory,
  '20261107150100_tag_free_exercise_db/migration.sql',
);

// region Inputs

/** id → name of the hand-written seed's exercises as they end up after all
 * migrations: the English seed, overridden by its Polish translation. Feeds
 * the name-collision guard, so a dataset stretch can't duplicate a Polish name. */
function readExistingExercises() {
  const seedRows = readFileSync(existingSeedPath, 'utf8').matchAll(
    /\('(10000000-[0-9a-f-]{27})', '((?:[^']|'')*)'/g,
  );
  const existing = new Map(
    [...seedRows].map(([, id, name]) => [id, unquote(name)]),
  );
  if (existing.size === 0) {
    throw new Error(`No exercises parsed from ${existingSeedPath}`);
  }

  // The name UPDATE's VALUES rows are ('id', 'english name', 'polish name').
  const [nameUpdate] = readFileSync(existingTranslationPath, 'utf8').split(
    'UPDATE "Exercise" AS e SET "description"',
  );
  const translatedRows = nameUpdate.matchAll(
    /\('(10000000-[0-9a-f-]{27})', '(?:[^']|'')*', '((?:[^']|'')*)'\)/g,
  );
  let translatedCount = 0;
  for (const [, id, polishName] of translatedRows) {
    if (!existing.has(id)) {
      throw new Error(`Translation of an unknown exercise: ${id}`);
    }
    existing.set(id, unquote(polishName));
    translatedCount += 1;
  }
  if (translatedCount !== existing.size) {
    throw new Error(
      `${existingTranslationPath} translates ${translatedCount} of ${existing.size} exercises`,
    );
  }
  return existing;
}

function unquote(sqlText) {
  return sqlText.replaceAll("''", "'");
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

const inserts = selectExercises(
  await readDataset(process.argv.slice(2)),
  readExistingExercises(),
  TRANSLATIONS_PL,
);
writeFileSync(seedOutputPath, renderSeedMigration(inserts));
mkdirSync(dirname(tagOutputPath), { recursive: true });
writeFileSync(tagOutputPath, renderTagMigration(inserts));
console.log(
  `Wrote ${seedOutputPath} (${inserts.length} new exercises) and ${tagOutputPath}`,
);
