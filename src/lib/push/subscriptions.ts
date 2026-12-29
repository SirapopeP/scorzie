import { prisma } from '../prisma';
import type { Locale } from '../i18n/locale';
import type { PushSubscriptionInput } from './subscription-input';

export async function savePushSubscription(userId: string, input: PushSubscriptionInput) {
  await prisma.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: {
      userId,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
      userAgent: input.userAgent,
      locale: input.locale,
    },
    update: {
      userId,
      p256dh: input.p256dh,
      auth: input.auth,
      userAgent: input.userAgent,
      locale: input.locale,
    },
  });
}

export async function deletePushSubscription(userId: string, endpoint: string) {
  await prisma.pushSubscription.deleteMany({
    where: { userId, endpoint },
  });
}

export async function updatePushSubscriptionLocale(userId: string, locale: Locale) {
  await prisma.pushSubscription.updateMany({
    where: { userId },
    data: { locale },
  });
}

export async function userHasPushSubscription(userId: string): Promise<boolean> {
  const existing = await prisma.pushSubscription.findFirst({
    where: { userId },
    select: { id: true },
  });
  return Boolean(existing);
}
