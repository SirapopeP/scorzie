import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const ACTIONS_PATH = join(process.cwd(), 'src/lib/actions.ts');
const CLAW_ACTIONS_PATH = join(process.cwd(), 'src/lib/claw-actions.ts');
const CLAW_ADMIN_ACTIONS_PATH = join(process.cwd(), 'src/lib/claw-admin-actions.ts');
const TIME_POOL_ACTIONS_PATH = join(process.cwd(), 'src/lib/time-pool-actions.ts');
const DOLL_TRADE_ACTIONS_PATH = join(process.cwd(), 'src/lib/doll-trade-actions.ts');
const REVALIDATE_PATH = join(process.cwd(), 'src/lib/revalidate-app.ts');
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
  'rejectCouponProposal',
  'toggleRewardActive',
  'requestRedemption',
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
  const clawSource = readFileSync(CLAW_ACTIONS_PATH, 'utf8');
  const clawAdminSource = readFileSync(CLAW_ADMIN_ACTIONS_PATH, 'utf8');
  const timePoolSource = readFileSync(TIME_POOL_ACTIONS_PATH, 'utf8');
  const dollTradeSource = readFileSync(DOLL_TRADE_ACTIONS_PATH, 'utf8');
  const revalidateSource = readFileSync(REVALIDATE_PATH, 'utf8');

  it('refreshes the current route and invalidates the sync cache after writes', () => {
    assert.match(revalidateSource, /export function revalidateAppPaths\(\) \{[\s\S]*invalidateSyncVersion\(\);/);
    assert.match(revalidateSource, /export function revalidateApp\(\) \{[\s\S]*revalidateAppPaths\(\);[\s\S]*refresh\(\);/);
    assert.match(revalidateSource, /revalidatePath\('\/', 'layout'\)/);
    assert.match(revalidateSource, /revalidatePath\('\/minigame'\)/);
  });

  it('calls revalidateApp from every create, edit, delete, and review action', () => {
    for (const action of WRITE_ACTIONS) {
      const body = extractFunctionBody(source, action);
      assert.match(body, /revalidateApp\(\);/, `${action} must refresh live data after writing`);
    }
  });

  it('calls revalidateApp from claw play mutations', () => {
    for (const action of ['startClawPlay', 'finishClawPlay'] as const) {
      const body = extractFunctionBody(clawSource, action);
      assert.match(body, /revalidateApp\(\);/, `${action} must refresh live data after writing`);
    }
  });

  it('calls revalidateApp from claw admin mutations', () => {
    for (const action of [
      'renameDollCollection',
      'archiveDollCollection',
      'createClawCabinet',
      'updateClawCabinet',
      'archiveClawCabinet',
    ] as const) {
      const body = extractFunctionBody(clawAdminSource, action);
      assert.match(body, /revalidateApp\(\);/, `${action} must refresh live data after writing`);
    }
  });

  it('calls revalidateApp from doll trade mutations', () => {
    for (const action of ['createDollTrade', 'acceptDollTrade', 'rejectDollTrade', 'cancelDollTrade'] as const) {
      const body = extractFunctionBody(dollTradeSource, action);
      assert.match(body, /revalidateApp\(\);/, `${action} must refresh live data after writing`);
    }
  });

  it('calls revalidateApp from time pool mutations', () => {
    for (const action of [
      'startTimePool',
      'pauseTimePool',
      'settleTimePool',
      'adjustTimePool',
      'updateTimePoolSettings',
    ] as const) {
      const body = extractFunctionBody(timePoolSource, action);
      assert.match(body, /revalidateApp\(\);/, `${action} must refresh live data after writing`);
    }
  });
});
