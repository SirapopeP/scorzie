import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { colliderFromOrientedBounds } from './collider.ts';
import {
  autoFitScale,
  geomMeanSize,
  normalizeDollFit,
  snapQuarterTurn,
  TEDDY_WORLD_GEOM_MEAN,
  TEDDY_WORLD_MAX,
  TEDDY_WORLD_SIZE,
} from './fit.ts';
import { normalizeHexColor, playfieldColorFromBody } from './theme.ts';

describe('doll auto-fit and cabinet theme helpers', () => {
  it('matches the teddy world-space footprint instead of only the longest side', () => {
    const plump = { x: 1, y: 1.05, z: 0.9 };
    const scale = autoFitScale(plump, 1);
    const fitted = { x: plump.x * scale, y: plump.y * scale, z: plump.z * scale };
    assert.equal(Math.abs(geomMeanSize(fitted) - TEDDY_WORLD_GEOM_MEAN) < 0.0001, true);
    assert.equal(Math.max(fitted.x, fitted.y, fitted.z) > 0.85, true);
  });

  it('keeps a long imported doll inside the teddy cabinet footprint', () => {
    const shark = { x: 0.18, y: 0.16, z: 0.9 };
    const scale = autoFitScale(shark, 1);
    const fittedMax = Math.max(shark.x, shark.y, shark.z) * scale;
    assert.equal(fittedMax <= TEDDY_WORLD_MAX + 0.0001, true);
    assert.equal(fittedMax > 0.85, true);
  });

  it('scales the teddy reference to about the measured cabinet size', () => {
    assert.equal(TEDDY_WORLD_SIZE.y > 1.4, true);
    const teddyScale = autoFitScale(TEDDY_WORLD_SIZE, 1);
    assert.equal(Math.abs(teddyScale - 1) < 0.0001, true);
  });

  it('clamps admin size and snaps rotation to 90 degree steps', () => {
    assert.deepEqual(normalizeDollFit({ sizeScale: 9, rotX: 100, rotY: -90, rotZ: 45 }), {
      sizeScale: 1.5,
      rotX: 90,
      rotY: 270,
      rotZ: 90,
    });
    assert.equal(snapQuarterTurn(360), 0);
  });

  it('builds a collider from oriented bounds and size scale', () => {
    const collider = colliderFromOrientedBounds({ x: 1, y: 1, z: 1 }, 1.5);
    assert.equal(collider.shape, 'box');
    assert.equal(collider.visualScale > 1, true);
  });

  it('normalizes cabinet colors and lightens the playfield', () => {
    assert.equal(normalizeHexColor('nope', '#ff8fa3'), '#ff8fa3');
    assert.equal(normalizeHexColor('#4DABF7', '#ff8fa3'), '#4dabf7');
    assert.equal(playfieldColorFromBody('#000000') !== '#000000', true);
  });
});
