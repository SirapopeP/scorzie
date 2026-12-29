import { sendNotification, setVapidDetails } from 'web-push';
import { prisma } from '../prisma';
import { parseLocale, type Locale } from '../i18n/locale';
import { getVapidConfig } from './config';
import { describePushError, isGonePushSubscription } from './errors';
import type { PushPayload } from './payloads';

let vapidReady = false;

function ensureVapidConfigured(): boolean {
  const config = getVapidConfig();
  if (!config) {
    vapidReady = false;
    return false;
  }
  if (!vapidReady) {
    setVapidDetails(config.subject, config.publicKey, config.privateKey);
    vapidReady = true;
  }
  return true;
}

async function deleteGoneSubscription(id: string) {
  await prisma.pushSubscription.deleteMany({ where: { id } });
}

export async function sendPushToUsers(
  userIds: string[],
  buildPayload: (locale: Locale) => PushPayload,
): Promise<void> {
  if (userIds.length === 0) return;
  if (!ensureVapidConfigured()) return;

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: { in: userIds } },
    select: {
      id: true,
      endpoint: true,
      p256dh: true,
      auth: true,
      locale: true,
    },
  });

  await Promise.all(
    subscriptions.map(async (subscription) => {
      const payload = buildPayload(parseLocale(subscription.locale));
      try {
        await sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dh,
              auth: subscription.auth,
            },
          },
          JSON.stringify(payload),
        );
      } catch (error) {
        if (isGonePushSubscription(error)) {
          await deleteGoneSubscription(subscription.id);
          return;
        }
        console.error('Web push send failed', describePushError(error));
      }
    }),
  );
}
