// node --test scripts/free-exercise-db-seed/mapping.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COVERED_BY_EXISTING,
  DATASET_COMMIT,
  EXCLUDED,
  exerciseIdFor,
  imageUrlFor,
  renderMigration,
  selectExercises,
  sqlLiteral,
} from './mapping.mjs';

// region Fixtures

function entry(id, overrides = {}) {
  return {
    id,
    name: id.replaceAll('_', ' '),
    category: 'stretching',
    instructions: [`Do ${id}.`, '  Hold it.  '],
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

// endregion

describe('exerciseIdFor', () => {
  it('is deterministic, prefixed and a valid uuid shape', () => {
    const id = exerciseIdFor('Cat_Stretch');
    assert.equal(id, exerciseIdFor('Cat_Stretch'));
    assert.match(id, /^11000000-0000-0000-0000-[0-9a-f]{12}$/);
    assert.notEqual(id, exerciseIdFor('Childs_Pose'));
  });
});

describe('imageUrlFor', () => {
  it('pins the image to the dataset commit', () => {
    assert.equal(
      imageUrlFor('Cat_Stretch/0.jpg'),
      `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${DATASET_COMMIT}/exercises/Cat_Stretch/0.jpg`,
    );
  });
});

describe('selectExercises', () => {
  it('inserts new stretches, skips other categories and partner stretches', () => {
    const dataset = [
      ...ruleEntries(),
      entry('Cat_Stretch'),
      entry('Barbell_Squat', { category: 'strength' }),
    ];
    const { inserts } = selectExercises(dataset, existingExercises);
    assert.deepEqual(
      inserts.map((row) => row.datasetId),
      ['Cat_Stretch'],
    );
    assert.deepEqual(inserts[0], {
      id: exerciseIdFor('Cat_Stretch'),
      datasetId: 'Cat_Stretch',
      name: 'Cat Stretch',
      description: 'Do Cat_Stretch.\nHold it.',
      media: [
        imageUrlFor('Cat_Stretch/0.jpg'),
        imageUrlFor('Cat_Stretch/1.jpg'),
      ],
    });
  });

  it('turns entries covered by the hand-written seed into photo updates', () => {
    const { mediaUpdates } = selectExercises(
      [...ruleEntries(), entry('Cat_Stretch')],
      existingExercises,
    );
    const childsPose = mediaUpdates.find(
      (row) => row.datasetId === 'Childs_Pose',
    );
    assert.deepEqual(childsPose, {
      id: COVERED_BY_EXISTING.Childs_Pose,
      datasetId: 'Childs_Pose',
      media: [
        imageUrlFor('Childs_Pose/0.jpg'),
        imageUrlFor('Childs_Pose/1.jpg'),
      ],
    });
    assert.equal(mediaUpdates.length, Object.keys(COVERED_BY_EXISTING).length);
  });

  it('rejects an unmapped duplicate of an existing exercise name', () => {
    const dataset = [
      ...ruleEntries(),
      entry('Existing_Zero', { name: 'Existing 0' }),
    ];
    assert.throws(
      () => selectExercises(dataset, existingExercises),
      /Name collision for Existing_Zero/,
    );
  });

  it('rejects malformed entries and suspicious image paths', () => {
    assert.throws(
      () =>
        selectExercises(
          [...ruleEntries(), { id: 'Broken' }],
          existingExercises,
        ),
      /Unexpected dataset entry shape: Broken/,
    );
    assert.throws(
      () =>
        selectExercises(
          [...ruleEntries(), entry('Evil', { images: ['../../x.jpg'] })],
          existingExercises,
        ),
      /Unexpected image path in Evil/,
    );
  });

  it('fails when a rule points at an entry the dataset no longer has', () => {
    assert.throws(
      () => selectExercises([entry('Cat_Stretch')], existingExercises),
      /Rule references a missing dataset entry/,
    );
  });
});

describe('renderMigration', () => {
  it('escapes quotes and renders idempotent statements', () => {
    const sql = renderMigration({
      inserts: [
        {
          id: '11000000-0000-0000-0000-000000000001',
          datasetId: 'Childs_Pose',
          name: "Child's Pose",
          description: 'Kneel.',
          media: ['https://example.test/0.jpg'],
        },
        {
          id: '11000000-0000-0000-0000-000000000002',
          datasetId: 'Cat_Stretch',
          name: 'Cat Stretch',
          description: 'Arch.',
          media: [],
        },
      ],
      mediaUpdates: [
        {
          id: '10000000-0000-0000-0000-000000000001',
          datasetId: 'Quad_Stretch',
          media: ['https://example.test/1.jpg'],
        },
      ],
    });
    assert.ok(
      sql.includes(
        "('11000000-0000-0000-0000-000000000001', 'Child''s Pose', 'Kneel.', ARRAY['https://example.test/0.jpg']::TEXT[]), -- Childs_Pose\n",
      ),
    );
    assert.ok(
      sql.includes(
        "('11000000-0000-0000-0000-000000000002', 'Cat Stretch', 'Arch.', ARRAY[]::TEXT[]) -- Cat_Stretch\nON CONFLICT (\"id\") DO NOTHING;",
      ),
    );
    assert.ok(
      sql.includes(
        `WHERE "id" = '10000000-0000-0000-0000-000000000001' AND cardinality("media") = 0;`,
      ),
    );
  });

  it('refuses NUL bytes in literals', () => {
    assert.throws(() => sqlLiteral('a\u0000b'), /NUL byte/);
  });
});
