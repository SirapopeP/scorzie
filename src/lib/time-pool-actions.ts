'use server';

import { requireParent, requireSession } from './auth';
import { prisma } from './prisma';
import { revalidateApp } from './revalidate-app';
import {
  parseQuotaMinutes,
  parseTimePoolLabel,
} from './time-pool';
import {
  adjustTimePoolForUser,
  loadTimePoolView,
  loadTimePoolViews,
  pauseTimePoolForUser,
  settleTimePoolForUser,
  startTimePoolForUser,
  updateTimePoolSettingsForUser,
} from './time-pool-store';

async function requireTimePoolAccess(userId: string) {
  const session = await requireSession();
  if (session.role !== 'PARENT' && session.id !== userId) {
    throw new Error('Forbidden');
  }
  return session;
}

export async function getMyTimePool() {
  const session = await requireSession();
  return prisma.$transaction((tx) => loadTimePoolView(session.id, new Date(), tx));
}

export async function getFamilyTimePools() {
  await requireSession();
  const members = await prisma.user.findMany({
    orderBy: { name: 'asc' },
    select: { id: true },
  });
  return loadTimePoolViews(members.map((member) => member.id));
}

export async function startTimePool(userId?: string) {
  const session = await requireSession();
  const targetUserId = userId ?? session.id;
  await requireTimePoolAccess(targetUserId);

  const view = await prisma.$transaction((tx) => startTimePoolForUser(targetUserId, new Date(), tx));
  revalidateApp();
  return view;
}

export async function pauseTimePool(userId?: string) {
  const session = await requireSession();
  const targetUserId = userId ?? session.id;
  await requireTimePoolAccess(targetUserId);

  const view = await prisma.$transaction((tx) => pauseTimePoolForUser(targetUserId, new Date(), tx));
  revalidateApp();
  return view;
}

export async function settleTimePool(userId?: string) {
  const session = await requireSession();
  const targetUserId = userId ?? session.id;
  await requireTimePoolAccess(targetUserId);

  const view = await prisma.$transaction((tx) => settleTimePoolForUser(targetUserId, new Date(), tx));
  revalidateApp();
  return view;
}

export async function adjustTimePool(userId: string, deltaMinutes: number) {
  await requireParent();
  if (!userId?.trim()) throw new Error('Family member not found');
  if (!Number.isInteger(deltaMinutes) || deltaMinutes === 0) {
    throw new Error('Time adjustment must be a non-zero integer');
  }

  const member = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!member) throw new Error('Family member not found');

  const view = await prisma.$transaction((tx) =>
    adjustTimePoolForUser(userId, deltaMinutes * 60, new Date(), tx),
  );
  revalidateApp();
  return view;
}

export async function updateTimePoolSettings(data: {
  userId: string;
  weekdayQuotaMinutes: number;
  weekendQuotaMinutes: number;
  label?: string | null;
}) {
  await requireParent();
  if (!data.userId?.trim()) throw new Error('Family member not found');

  const member = await prisma.user.findUnique({ where: { id: data.userId }, select: { id: true } });
  if (!member) throw new Error('Family member not found');

  const weekdayQuotaMinutes = parseQuotaMinutes(data.weekdayQuotaMinutes, 'Weekday quota');
  const weekendQuotaMinutes = parseQuotaMinutes(data.weekendQuotaMinutes, 'Weekend quota');
  const label = parseTimePoolLabel(data.label);

  const view = await prisma.$transaction((tx) =>
    updateTimePoolSettingsForUser(
      data.userId,
      { weekdayQuotaMinutes, weekendQuotaMinutes, label },
      new Date(),
      tx,
    ),
  );
  revalidateApp();
  return view;
}
