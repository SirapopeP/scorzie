import { prisma } from './prisma';
import { getMissionDateKey } from './dates';
import { namedUserSelect, publicUserSelect } from './public-user';

export const MY_MISSION_HISTORY_LIMIT = 20;

const managedMissionInclude = {
  assignedUser: { select: publicUserSelect },
  createdBy: { select: publicUserSelect },
  category: { select: { id: true, slug: true, name: true, defaultPoints: true } },
} as const;

const assignedMissionInclude = {
  createdBy: { select: namedUserSelect },
  assignedUser: { select: namedUserSelect },
  category: { select: { id: true, slug: true, name: true } },
} as const;

const historyMissionSelect = {
  title: true,
  frequency: true,
  points: true,
} as const;

export async function loadManagedMissions(session: { id: string; role: string }) {
  const missions = await prisma.mission.findMany({
    where: {
      isArchived: false,
      ...(session.role === 'PARENT' ? {} : { createdById: session.id }),
    },
    include: managedMissionInclude,
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
  });

  if (missions.length === 0) {
    return [];
  }

  const missionIds = missions.map((mission) => mission.id);
  const [submissionCounts, currentRoundSubmissions] = await Promise.all([
    prisma.missionSubmission.groupBy({
      by: ['missionId'],
      where: { missionId: { in: missionIds } },
      _count: { _all: true },
    }),
    prisma.missionSubmission.findMany({
      where: {
        OR: missions.map((mission) => ({
          missionId: mission.id,
          round: mission.round,
        })),
      },
      select: { missionId: true, status: true, round: true },
    }),
  ]);

  const countByMissionId = new Map(
    submissionCounts.map((row) => [row.missionId, row._count._all]),
  );
  const currentRoundByMissionId = new Map<string, { status: string; round: number }[]>();

  for (const submission of currentRoundSubmissions) {
    const current = currentRoundByMissionId.get(submission.missionId) ?? [];
    current.push({ status: submission.status, round: submission.round });
    currentRoundByMissionId.set(submission.missionId, current);
  }

  return missions.map((mission) => ({
    ...mission,
    submissions: currentRoundByMissionId.get(mission.id) ?? [],
    frequencyLocked: (countByMissionId.get(mission.id) ?? 0) > 0,
  }));
}

export async function loadMyMissionBoard(userId: string, now = new Date()) {
  const missions = await prisma.mission.findMany({
    where: {
      isActive: true,
      isArchived: false,
      createdById: { not: userId },
      OR: [{ assignedUserId: null }, { assignedUserId: userId }],
    },
    include: assignedMissionInclude,
    orderBy: [{ frequency: 'asc' }, { title: 'asc' }],
  });

  const currentRoundFilters = missions.map((mission) => ({
    missionId: mission.id,
    round: mission.round,
    dateKey: getMissionDateKey(mission.frequency, now, mission.round),
  }));

  const [currentSubmissions, history] = await Promise.all([
    currentRoundFilters.length === 0
      ? Promise.resolve([])
      : prisma.missionSubmission.findMany({
          where: {
            userId,
            OR: currentRoundFilters,
          },
          include: {
            mission: { select: historyMissionSelect },
          },
          orderBy: { submittedAt: 'desc' },
        }),
    prisma.missionSubmission.findMany({
      where: { userId },
      include: {
        mission: { select: historyMissionSelect },
      },
      orderBy: { submittedAt: 'desc' },
      take: MY_MISSION_HISTORY_LIMIT,
    }),
  ]);

  return { missions, currentSubmissions, history };
}
