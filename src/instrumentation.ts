export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { assertAuthConfig } = await import('./lib/session');
    assertAuthConfig();

    const { ensureDefaultCategoriesSeeded } = await import('./lib/seed-categories');
    await ensureDefaultCategoriesSeeded();

    const { ensureLegacyAwardedPointsBackfilled } = await import('./lib/backfill-awarded-points');
    await ensureLegacyAwardedPointsBackfilled();

    const { ensureLegacyRedemptionPointsBackfilled } = await import('./lib/backfill-redemption-points');
    await ensureLegacyRedemptionPointsBackfilled();
  }
}
