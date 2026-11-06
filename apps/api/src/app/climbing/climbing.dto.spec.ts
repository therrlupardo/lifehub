import { BadRequestException } from '@nestjs/common';
import { Discipline, SessionFormat } from '@lifehub/database';
import {
  CreateSessionDto,
  SessionBlockDto,
  validateCreateGradeScale,
  validateCreateSession,
  validateSessionRange,
} from './climbing.dto';

const boulderBlock = (
  over: Partial<SessionBlockDto> = {},
): SessionBlockDto => ({
  discipline: Discipline.BOULDER,
  scaleId: 'scaleA',
  entries: [{ gradeId: 'g1', count: 3 }],
  ...over,
});

const ropeBlock = (over: Partial<SessionBlockDto> = {}): SessionBlockDto => ({
  discipline: Discipline.ROPE,
  scaleId: 'scaleR',
  entries: [{ gradeId: 'r1', count: 2 }],
  ...over,
});

const histogram = (over: Partial<CreateSessionDto> = {}): CreateSessionDto => ({
  date: '2026-05-01T18:30:00+02:00',
  format: SessionFormat.HISTOGRAM,
  blocks: [boulderBlock()],
  ...over,
});

const competition = (
  over: Partial<CreateSessionDto> = {},
): CreateSessionDto => ({
  date: '2026-05-01T18:30:00+02:00',
  format: SessionFormat.COMPETITION,
  compConfig: { zoneCount: 2, flashTracked: true, positionCount: 4 },
  competitionEntries: [
    { position: 1, zonesReached: 2, top: true, flash: false },
  ],
  name: 'MP 2026',
  ...over,
});

/** A valid COMPETITION dto (compConfig + competitionEntries + name). */
const validCompetitionDto = (): CreateSessionDto => competition();

describe('validateCreateSession — HISTOGRAM', () => {
  it('accepts a well-formed histogram session', () => {
    expect(() => validateCreateSession(histogram())).not.toThrow();
  });

  it('accepts a "Specjalne" entry with null gradeId', () => {
    expect(() =>
      validateCreateSession(
        histogram({
          blocks: [boulderBlock({ entries: [{ gradeId: null, count: 2 }] })],
        }),
      ),
    ).not.toThrow();
  });

  it('accepts a combined boulder + rope session (#67)', () => {
    expect(() =>
      validateCreateSession(
        histogram({ blocks: [boulderBlock(), ropeBlock()] }),
      ),
    ).not.toThrow();
  });

  it('rejects a histogram without blocks', () => {
    expect(() =>
      validateCreateSession(histogram({ blocks: undefined })),
    ).toThrow(BadRequestException);
    expect(() => validateCreateSession(histogram({ blocks: [] }))).toThrow(
      BadRequestException,
    );
  });

  it('rejects more than two blocks', () => {
    expect(() =>
      validateCreateSession(
        histogram({ blocks: [boulderBlock(), ropeBlock(), ropeBlock()] }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects two blocks of the same discipline', () => {
    expect(() =>
      validateCreateSession(
        histogram({ blocks: [boulderBlock(), boulderBlock()] }),
      ),
    ).toThrow('duplicate block for discipline BOULDER');
  });

  it('rejects a block without scaleId', () => {
    expect(() =>
      validateCreateSession(
        histogram({ blocks: [boulderBlock({ scaleId: '' })] }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects a block without entries', () => {
    expect(() =>
      validateCreateSession(
        histogram({ blocks: [boulderBlock({ entries: [] })] }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects an invalid block discipline', () => {
    expect(() =>
      validateCreateSession(
        histogram({
          blocks: [boulderBlock({ discipline: 'SPEED' as Discipline })],
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects a session-level discipline on a histogram', () => {
    expect(() =>
      validateCreateSession(histogram({ discipline: Discipline.ROPE })),
    ).toThrow(BadRequestException);
  });

  it('rejects a histogram carrying compConfig', () => {
    expect(() =>
      validateCreateSession(
        histogram({
          compConfig: { zoneCount: 1, flashTracked: false, positionCount: 1 },
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects a non-positive count', () => {
    expect(() =>
      validateCreateSession(
        histogram({
          blocks: [boulderBlock({ entries: [{ gradeId: 'g1', count: 0 }] })],
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects an invalid date', () => {
    expect(() =>
      validateCreateSession(histogram({ date: 'not-a-date' })),
    ).toThrow(BadRequestException);
  });
});

describe('validateCreateSession — COMPETITION', () => {
  it('accepts a well-formed competition session', () => {
    expect(() => validateCreateSession(competition())).not.toThrow();
  });

  it('rejects a competition carrying blocks', () => {
    expect(() =>
      validateCreateSession(competition({ blocks: [boulderBlock()] })),
    ).toThrow(BadRequestException);
  });

  it('rejects zonesReached above zoneCount', () => {
    expect(() =>
      validateCreateSession(
        competition({
          compConfig: { zoneCount: 1, flashTracked: false, positionCount: 2 },
          competitionEntries: [
            { position: 1, zonesReached: 2, top: false, flash: false },
          ],
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects an invalid zoneCount', () => {
    expect(() =>
      validateCreateSession(
        competition({
          compConfig: { zoneCount: 3, flashTracked: false, positionCount: 2 },
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects a COMPETITION session without a name', () => {
    const dto = validCompetitionDto();
    delete (dto as { name?: string }).name;
    expect(() => validateCreateSession(dto)).toThrow(
      'COMPETITION session requires name',
    );
  });

  it('rejects a COMPETITION session with a blank name', () => {
    const dto = { ...validCompetitionDto(), name: '   ' };
    expect(() => validateCreateSession(dto)).toThrow(
      'COMPETITION session requires name',
    );
  });

  it('accepts a COMPETITION session with a name', () => {
    const dto = { ...validCompetitionDto(), name: 'MP 2026' };
    expect(() => validateCreateSession(dto)).not.toThrow();
  });
});

describe('validateCreateGradeScale', () => {
  it('accepts a named scale with unique ranks', () => {
    expect(() =>
      validateCreateGradeScale({
        name: 'Custom',
        discipline: Discipline.BOULDER,
        grades: [
          { rank: 1, label: 'a' },
          { rank: 2, label: 'b' },
        ],
      }),
    ).not.toThrow();
  });

  it('rejects duplicate ranks', () => {
    expect(() =>
      validateCreateGradeScale({
        name: 'Custom',
        grades: [
          { rank: 1, label: 'a' },
          { rank: 1, label: 'b' },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects an empty grade list', () => {
    expect(() =>
      validateCreateGradeScale({ name: 'Custom', grades: [] }),
    ).toThrow(BadRequestException);
  });
});

describe('validateSessionRange (#95)', () => {
  it('accepts no bounds, one bound, or a single day', () => {
    expect(() => validateSessionRange()).not.toThrow();
    expect(() => validateSessionRange('2026-03-01')).not.toThrow();
    expect(() => validateSessionRange(undefined, '2026-03-31')).not.toThrow();
    expect(() =>
      validateSessionRange('2026-03-01', '2026-03-01'),
    ).not.toThrow();
  });

  it('rejects a malformed or non-existent day', () => {
    expect(() => validateSessionRange('2026-3-1')).toThrow(BadRequestException);
    expect(() => validateSessionRange(undefined, '2026-02-30')).toThrow(
      BadRequestException,
    );
  });

  it('rejects from after to', () => {
    expect(() => validateSessionRange('2026-04-01', '2026-03-31')).toThrow(
      BadRequestException,
    );
  });
});
