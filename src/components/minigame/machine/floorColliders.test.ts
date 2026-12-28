import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TOY_LAYOUT } from '../../../lib/claw/constants.ts';
import { CABINET, CHUTE_TARGET } from '../game/config.ts';
import {
  cabinetFloorColliders,
  chuteHoleBounds,
  isInsideChuteHole,
  toyStartsOutsideChuteHole,
} from './floorColliders.ts';
import { readToySlotIndex } from './readToySlotIndex.ts';

describe('claw cabinet prize chute floor', () => {
  it('cuts a physics hole at the prize chute so caught dolls can fall in', () => {
    const hole = chuteHoleBounds();
    assert.equal(isInsideChuteHole(CHUTE_TARGET.x, CHUTE_TARGET.z), true);
    assert.equal(hole.maxX - hole.minX, CABINET.holeSize);
    assert.equal(hole.maxZ - hole.minZ, CABINET.holeSize);

    const colliders = cabinetFloorColliders();
    assert.equal(colliders.length, 4);
    for (const collider of colliders) {
      const [x, , z] = collider.position;
      assert.equal(isInsideChuteHole(x, z), false);
    }
  });

  it('keeps every starting doll slot on solid floor', () => {
    assert.equal(toyStartsOutsideChuteHole(), true);
    for (const [x, , z] of TOY_LAYOUT) {
      assert.equal(isInsideChuteHole(x, z), false);
    }
  });

  it('reads the caught slot index from the colliding toy body', () => {
    assert.equal(readToySlotIndex({ body: { userData: { id: 4 } } }), 4);
    assert.equal(
      readToySlotIndex({
        body: { userData: {} },
        contact: { bi: { userData: { id: 2 } }, bj: { userData: {} } },
      }),
      2,
    );
    assert.equal(readToySlotIndex({ body: { userData: { id: '4' } } }), null);
  });
});
