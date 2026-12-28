'use server';

import { redirect } from 'next/navigation';
import { prisma } from './prisma';
import { hashPin, validatePin, verifyPin } from './pin';
import {
  clearSession,
  createSession,
  ensureLegacyPinsHashed,
  getSession as readSession,
} from './auth';
import { DEFAULT_COLOR_MODE, DEFAULT_THEME, isColorMode, isThemeId } from './theme';
import { invalidateSyncVersion } from './sync-version';

export type LoginProfile = {
  id: string;
  name: string;
  role: 'PARENT' | 'CHILD';
  hasPin: boolean;
  needsPinSetup: boolean;
  avatarConfig: string | null;
};

export async function getSession() {
  return readSession();
}

export async function getSetupStatus() {
  const userCount = await prisma.user.count();
  return { needsSetup: userCount === 0 };
}

export async function getLoginProfiles(): Promise<LoginProfile[]> {
  await ensureLegacyPinsHashed();

  const users = await prisma.user.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true, role: true, pin: true, avatarConfig: true },
  });

  return users
    .filter((user): user is typeof user & { role: 'PARENT' | 'CHILD' } => {
      return user.role === 'PARENT' || user.role === 'CHILD';
    })
    .map((user) => ({
      id: user.id,
      name: user.name,
      role: user.role,
      hasPin: Boolean(user.pin),
      needsPinSetup: user.role === 'PARENT' && !user.pin,
      avatarConfig: user.avatarConfig,
    }));
}

export async function createInitialParent(data: {
  name: string;
  pin: string;
  theme?: string;
  colorMode?: string;
}) {
  const name = data.name.trim();
  if (!name) {
    return { error: 'Name is required' };
  }

  const pinError = validatePin(data.pin);
  if (pinError) {
    return { error: pinError };
  }

  const hashedPin = await hashPin(data.pin.trim());
  const parent = await prisma.$transaction(async (tx) => {
    const userCount = await tx.user.count();
    if (userCount > 0) {
      return null;
    }

    const created = await tx.user.create({
      data: {
        name,
        role: 'PARENT',
        pin: hashedPin,
        theme: isThemeId(data.theme) ? data.theme : DEFAULT_THEME,
        colorMode: isColorMode(data.colorMode) ? data.colorMode : DEFAULT_COLOR_MODE,
      },
    });
    await tx.timePool.create({
      data: { userId: created.id },
    });
    return created;
  });

  if (!parent) {
    return { error: 'Setup is already complete' };
  }

  invalidateSyncVersion();
  await createSession(parent.id, 'PARENT');
  redirect('/parent');
}

export async function loginUser(userId: string, pin?: string) {
  await ensureLegacyPinsHashed();

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || (user.role !== 'PARENT' && user.role !== 'CHILD')) {
    return { error: 'User not found' };
  }

  if (user.role === 'PARENT') {
    if (!user.pin) {
      return { error: 'This parent account needs a PIN. Ask another parent to set one, or complete PIN setup.' };
    }
    if (!pin || !(await verifyPin(pin, user.pin))) {
      return { error: 'Invalid PIN' };
    }
  } else if (user.pin) {
    if (!pin || !(await verifyPin(pin, user.pin))) {
      return { error: 'Invalid PIN' };
    }
  }

  await createSession(user.id, user.role);
  redirect(user.role === 'PARENT' ? '/parent' : '/child');
}

export async function setupLegacyParentPin(userId: string, pin: string) {
  await ensureLegacyPinsHashed();

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== 'PARENT') {
    return { error: 'Parent account not found' };
  }
  if (user.pin) {
    return { error: 'This account already has a PIN' };
  }

  const pinError = validatePin(pin);
  if (pinError) {
    return { error: pinError };
  }

  const hashedPin = await hashPin(pin.trim());
  const updated = await prisma.user.updateMany({
    where: { id: user.id, role: 'PARENT', pin: null },
    data: { pin: hashedPin },
  });
  if (updated.count !== 1) {
    return { error: 'This account already has a PIN' };
  }

  invalidateSyncVersion();
  await createSession(user.id, 'PARENT');
  redirect('/parent');
}

export async function logoutUser() {
  await clearSession();
  redirect('/');
}
