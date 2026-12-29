import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getVapidPublicKey, isPushConfigured } from '@/lib/push/config';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS });
  }

  const configured = isPushConfigured();
  return NextResponse.json(
    {
      configured,
      publicKey: configured ? getVapidPublicKey() : null,
    },
    { headers: NO_STORE_HEADERS },
  );
}
