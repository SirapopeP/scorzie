import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { CLAW_MODEL_KIND_BUILTIN, TEDDY_COLLECTION_ID } from '@/lib/claw/constants';
import { readUploadedModel } from '@/lib/claw/models';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ collectionId: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { collectionId } = await params;
  const collection = await prisma.dollCollection.findUnique({
    where: { id: collectionId },
    select: {
      id: true,
      modelKind: true,
      modelExt: true,
      updatedAt: true,
      archived: true,
    },
  });

  if (!collection || collection.archived) {
    return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
  }

  if (collection.modelKind === CLAW_MODEL_KIND_BUILTIN || collection.id === TEDDY_COLLECTION_ID) {
    return NextResponse.redirect(new URL('/models/teddy-bear.fbx', _request.url));
  }

  if (!collection.modelExt) {
    return NextResponse.json({ error: 'Model file is missing' }, { status: 404 });
  }

  const file = readUploadedModel(collection.id, collection.modelExt);
  if (!file) {
    return NextResponse.json({ error: 'Model file is missing' }, { status: 404 });
  }

  const contentType = collection.modelExt === 'glb' ? 'model/gltf-binary' : 'application/octet-stream';
  return new NextResponse(new Uint8Array(file.bytes), {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(file.size),
      'Cache-Control': 'private, max-age=3600',
      ETag: `"${collection.id}-${collection.updatedAt.getTime()}"`,
    },
  });
}
