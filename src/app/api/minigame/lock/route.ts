import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { heartbeatCabinetLock, releaseCabinetLock } from '@/lib/claw/lock';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

async function readPayload(request: Request): Promise<{ cabinetId: string; token: string; action: string }> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    const body = (await request.json()) as { cabinetId?: string; token?: string; action?: string };
    return {
      cabinetId: String(body.cabinetId ?? ''),
      token: String(body.token ?? ''),
      action: String(body.action ?? ''),
    };
  }

  const form = await request.formData();
  return {
    cabinetId: String(form.get('cabinetId') ?? ''),
    token: String(form.get('token') ?? ''),
    action: String(form.get('action') ?? ''),
  };
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
  }

  try {
    const payload = await readPayload(request);
    if (!payload.cabinetId || !payload.token) {
      return NextResponse.json({ error: 'Cabinet lock required' }, { status: 400, headers: NO_STORE });
    }

    if (payload.action === 'release') {
      await prisma.$transaction((tx) =>
        releaseCabinetLock(tx, payload.cabinetId, session.id, payload.token),
      );
      return NextResponse.json({ ok: true }, { headers: NO_STORE });
    }

    const lock = await prisma.$transaction((tx) =>
      heartbeatCabinetLock(tx, payload.cabinetId, session.id, payload.token),
    );
    return NextResponse.json(lock, { headers: NO_STORE });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Something went wrong';
    return NextResponse.json({ error: message }, { status: 409, headers: NO_STORE });
  }
}
