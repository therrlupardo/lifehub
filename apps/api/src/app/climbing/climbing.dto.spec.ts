import { BadRequestException } from '@nestjs/common';
import { Discipline, SessionFormat } from '@lifehub/database';
import {
  CreateSessionDto,
  validateCreateGradeScale,
  validateCreateSession,
} from './climbing.dto';

const histogram = (over: Partial<CreateSessionDto> = {}): CreateSessionDto => ({
  date: '2026-05-01T18:30:00+02:00',
  format: SessionFormat.HISTOGRAM,
  scaleId: 'scaleA',
  entries: [{ gradeId: 'g1', count: 3 }],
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
        histogram({ entries: [{ gradeId: null, count: 2 }] }),
      ),
    ).not.toThrow();
  });

  it('rejects a histogram without scaleId', () => {
    expect(() =>
      validateCreateSession(histogram({ scaleId: undefined })),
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
        histogram({ entries: [{ gradeId: 'g1', count: 0 }] }),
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

  it('rejects a competition carrying scaleId', () => {
    expect(() =>
      validateCreateSession(competition({ scaleId: 'scaleA' })),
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
