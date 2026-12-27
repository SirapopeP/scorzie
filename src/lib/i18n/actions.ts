'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import {
  LOCALE_COOKIE,
  getLocaleCookieOptions,
  parseLocale,
  type Locale,
} from './locale';

export async function setLocaleCookie(locale: string): Promise<Locale> {
  const nextLocale = parseLocale(locale);
  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE, nextLocale, getLocaleCookieOptions());
  revalidatePath('/', 'layout');
  return nextLocale;
}
