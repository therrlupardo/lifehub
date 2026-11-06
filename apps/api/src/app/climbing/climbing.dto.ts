import { BadRequestException } from '@nestjs/common';
import { Discipline, SessionFormat } from '@lifehub/database';
import { isCalendarDay } from '@lifehub/domain';
import { isValidDate } from '../common/date.util';

/** A rung when creating a custom scale. */
export interface CreateGradeDto {
  rank: number;
  label: string;
}

/** Request body for creating a custom grade scale. */
export interface CreateGradeScaleDto {
  name: string;
  discipline?: Discipline;
  grades: CreateGradeDto[];
}

/** One histogram row. `gradeId: null` is the "Specjalne" bucket. */
export interface SessionEntryDto {
  gradeId?: string | null;
  count: number;
}

/**
 * One discipline of a HISTOGRAM session (#67): discipline + scale + its rows.
 * A session carries one block, or two (boulder + rope) for a combined training.
 */
export interface SessionBlockDto {
  discipline: Discipline;
  scaleId: string;
  entries: SessionEntryDto[];
}

/** One competition position result. */
export interface CompetitionEntryDto {
  position: number;
  zonesReached: number;
  top: boolean;
  flash: boolean;
}

/** Competition format configuration (generates the entry grid). */
export interface CompConfigDto {
  zoneCount: number; // 1 or 2
  flashTracked: boolean;
  positionCount: number;
}

/** One bar of a session's compact histogram, ordered by grade rank. */
export interface HistogramBucketDto {
  label: string; // grade label, or "Specjalne" for the ungraded bucket
  count: number;
  special: boolean; // true = the NULL-grade ("Specjalne") bucket
}

/** One discipline block of a listed session, with its own histogram. */
export interface SessionBlockSummaryDto {
  discipline: Discipline;
  scaleName: string;
  totalAscents: number;
  histogram: HistogramBucketDto[];
}

/** A competition's format and per-route results, for the history list. */
export interface CompetitionSummaryDto {
  config: CompConfigDto;
  entries: CompetitionEntryDto[]; // ordered by position
}

/**
 * A session as shown in the history list (#44): enriched with the pre-computed
 * ascent total and per-block compact histograms so the list needs no follow-up
 * per-row fetch. `disciplines` lists every discipline the session covers (two
 * for a combined training, #67). `notes` is included (cheap, lets the row
 * expand without a detail call).
 */
export interface SessionListItemDto {
  id: string;
  date: Date;
  disciplines: Discipline[];
  format: SessionFormat;
  totalAscents: number;
  blocks: SessionBlockSummaryDto[]; // HISTOGRAM; empty for COMPETITION
  competition: CompetitionSummaryDto | null; // COMPETITION; null for HISTOGRAM
  durationMin: number | null;
  kcal: number | null;
  notes: string | null;
  name: string | null;
}

/** One page of the session history, newest first, with an opaque cursor. */
export interface SessionPageDto {
  items: SessionListItemDto[];
  nextCursor: string | null; // pass back as ?cursor= to fetch the next page
}

/** Request body for creating a climbing session (histogram or competition). */
export interface CreateSessionDto {
  date: string; // full ISO datetime
  discipline?: Discipline; // COMPETITION only
  format: SessionFormat;
  blocks?: SessionBlockDto[]; // HISTOGRAM: 1–2, one per discipline
  compConfig?: CompConfigDto; // required for COMPETITION
  durationMin?: number;
  kcal?: number;
  notes?: string;
  competitionEntries?: CompetitionEntryDto[]; // COMPETITION
  name?: string; // COMPETITION only
}

const isPositiveInt = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0;

/** Validates a custom scale: named, non-empty, unique consecutive ranks. */
export function validateCreateGradeScale(dto: CreateGradeScaleDto): void {
  if (!dto.name?.trim()) throw new BadRequestException('name is required');
  if (dto.discipline && !isDiscipline(dto.discipline))
    throw new BadRequestException('discipline must be BOULDER|ROPE');
  if (!Array.isArray(dto.grades) || dto.grades.length === 0)
    throw new BadRequestException('grades must be a non-empty list');
  const ranks = new Set<number>();
  for (const grade of dto.grades) {
    if (!Number.isInteger(grade.rank))
      throw new BadRequestException('grade.rank must be an integer');
    if (!grade.label?.trim())
      throw new BadRequestException('grade.label is required');
    if (ranks.has(grade.rank))
      throw new BadRequestException(`duplicate grade rank ${grade.rank}`);
    ranks.add(grade.rank);
  }
}

/**
 * Validates the optional history day filter (#95): `from` / `to` are inclusive
 * `YYYY-MM-DD` Polish calendar days and must not be reversed.
 */
export function validateSessionRange(from?: string, to?: string): void {
  if (from !== undefined && !isCalendarDay(from))
    throw new BadRequestException('from must be a YYYY-MM-DD day');
  if (to !== undefined && !isCalendarDay(to))
    throw new BadRequestException('to must be a YYYY-MM-DD day');
  if (from !== undefined && to !== undefined && from > to)
    throw new BadRequestException('from must not be after to');
}

/** Validates a session — branch rules differ by format (ticket 017). */
export function validateCreateSession(dto: CreateSessionDto): void {
  if (!isValidDate(dto.date))
    throw new BadRequestException('date must be a valid ISO date');
  if (dto.discipline && !isDiscipline(dto.discipline))
    throw new BadRequestException('discipline must be BOULDER|ROPE');
  if (
    dto.format !== SessionFormat.HISTOGRAM &&
    dto.format !== SessionFormat.COMPETITION
  )
    throw new BadRequestException('format must be HISTOGRAM|COMPETITION');

  if (dto.format === SessionFormat.HISTOGRAM) {
    validateHistogram(dto);
  } else {
    validateCompetition(dto);
  }
}

function validateHistogram(dto: CreateSessionDto): void {
  if (dto.compConfig)
    throw new BadRequestException(
      'HISTOGRAM session must not carry compConfig',
    );
  if (dto.discipline)
    throw new BadRequestException(
      'HISTOGRAM session carries discipline on its blocks',
    );
  const blocks = dto.blocks;
  if (!Array.isArray(blocks) || blocks.length < 1 || blocks.length > 2)
    throw new BadRequestException('HISTOGRAM session requires 1–2 blocks');
  const seen = new Set<Discipline>();
  for (const block of blocks) validateBlock(block, seen);
}

/** One block: a discipline not yet used in this session, a scale, ≥1 entry. */
function validateBlock(block: SessionBlockDto, seen: Set<Discipline>): void {
  if (!isDiscipline(block?.discipline))
    throw new BadRequestException('block.discipline must be BOULDER|ROPE');
  if (seen.has(block.discipline))
    throw new BadRequestException(
      `duplicate block for discipline ${block.discipline}`,
    );
  seen.add(block.discipline);
  if (typeof block.scaleId !== 'string' || !block.scaleId)
    throw new BadRequestException('block.scaleId is required');
  if (!Array.isArray(block.entries) || block.entries.length === 0)
    throw new BadRequestException('block.entries must be a non-empty list');
  for (const entry of block.entries) {
    if (!isPositiveInt(entry.count))
      throw new BadRequestException('entry.count must be a positive integer');
    if (
      entry.gradeId !== undefined &&
      entry.gradeId !== null &&
      typeof entry.gradeId !== 'string'
    )
      throw new BadRequestException('entry.gradeId must be a string or null');
  }
}

function validateCompetition(dto: CreateSessionDto): void {
  if (!dto.name?.trim())
    throw new BadRequestException('COMPETITION session requires name');
  if (dto.blocks)
    throw new BadRequestException('COMPETITION session must not carry blocks');
  const cfg = dto.compConfig;
  if (!cfg)
    throw new BadRequestException('COMPETITION session requires compConfig');
  if (cfg.zoneCount !== 1 && cfg.zoneCount !== 2)
    throw new BadRequestException('zoneCount must be 1 or 2');
  if (typeof cfg.flashTracked !== 'boolean')
    throw new BadRequestException('flashTracked must be a boolean');
  if (!isPositiveInt(cfg.positionCount))
    throw new BadRequestException('positionCount must be a positive integer');
  if (
    !Array.isArray(dto.competitionEntries) ||
    dto.competitionEntries.length === 0
  )
    throw new BadRequestException(
      'COMPETITION session requires competitionEntries',
    );
  for (const entry of dto.competitionEntries) {
    if (!Number.isInteger(entry.position))
      throw new BadRequestException(
        'competitionEntry.position must be an integer',
      );
    if (
      !Number.isInteger(entry.zonesReached) ||
      entry.zonesReached < 0 ||
      entry.zonesReached > cfg.zoneCount
    )
      throw new BadRequestException(
        `zonesReached must be between 0 and ${cfg.zoneCount}`,
      );
    if (typeof entry.top !== 'boolean')
      throw new BadRequestException('competitionEntry.top must be a boolean');
    if (typeof entry.flash !== 'boolean')
      throw new BadRequestException('competitionEntry.flash must be a boolean');
  }
}

function isDiscipline(value: unknown): value is Discipline {
  return value === Discipline.BOULDER || value === Discipline.ROPE;
}
