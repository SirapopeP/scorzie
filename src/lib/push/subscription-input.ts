import { parseLocale, type Locale } from '../i18n/locale';

export type PushSubscriptionInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  locale: Locale;
  userAgent: string | null;
};

function asTrimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function parsePushSubscriptionInput(
  body: unknown,
  userAgentHeader?: string | null,
): PushSubscriptionInput | null {
  if (!body || typeof body !== 'object') {
    return null;
  }

  const record = body as Record<string, unknown>;
  const endpoint = asTrimmedString(record.endpoint);
  const keys =
    record.keys && typeof record.keys === 'object'
      ? (record.keys as Record<string, unknown>)
      : null;
  const p256dh = asTrimmedString(record.p256dh) ?? asTrimmedString(keys?.p256dh);
  const auth = asTrimmedString(record.auth) ?? asTrimmedString(keys?.auth);

  if (!endpoint || !p256dh || !auth) {
    return null;
  }

  const userAgent =
    asTrimmedString(record.userAgent) ?? asTrimmedString(userAgentHeader) ?? null;

  return {
    endpoint,
    p256dh,
    auth,
    locale: parseLocale(record.locale),
    userAgent,
  };
}

export function parseUnsubscribeInput(body: unknown): { endpoint: string } | null {
  if (!body || typeof body !== 'object') {
    return null;
  }
  const endpoint = asTrimmedString((body as Record<string, unknown>).endpoint);
  if (!endpoint) {
    return null;
  }
  return { endpoint };
}

export function parseLocaleUpdateInput(body: unknown): { locale: Locale } | null {
  if (!body || typeof body !== 'object') {
    return null;
  }
  return { locale: parseLocale((body as Record<string, unknown>).locale) };
}
