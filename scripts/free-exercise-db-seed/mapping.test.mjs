// node --test scripts/free-exercise-db-seed/mapping.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  BODY_PART_KEYS,
  bodyPartsFor,
  COVERED_BY_EXISTING,
  EXCLUDED,
  exerciseIdFor,
  MUSCLE_BODY_PARTS,
  renderSeedMigration,
  renderTagMigration,
  selectExercises,
  sqlLiteral,
  trainingTypesFor,
} from './mapping.mjs';
import { TRANSLATIONS_PL } from './translations-pl.mjs';

// region Fixtures

function entry(id, overrides = {}) {
  return {
    id,
    name: id.replaceAll('_', ' '),
    category: 'stretching',
    instructions: [`Do ${id}.`, '  Hold it.  '],
    primaryMuscles: ['lower back'],
    secondaryMuscles: ['middle back', 'traps'],
    images: [`${id}/0.jpg`, `${id}/1.jpg`],
    ...overrides,
  };
}

/** Every rule target must exist in the dataset, so the fixture carries them all. */
function ruleEntries() {
  return [...Object.keys(COVERED_BY_EXISTING), ...EXCLUDED].map((id) =>
    entry(id),
  );
}

const existingExercises = new Map(
  Object.values(COVERED_BY_EXISTING).map((id, index) => [
    id,
    `existing ${index}`,
  ]),
);

const translations = {
  Cat_Stretch: { name: 'Koci grzbiet', steps: ['Uklęknij.', '  Wytrzymaj.  '] },
};

function readMigration(folder) {
  return readFileSync(
    new URL(
      `../../libs/database/prisma/migrations/${folder}/migration.sql`,
      import.meta.url,
    ),
    'utf8',
  );
}

// endregion

describe('exerciseIdFor', () => {
  it('is deterministic, prefixed and a valid uuid shape', () => {
    const id = exerciseIdFor('Cat_Stretch');
    assert.equal(id, exerciseIdFor('Cat_Stretch'));
    assert.match(id, /^11000000-0000-0000-0000-[0-9a-f]{12}$/);
    assert.notEqual(id, exerciseIdFor('Childs_Pose'));
  });
});

describe('bodyPartsFor', () => {
  it('maps primary and secondary muscles, unique and in display order', () => {
    assert.deepEqual(
      bodyPartsFor(
        entry('X', {
          primaryMuscles: ['hamstrings'],
          secondaryMuscles: ['calves', 'lower back', 'lats'],
        }),
      ),
      ['back', 'hamstrings', 'calves'],
    );
  });

  it('adds the hip group to hip-flexor stretches the muscles miss', () => {
    assert.deepEqual(
      bodyPartsFor(
        entry('Standing_Hip_Flexors', {
          primaryMuscles: ['quadriceps'],
          secondaryMuscles: [],
        }),
      ),
      ['hips', 'quads'],
    );
  });

  it('fails loudly on an unknown muscle or none at all', () => {
    assert.throws(
      () => bodyPartsFor(entry('X', { primaryMuscles: ['spleen'] })),
      /Unknown muscle "spleen" in X/,
    );
    assert.throws(
      () =>
        bodyPartsFor(entry('X', { primaryMuscles: [], secondaryMuscles: [] })),
      /No body part for X/,
    );
  });

  it('only produces keys of the domain BODY_PARTS list', () => {
    const domainSource = readFileSync(
      new URL(
        '../../libs/domain/src/lib/training/body-parts.ts',
        import.meta.url,
      ),
      'utf8',
    );
    const domainKeys = [...domainSource.matchAll(/\{ key: '(\w+)'/g)].map(
      ([, key]) => key,
    );
    assert.deepEqual(BODY_PART_KEYS, domainKeys);
    for (const part of Object.values(MUSCLE_BODY_PARTS)) {
      assert.ok(BODY_PART_KEYS.includes(part), part);
    }
  });
});

describe('trainingTypesFor', () => {
  it('maps stretching (foam rolling included) and strength categories', () => {
    assert.deepEqual(trainingTypesFor(entry('Calves-SMR')), ['stretching']);
    assert.deepEqual(
      trainingTypesFor(entry('Squat', { category: 'powerlifting' })),
      ['strength'],
    );
  });

  it('fails on a category with no routine type', () => {
    assert.throws(
      () => trainingTypesFor(entry('Run', { category: 'cardio' })),
      /No training type for category "cardio"/,
    );
  });
});

describe('selectExercises', () => {
  it('inserts new stretches, skips other categories, partner stretches and covered entries', () => {
    const dataset = [
      ...ruleEntries(),
      entry('Cat_Stretch'),
      entry('Barbell_Squat', { category: 'strength' }),
    ];
    const inserts = selectExercises(dataset, existingExercises, translations);
    assert.deepEqual(inserts, [
      {
        id: exerciseIdFor('Cat_Stretch'),
        datasetId: 'Cat_Stretch',
        name: 'Koci grzbiet',
        description: 'Uklęknij.\nWytrzymaj.',
        bodyParts: ['back'],
        trainingTypes: ['stretching'],
      },
    ]);
  });

  it('rejects an unmapped duplicate of an existing exercise name', () => {
    const dataset = [...ruleEntries(), entry('Existing_Zero')];
    assert.throws(
      () =>
        selectExercises(dataset, existingExercises, {
          Existing_Zero: { name: 'Existing 0', steps: ['Krok.'] },
        }),
      /Name collision for Existing_Zero/,
    );
  });

  it('rejects malformed entries', () => {
    assert.throws(
      () =>
        selectExercises(
          [...ruleEntries(), { id: 'Broken' }],
          existingExercises,
          translations,
        ),
      /Unexpected dataset entry shape: Broken/,
    );
    assert.throws(
      () =>
        selectExercises(
          [...ruleEntries(), entry('NoMuscles', { primaryMuscles: null })],
          existingExercises,
          translations,
        ),
      /Unexpected dataset entry shape: NoMuscles/,
    );
  });

  it('fails when a rule points at an entry the dataset no longer has', () => {
    assert.throws(
      () =>
        selectExercises(
          [entry('Cat_Stretch')],
          existingExercises,
          translations,
        ),
      /Rule references a missing dataset entry/,
    );
  });
});

describe('Polish translations', () => {
  it('fails loudly when a selected entry has no translation', () => {
    assert.throws(
      () =>
        selectExercises(
          [...ruleEntries(), entry('Cat_Stretch'), entry('Neck-SMR')],
          existingExercises,
          translations,
        ),
      /Missing Polish translation for Neck-SMR/,
    );
  });

  it('fails on a translation of an entry that is not inserted', () => {
    assert.throws(
      () =>
        selectExercises(
          [...ruleEntries(), entry('Cat_Stretch')],
          existingExercises,
          {
            ...translations,
            Childs_Pose: { name: 'Pozycja dziecka', steps: ['Uklęknij.'] },
          },
        ),
      /Translations for entries that are not inserted: Childs_Pose/,
    );
  });

  it('rejects an empty name or step', () => {
    assert.throws(
      () =>
        selectExercises(
          [...ruleEntries(), entry('Cat_Stretch')],
          existingExercises,
          {
            Cat_Stretch: { name: 'Koci grzbiet', steps: ['Uklęknij.', ' '] },
          },
        ),
      /Malformed Polish translation for Cat_Stretch/,
    );
  });

  it('covers every dataset entry of the committed migrations, with a unique name', () => {
    const seed = readMigration('20261107100000_seed_free_exercise_db');
    const insertedIds = [...seed.matchAll(/::TEXT\[\]\),? -- (\S+)$/gm)].map(
      ([, datasetId]) => datasetId,
    );
    assert.equal(insertedIds.length, 102);
    assert.deepEqual(
      [...insertedIds].sort(),
      Object.keys(TRANSLATIONS_PL).sort(),
    );
    for (const datasetId of insertedIds) {
      assert.ok(
        seed.includes(sqlLiteral(TRANSLATIONS_PL[datasetId].name)),
        `migration is stale for ${datasetId} — regenerate it`,
      );
    }
    const names = Object.values(TRANSLATIONS_PL).map(({ name }) =>
      name.toLowerCase(),
    );
    assert.equal(new Set(names).size, names.length);

    const tags = readMigration('20261107150100_tag_free_exercise_db');
    const taggedIds = [
      ...tags.matchAll(
        /ARRAY\['[^\]]+\]::TEXT\[\], ARRAY\['[^\]]+\]::TEXT\[\]\),? -- (\S+)$/gm,
      ),
    ].map(([, datasetId]) => datasetId);
    assert.deepEqual(taggedIds, insertedIds);
  });

  it('seeds no photos', () => {
    const seed = readMigration('20261107100000_seed_free_exercise_db');
    assert.equal(seed.includes('raw.githubusercontent.com'), false);
    assert.equal(seed.includes('.jpg'), false);
    assert.equal(seed.includes('UPDATE'), false);
  });

  it('never translates excluded or already covered entries', () => {
    for (const datasetId of [
      ...EXCLUDED,
      ...Object.keys(COVERED_BY_EXISTING),
    ]) {
      assert.equal(Object.hasOwn(TRANSLATIONS_PL, datasetId), false, datasetId);
    }
  });
});

describe('rendering', () => {
  const inserts = [
    {
      id: '11000000-0000-0000-0000-000000000001',
      datasetId: 'Childs_Pose',
      name: "Child's Pose",
      description: 'Kneel.',
      bodyParts: ['back', 'glutes'],
      trainingTypes: ['stretching'],
    },
    {
      id: '11000000-0000-0000-0000-000000000002',
      datasetId: 'Cat_Stretch',
      name: 'Cat Stretch',
      description: 'Arch.',
      bodyParts: ['back'],
      trainingTypes: ['stretching'],
    },
  ];

  it('renders an idempotent seed with escaped quotes and no media', () => {
    const sql = renderSeedMigration(inserts);
    assert.ok(
      sql.includes(
        "('11000000-0000-0000-0000-000000000001', 'Child''s Pose', 'Kneel.', ARRAY[]::TEXT[]), -- Childs_Pose\n",
      ),
    );
    assert.ok(
      sql.includes(
        "('11000000-0000-0000-0000-000000000002', 'Cat Stretch', 'Arch.', ARRAY[]::TEXT[]) -- Cat_Stretch\nON CONFLICT (\"id\") DO NOTHING;",
      ),
    );
  });

  it('renders the tags as one UPDATE matched by id', () => {
    const sql = renderTagMigration(inserts);
    assert.ok(
      sql.includes(
        "  ('11000000-0000-0000-0000-000000000001', ARRAY['back', 'glutes']::TEXT[], ARRAY['stretching']::TEXT[]), -- Childs_Pose\n",
      ),
    );
    assert.ok(sql.includes('WHERE e."id" = t.id;'));
  });

  it('refuses NUL bytes in literals', () => {
    assert.throws(() => sqlLiteral('a\u0000b'), /NUL byte/);
  });
});
