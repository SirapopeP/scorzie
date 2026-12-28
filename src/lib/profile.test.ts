import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { DEFAULT_AVATAR_CONFIG, serializeAvatarConfig } from './avatar-config.ts';
import { parseProfileUpdate } from './profile-validation.ts';

describe('profile update validation', () => {
  it('trims the name, keeps an optional bio, and stores a canonical avatar config', () => {
    const parsed = parseProfileUpdate({
      name: '  Goody  ',
      bio: '  Hello family  ',
      avatarConfig: serializeAvatarConfig(DEFAULT_AVATAR_CONFIG),
    });

    assert.equal(parsed.name, 'Goody');
    assert.equal(parsed.bio, 'Hello family');
    assert.equal(parsed.avatarConfig, serializeAvatarConfig(DEFAULT_AVATAR_CONFIG));
  });

  it('rejects empty names, long names, long bios, and invalid avatars', () => {
    const avatarConfig = serializeAvatarConfig(DEFAULT_AVATAR_CONFIG);
    assert.throws(() => parseProfileUpdate({ name: '   ', avatarConfig }), /Name is required/);
    assert.throws(
      () => parseProfileUpdate({ name: 'a'.repeat(41), avatarConfig }),
      /Name must be at most 40 characters/,
    );
    assert.throws(
      () => parseProfileUpdate({ name: 'Goody', bio: 'b'.repeat(161), avatarConfig }),
      /Bio must be at most 160 characters/,
    );
    assert.throws(
      () => parseProfileUpdate({ name: 'Goody', avatarConfig: '{"hair":"mohawk"}' }),
      /Invalid avatar configuration/,
    );
  });
});

describe('profile database update', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-profile-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  let prisma: typeof import('./prisma.ts').prisma;
  let applyMyProfile: typeof import('./profile.ts').applyMyProfile;
  let getSyncVersion: typeof import('./sync-version.ts').getSyncVersion;
  let invalidateSyncVersion: typeof import('./sync-version.ts').invalidateSyncVersion;
  let userId = '';
  let otherUserId = '';

  before(async () => {
    process.env.DATABASE_URL = databaseUrl;
    const migrate = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8',
    });
    if (migrate.status !== 0) {
      throw new Error(`prisma migrate deploy failed:\n${migrate.stdout}\n${migrate.stderr}`);
    }

    ({ prisma } = await import('./prisma.ts'));
    ({ applyMyProfile } = await import('./profile.ts'));
    ({ getSyncVersion, invalidateSyncVersion } = await import('./sync-version.ts'));

    const user = await prisma.user.create({
      data: { name: 'Parent', role: 'PARENT', pointsBalance: 0 },
    });
    const other = await prisma.user.create({
      data: { name: 'Child', role: 'CHILD', pointsBalance: 3 },
    });
    userId = user.id;
    otherUserId = other.id;
  });

  after(async () => {
    await prisma.$disconnect();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('updates only the requested user name, bio, and avatar config', async () => {
    const avatarConfig = serializeAvatarConfig({
      ...DEFAULT_AVATAR_CONFIG,
      hair: 'bun',
      accessory: 'crown',
    });

    const updated = await applyMyProfile(userId, {
      name: 'Goody',
      bio: 'Family captain',
      avatarConfig,
    });

    assert.equal(updated.name, 'Goody');
    assert.equal(updated.bio, 'Family captain');
    assert.equal(updated.avatarConfig, avatarConfig);

    const other = await prisma.user.findUnique({
      where: { id: otherUserId },
      select: { name: true, bio: true, avatarConfig: true },
    });
    assert.equal(other?.name, 'Child');
    assert.equal(other?.bio, null);
    assert.equal(other?.avatarConfig, null);
  });

  it('changes the sync version after a profile write is invalidated', async () => {
    invalidateSyncVersion();
    const before = await getSyncVersion();

    await applyMyProfile(userId, {
      name: 'Goody Star',
      bio: '',
      avatarConfig: serializeAvatarConfig(DEFAULT_AVATAR_CONFIG),
    });

    const stale = await getSyncVersion();
    assert.equal(stale, before);

    invalidateSyncVersion();
    const fresh = await getSyncVersion();
    assert.notEqual(fresh, before);
  });

  it('keeps updateMyProfile scoped to the signed-in user and refreshes live data', () => {
    const source = readFileSync(join(process.cwd(), 'src/lib/actions.ts'), 'utf8');
    const start = source.indexOf('export async function updateMyProfile(');
    assert.notEqual(start, -1);
    const nextExport = source.indexOf('\nexport ', start + 1);
    const body = nextExport === -1 ? source.slice(start) : source.slice(start, nextExport);
    assert.match(body, /requireSession\(\)/);
    assert.match(body, /applyMyProfile\(session\.id, data\)/);
    assert.match(body, /revalidateApp\(\)/);
    assert.doesNotMatch(body, /userId/);
  });
});
