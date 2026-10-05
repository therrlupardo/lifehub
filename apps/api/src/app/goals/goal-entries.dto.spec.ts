import { BadRequestException } from '@nestjs/common';
import { type CreateEntryDto, validateManualEntry } from './goal-entries.dto';

describe('validateManualEntry', () => {
  it('normalizes a valid entry — trimmed note, Polish calendar day', () => {
    expect(
      validateManualEntry(
        { eventDate: '2026-05-01T10:30:00+02:00', value: 2, note: '  run  ' },
        2026,
      ),
    ).toEqual({
      eventDate: new Date('2026-05-01T00:00:00Z'),
      value: 2,
      note: 'run',
    });
  });

  it('accepts negative values (corrections) and turns a blank note into null', () => {
    expect(
      validateManualEntry(
        { eventDate: '2026-05-01T10:30:00Z', value: -1, note: '   ' },
        2026,
      ),
    ).toEqual({
      eventDate: new Date('2026-05-01T00:00:00Z'),
      value: -1,
      note: null,
    });
  });

  it('decides the year and day in Polish time', () => {
    // 2025-12-31 23:30 UTC is already 1 January 2026 in Warsaw.
    const body = { eventDate: '2025-12-31T23:30:00Z', value: 1 };
    expect(validateManualEntry(body, 2026).eventDate).toEqual(
      new Date('2026-01-01T00:00:00Z'),
    );
    expect(() => validateManualEntry(body, 2025)).toThrow(BadRequestException);
  });

  it.each([
    ['an invalid date', { eventDate: 'not-a-date', value: 1 }],
    ['a missing date', { value: 1 }],
    [
      'a date outside the goal year',
      { eventDate: '2027-01-02T10:00:00Z', value: 1 },
    ],
    ['a zero value', { eventDate: '2026-05-01T10:00:00Z', value: 0 }],
    ['a NaN value', { eventDate: '2026-05-01T10:00:00Z', value: Number.NaN }],
    [
      'an infinite value',
      { eventDate: '2026-05-01T10:00:00Z', value: Infinity },
    ],
    ['a string value', { eventDate: '2026-05-01T10:00:00Z', value: '3' }],
    [
      'a non-string note',
      { eventDate: '2026-05-01T10:00:00Z', value: 1, note: 5 },
    ],
    [
      'a note over 500 characters',
      { eventDate: '2026-05-01T10:00:00Z', value: 1, note: 'x'.repeat(501) },
    ],
  ])('rejects %s', (_description, body) => {
    expect(() =>
      validateManualEntry(body as unknown as CreateEntryDto, 2026),
    ).toThrow(BadRequestException);
  });

  it('accepts a note of exactly 500 characters', () => {
    expect(
      validateManualEntry(
        { eventDate: '2026-05-01T10:00:00Z', value: 1, note: 'x'.repeat(500) },
        2026,
      ).note,
    ).toHaveLength(500);
  });
});
