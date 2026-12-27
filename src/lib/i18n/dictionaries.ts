import { en, type Dictionary } from './en';
import { th } from './th';
import type { Locale } from './locale';

export type { Dictionary };

export const dictionaries: Record<Locale, Dictionary> = {
  en,
  th,
};

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function interpolate(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = vars[key];
    return value === undefined ? match : String(value);
  });
}

export function collectDictionaryLeaves(
  value: unknown,
  prefix = '',
): Array<{ key: string; value: string }> {
  if (typeof value === 'string') {
    return [{ key: prefix, value }];
  }
  if (!value || typeof value !== 'object') {
    return [];
  }

  return Object.entries(value as Record<string, unknown>).flatMap(([key, nested]) =>
    collectDictionaryLeaves(nested, prefix ? `${prefix}.${key}` : key),
  );
}
