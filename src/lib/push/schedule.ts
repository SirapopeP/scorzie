import { after } from 'next/server';
import { describePushError } from './errors';

export function schedulePushNotification(task: () => Promise<void>): void {
  after(() => {
    void task().catch((error: unknown) => {
      console.error('Push notification failed', describePushError(error));
    });
  });
}
