import { cookies } from 'next/headers';
import { getDictionary } from './dictionaries';
import { LOCALE_COOKIE, parseLocale, type Locale } from './locale';

export { getDictionary };

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return parseLocale(cookieStore.get(LOCALE_COOKIE)?.value);
}
