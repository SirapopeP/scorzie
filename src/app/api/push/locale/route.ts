import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { parseLocaleUpdateInput } from '@/lib/push/subscription-input';
import { updatePushSubscriptionLocale } from '@/lib/push/subscriptions';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = parseLocaleUpdateInput(body);
  if (!parsed) {
    return NextResponse.json({ error: 'Invalid locale' }, { status: 400, headers: NO_STORE_HEADERS });
  }
  await updatePushSubscriptionLocale(session.id, parsed.locale);
  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
