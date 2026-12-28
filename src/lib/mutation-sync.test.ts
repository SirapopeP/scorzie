import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const ACTIONS_PATH = join(process.cwd(), 'src/lib/actions.ts');
const WRITE_ACTIONS = [
  'updateThemePreference',
  'updateMyProfile',
  'createFamilyMember',
  'updateFamilyMember',
  'deleteFamilyMember',
  'createTag',
  'addPoints',
  'createReward',
  'updateReward',
  'proposeReward',
  'deleteReward',
  'toggleRewardActive',
  'requestRedemption',
  'updateRedemptionStatus',
  'markRedemptionUsed',
  'undoRedemptionUsed',
  'createMission',
  'updateMission',
  'updateOwnMission',
  'reopenMission',
  'toggleMissionActive',
  'deleteMission',
  'reviewMissionSubmission',
  'submitMission',
] as const;

function extractFunctionBody(source: string, name: string): string {
  const start = source.indexOf(`export async function ${name}(`);
  assert.notEqual(start, -1, `missing export ${name}`);
  const nextExport = source.indexOf('\nexport ', start + 1);
  return nextExport === -1 ? source.slice(start) : source.slice(start, nextExport);
}

describe('mutation sync invalidation', () => {
  const source = readFileSync(ACTIONS_PATH, 'utf8');

  it('refreshes the current route and invalidates the sync cache after writes', () => {
    assert.match(source, /function revalidateApp\(\) \{[\s\S]*invalidateSyncVersion\(\);[\s\S]*refresh\(\);/);
    assert.match(source, /revalidatePath\('\/', 'layout'\)/);
  });

  it('calls revalidateApp from every create, edit, delete, and review action', () => {
    for (const action of WRITE_ACTIONS) {
      const body = extractFunctionBody(source, action);
      assert.match(body, /revalidateApp\(\);/, `${action} must refresh live data after writing`);
    }
  });
});
