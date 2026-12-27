import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { en } from './en.ts';
import { th } from './th.ts';

function collectDictionaryLeaves(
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

describe('i18n dictionaries', () => {
  it('keeps English and Thai dictionaries on identical keys', () => {
    const english = collectDictionaryLeaves(en).map((leaf) => leaf.key).sort();
    const thai = collectDictionaryLeaves(th).map((leaf) => leaf.key).sort();
    assert.deepEqual(thai, english);
  });

  it('keeps leftover English pts out of Thai copy', () => {
    for (const leaf of collectDictionaryLeaves(th)) {
      assert.equal(
        /\bpts\b/i.test(leaf.value),
        false,
        `Thai copy still contains pts at ${leaf.key}: ${leaf.value}`,
      );
    }
  });

  it('has no empty translation values', () => {
    for (const [locale, dictionary] of [
      ['en', en],
      ['th', th],
    ] as const) {
      for (const leaf of collectDictionaryLeaves(dictionary)) {
        assert.notEqual(leaf.value.trim(), '', `${locale} is empty at ${leaf.key}`);
      }
    }
  });
});
