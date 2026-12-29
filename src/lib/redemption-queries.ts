import { prisma } from './prisma';
import { namedUserSelect, publicUserSelect } from './public-user';

export const HISTORICAL_REDEMPTION_LIMIT = 50;

const redemptionInclude = {
  reward: true,
  user: { select: publicUserSelect },
  usedBy: { select: namedUserSelect },
} as const;

export async function loadScopedRedemptions(userId?: string) {
  const scope = userId ? { userId } : {};

  const [active, historical] = await Promise.all([
    prisma.redemption.findMany({
      where: {
        ...scope,
        OR: [
          { status: 'PENDING', usedAt: null },
          { status: 'APPROVED', usedAt: null },
        ],
      },
      include: redemptionInclude,
      orderBy: { timestamp: 'desc' },
    }),
    prisma.redemption.findMany({
      where: {
        ...scope,
        OR: [{ status: 'REJECTED' }, { status: 'APPROVED', usedAt: { not: null } }],
      },
      include: redemptionInclude,
      orderBy: { timestamp: 'desc' },
      take: HISTORICAL_REDEMPTION_LIMIT,
    }),
  ]);

  return [...active, ...historical].sort(
    (left, right) => right.timestamp.getTime() - left.timestamp.getTime(),
  );
}
