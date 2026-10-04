import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ManualEntry, PrismaService } from '@lifehub/database';
import type { GoalEditability, ManualEntryView } from '@lifehub/domain';
import { assertGoalEditable } from './goal-editability';
import { type CreateEntryDto, validateManualEntry } from './goal-entries.dto';
import { type OwnedGoal, OwnedGoalLookup } from './owned-goal.lookup';

/** Manual entries may change while the goal is open or in its grace window. */
const ENTRY_MUTABLE_IN: readonly GoalEditability[] = ['OPEN', 'GRACE'];

/**
 * Manual goal entries (the `manual` pseudo-module, #49). Always scoped by
 * `userId`; only goals with the `manual` source carry entries.
 */
@Injectable()
export class ManualEntryService {
  private readonly logger = new Logger(ManualEntryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly goals: OwnedGoalLookup,
  ) {}

  /** Entries of a manual goal, newest first. Reading is always allowed. */
  async list(userId: string, goalId: string): Promise<ManualEntryView[]> {
    await this.findManualGoal(userId, goalId);
    const rows = await this.prisma.manualEntry.findMany({
      where: { userId, goalId },
      orderBy: { eventDate: 'desc' },
    });
    return rows.map((row) => this.toView(row));
  }

  async create(
    userId: string,
    goalId: string,
    dto: CreateEntryDto,
    now: Date,
  ): Promise<ManualEntryView> {
    const goal = await this.findMutableManualGoal(userId, goalId, now);
    const entry = validateManualEntry(dto, goal.year);
    // Trust the incoming timezone-aware moment as-is — never clear the time.
    const row = await this.prisma.manualEntry.create({
      data: { userId, goalId, ...entry },
    });
    this.logger.log(`Created manual entry ${row.id} for goal ${goalId}`);
    return this.toView(row);
  }

  /** Replaces date, value and note of an entry. */
  async update(
    userId: string,
    goalId: string,
    entryId: string,
    dto: CreateEntryDto,
    now: Date,
  ): Promise<ManualEntryView> {
    const goal = await this.findMutableManualGoal(userId, goalId, now);
    const entry = validateManualEntry(dto, goal.year);
    await this.findEntry(userId, goalId, entryId);
    const row = await this.prisma.manualEntry.update({
      where: { id: entryId },
      data: entry,
    });
    this.logger.log(`Updated manual entry ${entryId} of goal ${goalId}`);
    return this.toView(row);
  }

  async remove(
    userId: string,
    goalId: string,
    entryId: string,
    now: Date,
  ): Promise<void> {
    await this.findMutableManualGoal(userId, goalId, now);
    await this.findEntry(userId, goalId, entryId);
    await this.prisma.manualEntry.delete({ where: { id: entryId } });
    this.logger.log(`Deleted manual entry ${entryId} of goal ${goalId}`);
  }

  // region lookups

  /** The owner's goal (404), which must have the `manual` source (400). */
  private async findManualGoal(
    userId: string,
    goalId: string,
  ): Promise<OwnedGoal> {
    const goal = await this.goals.find(userId, goalId);
    if (goal.sourceKey !== 'manual') {
      throw new BadRequestException(
        'Manual entries are only allowed for goals with the manual source',
      );
    }
    return goal;
  }

  /** As {@link findManualGoal}, and still open or in its grace window (409). */
  private async findMutableManualGoal(
    userId: string,
    goalId: string,
    now: Date,
  ): Promise<OwnedGoal> {
    const goal = await this.findManualGoal(userId, goalId);
    assertGoalEditable(goal.year, now, ENTRY_MUTABLE_IN);
    return goal;
  }

  /** An entry of the owner's goal; one hanging on another goal is a 404. */
  private async findEntry(
    userId: string,
    goalId: string,
    entryId: string,
  ): Promise<ManualEntry> {
    const entry = await this.prisma.manualEntry.findFirst({
      where: { id: entryId, goalId, userId },
    });
    if (!entry) {
      throw new NotFoundException(
        `Manual entry ${entryId} not found in goal ${goalId}`,
      );
    }
    return entry;
  }

  // endregion

  private toView(row: ManualEntry): ManualEntryView {
    return {
      id: row.id,
      eventDate: row.eventDate.toISOString(),
      value: row.value,
      note: row.note,
    };
  }
}
