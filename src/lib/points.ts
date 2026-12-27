import type { Prisma } from '@prisma/client';

type PointsDb = Pick<Prisma.TransactionClient, 'user'>;

export async function incrementUserPoints(
  db: PointsDb,
  userId: string,
  amount: number,
): Promise<void> {
  await db.user.update({
    where: { id: userId },
    data: { pointsBalance: { increment: amount } },
  });
}

export async function decrementUserPointsIfEnough(
  db: PointsDb,
  userId: string,
  amount: number,
): Promise<void> {
  const updated = await db.user.updateMany({
    where: {
      id: userId,
      pointsBalance: { gte: amount },
    },
    data: {
      pointsBalance: { decrement: amount },
    },
  });

  if (updated.count !== 1) {
    throw new Error('Not enough points');
  }
}
