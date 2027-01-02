import type { Prisma } from '@prisma/client';
import { CLAW_MODEL_KIND_BUILTIN, TEDDY_COLLECTION_ID } from './constants';
import { parseColliderJson } from './collider';
import { toDollDefinition, type DollDefinition } from './dolls';
import { DEFAULT_DOLL_FIT, normalizeDollFit } from './fit';
import { collectionModelUrl, uploadedModelExists } from './models';
import type { ClawCollectionModel } from './types';

type CatalogDb = Pick<Prisma.TransactionClient, 'dollVariant'>;

export function toCollectionModel(collection: {
  id: string;
  nameEn: string;
  nameTh: string;
  modelKind: string;
  modelExt: string | null;
  colliderJson: string | null;
  sizeScale?: number | null;
  rotX?: number | null;
  rotY?: number | null;
  rotZ?: number | null;
  updatedAt: Date;
}): ClawCollectionModel {
  const builtin = collection.modelKind === CLAW_MODEL_KIND_BUILTIN || collection.id === TEDDY_COLLECTION_ID;
  const modelExt = collection.modelExt === 'glb' ? 'glb' : 'fbx';
  return {
    id: collection.id,
    nameEn: collection.nameEn,
    nameTh: collection.nameTh,
    modelUrl: collectionModelUrl(collection),
    modelExt,
    builtin,
    collider: parseColliderJson(collection.colliderJson, builtin),
    fit: builtin
      ? DEFAULT_DOLL_FIT
      : normalizeDollFit({
          sizeScale: collection.sizeScale ?? 1,
          rotX: collection.rotX ?? 0,
          rotY: collection.rotY ?? 0,
          rotZ: collection.rotZ ?? 0,
        }),
  };
}

export function collectionHasPlayableModel(collection: {
  id: string;
  modelKind: string;
  modelExt: string | null;
}): boolean {
  if (collection.modelKind === CLAW_MODEL_KIND_BUILTIN || collection.id === TEDDY_COLLECTION_ID) {
    return true;
  }
  return uploadedModelExists(collection.id, collection.modelExt);
}

export async function loadCollectionVariants(
  db: CatalogDb,
  collectionId: string,
): Promise<DollDefinition[]> {
  const variants = await db.dollVariant.findMany({
    where: { collectionId },
    orderBy: { sortOrder: 'asc' },
  });
  return variants.map(toDollDefinition);
}

export async function loadVariantMap(
  db: CatalogDb,
  dollIds: string[],
): Promise<Map<string, DollDefinition>> {
  if (dollIds.length === 0) return new Map();
  const variants = await db.dollVariant.findMany({
    where: { id: { in: dollIds } },
  });
  return new Map(variants.map((variant) => [variant.id, toDollDefinition(variant)]));
}

export async function requireVariant(
  db: CatalogDb,
  dollId: string,
): Promise<DollDefinition> {
  const variant = await db.dollVariant.findUnique({
    where: { id: dollId },
  });
  if (!variant) {
    throw new Error('Unknown doll');
  }
  return toDollDefinition(variant);
}
