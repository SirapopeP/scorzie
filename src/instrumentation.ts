export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { assertAuthConfig } = await import('./lib/session');
    assertAuthConfig();

    const { ensureSqliteReady } = await import('./lib/prisma');
    await ensureSqliteReady();

    const { ensureDefaultCategoriesSeeded } = await import('./lib/seed-categories');
    await ensureDefaultCategoriesSeeded();

    const { ensureLegacyAwardedPointsBackfilled } = await import('./lib/backfill-awarded-points');
    await ensureLegacyAwardedPointsBackfilled();

    const { ensureLegacyRedemptionPointsBackfilled } = await import('./lib/backfill-redemption-points');
    await ensureLegacyRedemptionPointsBackfilled();

    const { migratePendingRedemptionsIntoWallet } = await import('./lib/redemption-store');
    await migratePendingRedemptionsIntoWallet();

    const { invalidateSyncVersion } = await import('./lib/sync-version');
    invalidateSyncVersion();
  }
}
