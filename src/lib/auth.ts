import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { prisma } from './prisma';
import { hashPin, isHashedPin } from './pin';
import { invalidateSyncVersion } from './sync-version';
import {
  SESSION_COOKIE,
  createSessionToken,
  getSessionCookieOptions,
  verifySessionToken,
  type SessionRole,
} from './session';

export type SessionUser = {
  id: string;
  name: string;
  role: SessionRole;
  pointsBalance: number;
  hasPin: boolean;
  theme: string;
  colorMode: string;
  bio: string | null;
  avatarConfig: string | null;
};

async function shouldUseSecureCookies(): Promise<boolean> {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;

  const headerStore = await headers();
  const forwardedProto = headerStore.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0]?.trim() === 'https';
  }

  return process.env.NODE_ENV === 'production';
}

export async function ensureLegacyPinsHashed(): Promise<void> {
  const users = await prisma.user.findMany({
    where: { pin: { not: null } },
    select: { id: true, pin: true },
  });

  let hashedAny = false;
  for (const user of users) {
    if (user.pin && !isHashedPin(user.pin)) {
      await prisma.user.update({
        where: { id: user.id },
        data: { pin: await hashPin(user.pin) },
      });
      hashedAny = true;
    }
  }

  if (hashedAny) {
    invalidateSyncVersion();
  }
}

export async function createSession(userId: string, role: SessionRole): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(
    SESSION_COOKIE,
    createSessionToken(userId, role),
    getSessionCookieOptions(await shouldUseSecureCookies()),
  );
  cookieStore.delete('userId');
  cookieStore.delete('userRole');
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  cookieStore.delete('userId');
  cookieStore.delete('userRole');
}

const loadSessionUser = cache(async (userId: string, role: SessionRole): Promise<SessionUser | null> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      role: true,
      pin: true,
      pointsBalance: true,
      theme: true,
      colorMode: true,
      bio: true,
      avatarConfig: true,
    },
  });

  if (!user || (user.role !== 'PARENT' && user.role !== 'CHILD')) {
    return null;
  }
  if (user.role !== role) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    role: user.role,
    pointsBalance: user.pointsBalance,
    hasPin: Boolean(user.pin),
    theme: user.theme,
    colorMode: user.colorMode,
    bio: user.bio,
    avatarConfig: user.avatarConfig,
  };
});

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    return null;
  }

  return loadSessionUser(payload.uid, payload.role);
});

export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    throw new Error('Unauthorized');
  }
  return session;
}

export async function requireParent(): Promise<SessionUser> {
  const session = await requireSession();
  if (session.role !== 'PARENT') {
    throw new Error('Forbidden');
  }
  return session;
}

export async function requireChild(): Promise<SessionUser> {
  const session = await requireSession();
  if (session.role !== 'CHILD') {
    throw new Error('Forbidden');
  }
  return session;
}
