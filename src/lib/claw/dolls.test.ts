import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DOLL_CATALOG, rollDollId, totalSpawnWeight } from './dolls.ts';

describe('doll catalog', () => {
  it('includes common, rare, and super rare variants with bilingual names', () => {
    assert.equal(DOLL_CATALOG.filter((doll) => doll.rarity === 'COMMON').length, 5);
    assert.equal(DOLL_CATALOG.filter((doll) => doll.rarity === 'RARE').length >= 2, true);
    assert.equal(DOLL_CATALOG.filter((doll) => doll.rarity === 'SUPER_RARE').length >= 1, true);
    for (const doll of DOLL_CATALOG) {
      assert.equal(doll.nameEn.length > 0, true);
      assert.equal(doll.nameTh.length > 0, true);
      assert.equal(doll.spawnWeight > 0, true);
    }
  });

  it('rolls dolls from the weighted catalog', () => {
    const seen = new Set<string>();
    for (let index = 0; index < 200; index += 1) {
      seen.add(rollDollId(() => index / 200));
    }
    assert.equal(seen.size > 1, true);
    assert.equal(totalSpawnWeight() > 0, true);
  });
});
