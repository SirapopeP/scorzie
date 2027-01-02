import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isMinigamePlayPath,
  resolveSceneForPath,
  SCENE_IDS,
} from './scene.ts';

describe('scene route mapping', () => {
  it('exposes every illustrated scene id', () => {
    assert.deepEqual([...SCENE_IDS], ['home', 'missions', 'coupons', 'family', 'minigame']);
  });

  it('uses the home lake scene on login, dashboards, overview, and unknown routes', () => {
    for (const path of ['/', '/parent', '/child', '/overview', '/overview?month=2026-12', '/not-a-page']) {
      assert.equal(resolveSceneForPath(path), 'home', path);
    }
  });

  it('uses the pine valley scene on parent and child mission routes, including children', () => {
    assert.equal(resolveSceneForPath('/parent/missions'), 'missions');
    assert.equal(resolveSceneForPath('/child/missions'), 'missions');
    assert.equal(resolveSceneForPath('/parent/missions/history'), 'missions');
    assert.equal(resolveSceneForPath('/child/missions?tab=mine'), 'missions');
  });

  it('uses the sunset lake scene on coupon routes', () => {
    assert.equal(resolveSceneForPath('/parent/rewards'), 'coupons');
    assert.equal(resolveSceneForPath('/child/rewards'), 'coupons');
    assert.equal(resolveSceneForPath('/child/rewards?tab=wallet'), 'coupons');
  });

  it('uses the hillside house scene on family pages and member profiles', () => {
    assert.equal(resolveSceneForPath('/family'), 'family');
    assert.equal(resolveSceneForPath('/family/user-1'), 'family');
    assert.equal(resolveSceneForPath('/parent/family'), 'family');
  });

  it('uses the night fair scene on minigame lobby, collection, and admin', () => {
    assert.equal(resolveSceneForPath('/minigame'), 'minigame');
    assert.equal(resolveSceneForPath('/minigame/collection'), 'minigame');
    assert.equal(resolveSceneForPath('/parent/minigame'), 'minigame');
  });

  it('hides the decorative scene on the claw machine play view', () => {
    assert.equal(isMinigamePlayPath('/minigame/cabinet-1'), true);
    assert.equal(resolveSceneForPath('/minigame/cabinet-1'), 'none');
    assert.equal(isMinigamePlayPath('/minigame'), false);
    assert.equal(isMinigamePlayPath('/minigame/collection'), false);
  });
});
