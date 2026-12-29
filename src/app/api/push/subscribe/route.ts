import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isPushConfigured } from '@/lib/push/config';
import { parsePushSubscriptionInput } from '@/lib/push/subscription-input';
import { savePushSubscription } from '@/lib/push/subscriptions';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS });
  }
  if (!isPushConfigured()) {
    return NextResponse.json(
      { error: 'Push notifications are not configured' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const input = parsePushSubscriptionInput(body, request.headers.get('user-agent'));
  if (!input) {
    return NextResponse.json(
      { error: 'Invalid push subscription' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }
  await savePushSubscription(session.id, input);
  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
