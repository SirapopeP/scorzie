import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isMinigamePlayPath,
  resolveSceneForPath,
  SCENE_IDS,
} from './scene.ts';

describe('scene route mapping', () => {
  it('exposes the phase 1 scene ids', () => {
    assert.deepEqual([...SCENE_IDS], ['home', 'missions']);
  });

  it('uses the home lake scene on dashboards, login, and phase 2 fallbacks', () => {
    for (const path of [
      '/',
      '/parent',
      '/child',
      '/parent/rewards',
      '/child/rewards',
      '/family',
      '/family/user-1',
      '/overview',
      '/minigame',
      '/minigame/collection',
      '/parent/minigame',
      '/parent/family',
    ]) {
      assert.equal(resolveSceneForPath(path), 'home', path);
    }
  });

  it('uses the pine valley scene on parent and child mission routes, including children', () => {
    assert.equal(resolveSceneForPath('/parent/missions'), 'missions');
    assert.equal(resolveSceneForPath('/child/missions'), 'missions');
    assert.equal(resolveSceneForPath('/parent/missions/history'), 'missions');
    assert.equal(resolveSceneForPath('/child/missions?tab=mine'), 'missions');
  });

  it('hides the decorative scene on the claw machine play view', () => {
    assert.equal(isMinigamePlayPath('/minigame/cabinet-1'), true);
    assert.equal(resolveSceneForPath('/minigame/cabinet-1'), 'none');
    assert.equal(isMinigamePlayPath('/minigame'), false);
    assert.equal(isMinigamePlayPath('/minigame/collection'), false);
  });
});
