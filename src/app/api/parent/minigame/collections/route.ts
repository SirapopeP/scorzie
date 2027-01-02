import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { revalidateAppPaths } from '@/lib/revalidate-app';
import { createCollectionFromUpload, replaceCollectionModel } from '@/lib/claw/admin';
import { CLAW_MODEL_MAX_BYTES } from '@/lib/claw/constants';
import type { DollCollider } from '@/lib/claw/collider';
import { normalizeDollFit, type DollFit } from '@/lib/claw/fit';

export const dynamic = 'force-dynamic';

function parseCollider(raw: FormDataEntryValue | null): Partial<DollCollider> | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as Partial<DollCollider>;
  } catch {
    throw new Error('Invalid collider data');
  }
}

function parseFit(form: FormData): DollFit {
  return normalizeDollFit({
    sizeScale: Number(form.get('sizeScale') ?? 1),
    rotX: Number(form.get('rotX') ?? 0),
    rotY: Number(form.get('rotY') ?? 0),
    rotZ: Number(form.get('rotZ') ?? 0),
  });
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
    fit: parseFit(form),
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
        replaceCollectionModel(
          tx,
          upload.collectionId,
          upload.filename,
          upload.bytes,
          upload.collider,
          upload.fit,
        ),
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
        fit: upload.fit,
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
