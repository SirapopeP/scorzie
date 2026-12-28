import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getClawCameraFraming } from './cameraFraming.ts';

describe('getClawCameraFraming', () => {
  it('keeps the original landscape framing for wide stages', () => {
    const framing = getClawCameraFraming(1166, 622);
    assert.deepEqual(framing.position, [0, 8, 12]);
    assert.deepEqual(framing.target, [0, 4, 0]);
    assert.equal(framing.fov, 45);
  });

  it('pulls the camera back on a tall portrait phone stage', () => {
    const landscape = getClawCameraFraming(1166, 622);
    const portrait = getClawCameraFraming(356, 637);
    const landscapeDistance = Math.hypot(
      landscape.position[1] - landscape.target[1],
      landscape.position[2] - landscape.target[2],
    );
    const portraitDistance = Math.hypot(
      portrait.position[1] - portrait.target[1],
      portrait.position[2] - portrait.target[2],
    );

    assert.equal(portraitDistance > landscapeDistance, true);
    assert.equal(portrait.position[1] > portrait.target[1], true);
    assert.equal(portrait.fov >= landscape.fov, true);
    assert.equal(portrait.maxDistance > portraitDistance, true);
  });

  it('fits narrower portrait stages by moving farther back', () => {
    const phone = getClawCameraFraming(390, 700);
    const narrow = getClawCameraFraming(320, 700);
    assert.equal(narrow.position[2] > phone.position[2], true);
  });
});
