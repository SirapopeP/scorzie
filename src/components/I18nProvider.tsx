'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { setLocaleCookie } from '@/lib/i18n/actions';
import { getCategoryLabel, type CategoryLabelSource } from '@/lib/i18n/categories';
import { dictionaries, interpolate, type Dictionary } from '@/lib/i18n/dictionaries';
import { getErrorMessage, translateError } from '@/lib/i18n/errors';
import {
  isLocale,
  LOCALE_PENDING_KEY,
  LOCALE_STORAGE_KEY,
  parseLocale,
  persistLocaleClient,
  readLocaleCookie,
  readStoredLocale,
  userLocaleStorageKey,
  type Locale,
} from '@/lib/i18n/locale';
import {
  formatFamilyDate,
  formatFamilyDateTime,
  formatFamilyDayLabel,
  formatFamilyMonthLabel,
} from '@/lib/dates';
import { translateTransactionReason } from '@/lib/transaction-reasons';

type I18nContextValue = {
  locale: Locale;
  dict: Dictionary;
  userId: string | null;
  setLocale: (locale: Locale) => Promise<void>;
  t: (template: string, vars?: Record<string, string | number>) => string;
  categoryLabel: (category: CategoryLabelSource | null | undefined) => string;
  translateError: (message: string) => string;
  getErrorMessage: (error: unknown) => string;
  formatDateTime: (value: Date | string) => string;
  formatDate: (value: Date | string) => string;
  formatMonthLabel: (monthKey: string) => string;
  formatDayLabel: (dateKey: string) => string;
  translateReason: (reason: string | null | undefined) => string | null;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  children,
  initialLocale,
  userId = null,
}: {
  children: React.ReactNode;
  initialLocale: Locale;
  userId?: string | null;
}) {
  const router = useRouter();
  const [optimisticLocale, setOptimisticLocale] = useState<Locale | null>(null);
  const locale = optimisticLocale ?? initialLocale;

  const applyLocale = useCallback(
    async (nextLocale: Locale) => {
      const resolved = parseLocale(nextLocale);
      setOptimisticLocale(resolved);
      document.documentElement.lang = resolved;
      persistLocaleClient(resolved, userId);
      await setLocaleCookie(resolved);
      if (userId) {
        void fetch('/api/push/locale', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locale: resolved }),
        });
      }
      router.refresh();
    },
    [router, userId],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    let cancelled = false;
    const timeoutId = window.setTimeout(() => {
      if (cancelled) return;
      const cookieLocale = readLocaleCookie() ?? initialLocale;

      if (userId) {
        const pending = window.localStorage.getItem(LOCALE_PENDING_KEY);
        if (isLocale(pending)) {
          window.localStorage.removeItem(LOCALE_PENDING_KEY);
          if (pending !== cookieLocale) {
            void applyLocale(pending);
            return;
          }
          persistLocaleClient(pending, userId);
          return;
        }

        const perUser = window.localStorage.getItem(userLocaleStorageKey(userId));
        if (isLocale(perUser) && perUser !== cookieLocale) {
          void applyLocale(perUser);
          return;
        }
        if (!perUser) {
          window.localStorage.setItem(userLocaleStorageKey(userId), cookieLocale);
          window.localStorage.setItem(LOCALE_STORAGE_KEY, cookieLocale);
        }
        return;
      }

      const stored = readStoredLocale(null);
      if (!readLocaleCookie() && stored && stored !== cookieLocale) {
        void applyLocale(stored);
      }
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [applyLocale, initialLocale, userId]);

  const dict = dictionaries[locale];

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      dict,
      userId,
      setLocale: applyLocale,
      t: interpolate,
      categoryLabel: (category) => getCategoryLabel(category, locale, dict),
      translateError: (message) => translateError(message, dict),
      getErrorMessage: (error) => getErrorMessage(error, dict),
      formatDateTime: (value) => formatFamilyDateTime(value, locale),
      formatDate: (value) => formatFamilyDate(value, locale),
      formatMonthLabel: (monthKey) => formatFamilyMonthLabel(monthKey, locale),
      formatDayLabel: (dateKey) => formatFamilyDayLabel(dateKey, locale),
      translateReason: (reason) => translateTransactionReason(reason, dict),
    }),
    [applyLocale, dict, locale, userId],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return context;
}
