import { ConflictException } from '@nestjs/common';
import { goalEditability, type GoalEditability } from '@lifehub/domain';

/**
 * Guards a goal mutation by the goal's editability at `now` (CONTEXT.md →
 * "Okno uzupełnień"). Throws 409 when the goal is not in one of `allowed`.
 */
export function assertGoalEditable(
  year: number,
  now: Date,
  allowed: readonly GoalEditability[],
): void {
  const editability = goalEditability(year, now);
  if (!allowed.includes(editability)) {
    throw new ConflictException(
      `Goal for ${year} is ${editability} — this change is not allowed`,
    );
  }
}
