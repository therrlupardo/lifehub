import type { PrismaService } from '@lifehub/database';

/**
 * Grade labels of one of the user's scales, keyed by `rank` — max-grade goals
 * store and emit ranks, the UI shows labels (#47, #49).
 */
export async function loadGradeLabelsByRank(
  prisma: PrismaService,
  userId: string,
  scaleId: string,
): Promise<Map<number, string>> {
  const grades = await prisma.grade.findMany({
    where: { scaleId, scale: { userId } },
    select: { rank: true, label: true },
  });
  return new Map(grades.map((grade) => [grade.rank, grade.label]));
}
