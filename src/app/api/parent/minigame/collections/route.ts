import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { revalidateAppPaths } from '@/lib/revalidate-app';
import { createCollectionFromUpload, replaceCollectionModel } from '@/lib/claw/admin';
import { CLAW_MODEL_MAX_BYTES } from '@/lib/claw/constants';
import type { DollCollider } from '@/lib/claw/collider';

export const dynamic = 'force-dynamic';

function parseCollider(raw: FormDataEntryValue | null): Partial<DollCollider> | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as Partial<DollCollider>;
  } catch {
    throw new Error('Invalid collider data');
  }
}

async function readUpload(form: FormData) {
  const file = form.get('file');
  if (!(file instanceof File)) {
    throw new Error('Model file is required');
  }
  if (file.size > CLAW_MODEL_MAX_BYTES) {
    throw new Error('Model file must be 5 MB or smaller');
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  return {
    filename: file.name,
    bytes,
    nameEn: String(form.get('nameEn') ?? ''),
    nameTh: String(form.get('nameTh') ?? ''),
    collectionId: String(form.get('collectionId') ?? ''),
    collider: parseCollider(form.get('collider')),
  };
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'PARENT') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const form = await request.formData();
    const upload = await readUpload(form);

    if (upload.collectionId) {
      const collection = await prisma.$transaction((tx) =>
        replaceCollectionModel(tx, upload.collectionId, upload.filename, upload.bytes, upload.collider),
      );
      revalidateAppPaths();
      return NextResponse.json({ id: collection.id });
    }

    const collection = await prisma.$transaction((tx) =>
      createCollectionFromUpload(tx, {
        nameEn: upload.nameEn,
        nameTh: upload.nameTh,
        filename: upload.filename,
        bytes: upload.bytes,
        collider: upload.collider,
        createdById: session.id,
      }),
    );
    revalidateAppPaths();
    return NextResponse.json({ id: collection.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Something went wrong';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
