export function getPushErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const statusCode = (error as { statusCode?: unknown }).statusCode;
  return typeof statusCode === 'number' ? statusCode : null;
}

export function isGonePushSubscription(error: unknown): boolean {
  const status = getPushErrorStatus(error);
  return status === 404 || status === 410;
}

export function describePushError(error: unknown): string {
  const status = getPushErrorStatus(error);
  if (status !== null) {
    return `status ${status}`;
  }
  if (error instanceof Error && error.message) {
    return error.message.replace(/VAPID_(?:PUBLIC_KEY|PRIVATE_KEY|SUBJECT)/gi, '[redacted]');
  }
  return 'unknown error';
}
