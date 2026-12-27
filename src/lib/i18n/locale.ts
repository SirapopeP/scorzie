export const LOCALES = ['en', 'th'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_COOKIE = 'scorzie_locale';
export const LOCALE_STORAGE_KEY = 'scorzie_locale';
export const LOCALE_PENDING_KEY = 'scorzie_locale_pending';
export const LOCALE_MAX_AGE_SECONDS = 31536000;

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'th';
}

export function parseLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function userLocaleStorageKey(userId: string): string {
  return `${LOCALE_STORAGE_KEY}:${userId}`;
}

export function getLocaleCookieOptions() {
  return {
    path: '/',
    maxAge: LOCALE_MAX_AGE_SECONDS,
    sameSite: 'lax' as const,
    httpOnly: false,
  };
}

export function localeCookieString(locale: Locale): string {
  return `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${LOCALE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

export function readLocaleCookie(): Locale | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${LOCALE_COOKIE}=`));
  if (!match) return null;
  const value = decodeURIComponent(match.slice(LOCALE_COOKIE.length + 1));
  return isLocale(value) ? value : null;
}

export function persistLocaleClient(locale: Locale, userId?: string | null) {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  if (userId) {
    window.localStorage.setItem(userLocaleStorageKey(userId), locale);
    window.localStorage.removeItem(LOCALE_PENDING_KEY);
  } else {
    window.localStorage.setItem(LOCALE_PENDING_KEY, locale);
  }
  document.cookie = localeCookieString(locale);
}

export function readStoredLocale(userId?: string | null): Locale | null {
  if (typeof window === 'undefined') return null;
  if (userId) {
    const perUser = window.localStorage.getItem(userLocaleStorageKey(userId));
    if (isLocale(perUser)) return perUser;
  }
  const general = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  return isLocale(general) ? general : null;
}
