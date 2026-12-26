export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { assertAuthConfig } = await import('./lib/session');
    assertAuthConfig();
  }
}
