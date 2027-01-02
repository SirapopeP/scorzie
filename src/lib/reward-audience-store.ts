import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import {
  parseRewardAudienceInput,
  type RewardAudience,
  type RewardAudienceInput,
} from './reward-audience';

type AudienceDb = Prisma.TransactionClient | typeof prisma;

export async function resolveRewardAudienceWrite(
  input: RewardAudienceInput | null | undefined,
  fallback: { audience: RewardAudience; audienceMemberIds?: string[] },
  db: AudienceDb = prisma,
): Promise<{ audience: RewardAudience; audienceMemberIds: string[] }> {
  const parsed = parseRewardAudienceInput(input, fallback);
  if (parsed.audience !== 'SPECIFIC') {
    return parsed;
  }

  const members = await db.user.findMany({
    where: { id: { in: parsed.audienceMemberIds } },
    select: { id: true },
  });
  if (members.length !== parsed.audienceMemberIds.length) {
    throw new Error('Coupon audience member not found');
  }

  return parsed;
}

export async function replaceRewardAudienceMembers(
  db: AudienceDb,
  rewardId: string,
  audience: RewardAudience,
  audienceMemberIds: string[],
): Promise<void> {
  await db.rewardAudienceMember.deleteMany({ where: { rewardId } });
  if (audience !== 'SPECIFIC' || audienceMemberIds.length === 0) {
    return;
  }

  await db.rewardAudienceMember.createMany({
    data: audienceMemberIds.map((userId) => ({ rewardId, userId })),
  });
}
