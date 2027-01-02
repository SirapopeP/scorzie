import type { Prisma } from '@prisma/client';
import { ensureCabinetReady, refillCabinet } from './cabinet';
import { collectionHasPlayableModel, loadCollectionVariants, toCollectionModel } from './catalog';
import {
  CLAW_MODEL_KIND_UPLOAD,
  CLAW_NAME_MAX_LENGTH,
  TEDDY_COLLECTION_ID,
} from './constants';
import { normalizeCollider, TEDDY_COLLIDER, type DollCollider } from './collider';
import { generateCollectionVariants } from './dolls';
import { DEFAULT_DOLL_FIT, normalizeDollFit, type DollFit } from './fit';
import { clearExpiredCabinetLocks } from './lock';
import { detectModelFile, saveUploadedModel } from './models';
import {
  DEFAULT_CABINET_ACCENT_COLOR,
  DEFAULT_CABINET_BODY_COLOR,
  normalizeHexColor,
  requireHexColor,
} from './theme';
import type { AdminCabinetRow, AdminCollectionRow } from './types';

type AdminDb = Prisma.TransactionClient;

function requireName(value: string, label: string): string {
  const name = value.trim();
  if (!name) throw new Error(`${label} is required`);
  if (name.length > CLAW_NAME_MAX_LENGTH) {
    throw new Error(`${label} must be at most ${CLAW_NAME_MAX_LENGTH} characters`);
  }
  return name;
}

function requirePlayCost(value: number): number {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error('Play cost must be at least 1');
  }
  return value;
}

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return slug || 'doll';
}

async function uniqueSlug(db: AdminDb, base: string): Promise<string> {
  let slug = base;
  let suffix = 2;
  while (await db.dollCollection.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  return slug;
}

async function createVariantsForCollection(db: AdminDb, collectionId: string, keepLegacyIds: boolean) {
  const variants = generateCollectionVariants(collectionId, { keepLegacyIds });
  await db.dollVariant.createMany({
    data: variants.map((variant, sortOrder) => ({
      id: variant.id,
      collectionId,
      variantKey: keepLegacyIds ? variant.id : variant.id.split('__')[1] ?? variant.id,
      nameEn: variant.nameEn,
      nameTh: variant.nameTh,
      rarity: variant.rarity,
      spawnWeight: variant.spawnWeight,
      color: variant.color,
      metalness: variant.metalness,
      roughness: variant.roughness,
      emissive: variant.emissive ?? null,
      emissiveIntensity: variant.emissiveIntensity ?? null,
      sortOrder,
    })),
  });
}

export async function listAdminCollections(db: AdminDb): Promise<AdminCollectionRow[]> {
  const collections = await db.dollCollection.findMany({
    where: { archived: false },
    include: {
      variants: { orderBy: { sortOrder: 'asc' }, take: 1 },
      _count: { select: { cabinets: true, variants: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  const rows: AdminCollectionRow[] = [];
  for (const collection of collections) {
    const variantIds = (
      await db.dollVariant.findMany({
        where: { collectionId: collection.id },
        select: { id: true },
      })
    ).map((variant) => variant.id);

    const catchCount = variantIds.length
      ? await db.dollCatch.count({ where: { dollId: { in: variantIds } } })
      : 0;

    const preview = collection.variants[0];
    rows.push({
      id: collection.id,
      nameEn: collection.nameEn,
      nameTh: collection.nameTh,
      modelKind: collection.modelKind,
      modelExt: collection.modelExt,
      modelBytes: collection.modelBytes,
      archived: collection.archived,
      catchCount,
      cabinetCount: collection._count.cabinets,
      variantCount: collection._count.variants,
      collection: toCollectionModel(collection),
      fit: toCollectionModel(collection).fit,
      previewDoll: preview
        ? {
            id: preview.id,
            nameEn: preview.nameEn,
            nameTh: preview.nameTh,
            rarity: preview.rarity === 'RARE' || preview.rarity === 'SUPER_RARE' ? preview.rarity : 'COMMON',
            spawnWeight: preview.spawnWeight,
            color: preview.color,
            metalness: preview.metalness,
            roughness: preview.roughness,
            emissive: preview.emissive ?? undefined,
            emissiveIntensity: preview.emissiveIntensity ?? undefined,
          }
        : {
            id: 'preview',
            nameEn: collection.nameEn,
            nameTh: collection.nameTh,
            rarity: 'COMMON',
            spawnWeight: 1,
            color: '#ffb3c6',
            metalness: 0.05,
            roughness: 0.72,
          },
    });
  }
  return rows;
}

export async function listAdminCabinets(db: AdminDb, now: Date = new Date()): Promise<AdminCabinetRow[]> {
  await clearExpiredCabinetLocks(db, now);
  const cabinets = await db.clawCabinet.findMany({
    where: { archived: false },
    include: {
      collection: true,
      lock: { include: { user: { select: { name: true } } } },
      _count: { select: { plays: true } },
    },
    orderBy: [{ displayOrder: 'asc' }, { nameEn: 'asc' }],
  });

  const rows: AdminCabinetRow[] = [];
  for (const cabinet of cabinets) {
    const state = await ensureCabinetReady(db, cabinet.id);
    const remainingCount = state.remainingCount;
    const catchCount = await db.dollCatch.count({
      where: { play: { cabinetId: cabinet.id } },
    });
    const lock = cabinet.lock && cabinet.lock.expiresAt.getTime() > now.getTime() ? cabinet.lock : null;
    rows.push({
      id: cabinet.id,
      nameEn: cabinet.nameEn,
      nameTh: cabinet.nameTh,
      collectionId: cabinet.collectionId,
      collectionNameEn: cabinet.collection.nameEn,
      collectionNameTh: cabinet.collection.nameTh,
      playCost: cabinet.playCost,
      isOpen: cabinet.isOpen,
      displayOrder: cabinet.displayOrder,
      archived: cabinet.archived,
      remainingCount,
      playCount: cabinet._count.plays,
      catchCount,
      hasModel: collectionHasPlayableModel(cabinet.collection) && !cabinet.collection.archived,
      bodyColor: normalizeHexColor(cabinet.bodyColor, DEFAULT_CABINET_BODY_COLOR),
      accentColor: normalizeHexColor(cabinet.accentColor, DEFAULT_CABINET_ACCENT_COLOR),
      occupiedByName: lock?.user.name ?? null,
    });
  }
  return rows;
}

export async function createCollectionFromUpload(
  db: AdminDb,
  input: {
    nameEn: string;
    nameTh: string;
    filename: string;
    bytes: Buffer;
    collider?: Partial<DollCollider> | null;
    fit?: Partial<DollFit> | null;
    createdById: string;
  },
) {
  const nameEn = requireName(input.nameEn, 'English name');
  const nameTh = requireName(input.nameTh, 'Thai name');
  const detected = detectModelFile(input.filename, input.bytes);
  const id = crypto.randomUUID();
  const slug = await uniqueSlug(db, slugify(nameEn));
  const collider = normalizeCollider(input.collider, false);
  const fit = normalizeDollFit(input.fit ?? DEFAULT_DOLL_FIT);

  saveUploadedModel(id, detected.ext, input.bytes);

  const collection = await db.dollCollection.create({
    data: {
      id,
      slug,
      nameEn,
      nameTh,
      modelKind: CLAW_MODEL_KIND_UPLOAD,
      modelExt: detected.ext,
      modelBytes: input.bytes.length,
      colliderJson: JSON.stringify(collider),
      sizeScale: fit.sizeScale,
      rotX: fit.rotX,
      rotY: fit.rotY,
      rotZ: fit.rotZ,
      createdById: input.createdById,
    },
  });

  await createVariantsForCollection(db, collection.id, false);
  return collection;
}

export async function renameCollection(
  db: AdminDb,
  collectionId: string,
  nameEn: string,
  nameTh: string,
) {
  const collection = await db.dollCollection.findUnique({ where: { id: collectionId } });
  if (!collection || collection.archived) throw new Error('Collection not found');

  return db.dollCollection.update({
    where: { id: collectionId },
    data: {
      nameEn: requireName(nameEn, 'English name'),
      nameTh: requireName(nameTh, 'Thai name'),
    },
  });
}

export async function replaceCollectionModel(
  db: AdminDb,
  collectionId: string,
  filename: string,
  bytes: Buffer,
  collider?: Partial<DollCollider> | null,
  fit?: Partial<DollFit> | null,
) {
  const collection = await db.dollCollection.findUnique({ where: { id: collectionId } });
  if (!collection || collection.archived) throw new Error('Collection not found');
  if (collection.id === TEDDY_COLLECTION_ID) {
    throw new Error('The built-in teddy model cannot be replaced');
  }

  const detected = detectModelFile(filename, bytes);
  saveUploadedModel(collectionId, detected.ext, bytes);
  const nextCollider = normalizeCollider(collider, false);
  const nextFit = normalizeDollFit(fit ?? DEFAULT_DOLL_FIT);

  return db.dollCollection.update({
    where: { id: collectionId },
    data: {
      modelKind: CLAW_MODEL_KIND_UPLOAD,
      modelExt: detected.ext,
      modelBytes: bytes.length,
      colliderJson: JSON.stringify(nextCollider),
      sizeScale: nextFit.sizeScale,
      rotX: nextFit.rotX,
      rotY: nextFit.rotY,
      rotZ: nextFit.rotZ,
    },
  });
}

export async function updateCollectionFit(
  db: AdminDb,
  collectionId: string,
  input: Partial<DollFit> & { collider?: Partial<DollCollider> | null },
) {
  const collection = await db.dollCollection.findUnique({ where: { id: collectionId } });
  if (!collection || collection.archived) throw new Error('Collection not found');
  if (collection.id === TEDDY_COLLECTION_ID) {
    throw new Error('The built-in teddy model cannot be replaced');
  }

  const fit = normalizeDollFit(input);
  const collider = input.collider ? normalizeCollider(input.collider, false) : undefined;

  return db.dollCollection.update({
    where: { id: collectionId },
    data: {
      sizeScale: fit.sizeScale,
      rotX: fit.rotX,
      rotY: fit.rotY,
      rotZ: fit.rotZ,
      ...(collider ? { colliderJson: JSON.stringify(collider) } : {}),
    },
  });
}

export async function archiveCollection(db: AdminDb, collectionId: string) {
  if (collectionId === TEDDY_COLLECTION_ID) {
    throw new Error('The built-in teddy collection cannot be archived');
  }
  const collection = await db.dollCollection.findUnique({
    where: { id: collectionId },
    include: { cabinets: { where: { archived: false } } },
  });
  if (!collection || collection.archived) throw new Error('Collection not found');
  if (collection.cabinets.some((cabinet) => cabinet.isOpen)) {
    throw new Error('Close cabinets that use this collection first');
  }

  await db.clawCabinet.updateMany({
    where: { collectionId, archived: false },
    data: { archived: true, isOpen: false },
  });

  return db.dollCollection.update({
    where: { id: collectionId },
    data: { archived: true },
  });
}

export async function createCabinet(
  db: AdminDb,
  input: {
    nameEn: string;
    nameTh: string;
    collectionId: string;
    playCost: number;
    isOpen: boolean;
    displayOrder?: number;
    bodyColor?: string;
    accentColor?: string;
  },
) {
  const collection = await db.dollCollection.findUnique({ where: { id: input.collectionId } });
  if (!collection || collection.archived) throw new Error('Collection not found');

  const variants = await loadCollectionVariants(db, collection.id);
  if (variants.length === 0) throw new Error('Collection has no doll variants');

  const isOpen = Boolean(input.isOpen);
  if (isOpen && !collectionHasPlayableModel(collection)) {
    throw new Error('Cabinet cannot open without a model');
  }

  const now = new Date();
  const cabinet = await db.clawCabinet.create({
    data: {
      id: crypto.randomUUID(),
      cycleId: 'pending',
      resetAt: now,
      resetsAt: now,
      nameEn: requireName(input.nameEn, 'English name'),
      nameTh: requireName(input.nameTh, 'Thai name'),
      collectionId: collection.id,
      playCost: requirePlayCost(input.playCost),
      isOpen,
      displayOrder: Number.isInteger(input.displayOrder) ? input.displayOrder! : 0,
      bodyColor: input.bodyColor
        ? requireHexColor(input.bodyColor, 'Cabinet color')
        : DEFAULT_CABINET_BODY_COLOR,
      accentColor: input.accentColor
        ? requireHexColor(input.accentColor, 'Accent color')
        : DEFAULT_CABINET_ACCENT_COLOR,
    },
  });

  await refillCabinet(db, cabinet.id, now, Math.random);
  return cabinet;
}

export async function updateCabinet(
  db: AdminDb,
  cabinetId: string,
  input: {
    nameEn: string;
    nameTh: string;
    collectionId: string;
    playCost: number;
    isOpen: boolean;
    displayOrder?: number;
    bodyColor?: string;
    accentColor?: string;
  },
) {
  const cabinet = await db.clawCabinet.findUnique({
    where: { id: cabinetId },
    include: { collection: true },
  });
  if (!cabinet || cabinet.archived) throw new Error('Cabinet not found');

  const collection = await db.dollCollection.findUnique({ where: { id: input.collectionId } });
  if (!collection || collection.archived) throw new Error('Collection not found');

  const isOpen = Boolean(input.isOpen);
  if (isOpen && !collectionHasPlayableModel(collection)) {
    throw new Error('Cabinet cannot open without a model');
  }

  const collectionChanged = cabinet.collectionId !== collection.id;
  const updated = await db.clawCabinet.update({
    where: { id: cabinetId },
    data: {
      nameEn: requireName(input.nameEn, 'English name'),
      nameTh: requireName(input.nameTh, 'Thai name'),
      collectionId: collection.id,
      playCost: requirePlayCost(input.playCost),
      isOpen,
      displayOrder: Number.isInteger(input.displayOrder) ? input.displayOrder! : cabinet.displayOrder,
      bodyColor: input.bodyColor
        ? requireHexColor(input.bodyColor, 'Cabinet color')
        : cabinet.bodyColor,
      accentColor: input.accentColor
        ? requireHexColor(input.accentColor, 'Accent color')
        : cabinet.accentColor,
    },
  });

  // Collection changes refill immediately so the cabinet never mixes two doll sets.
  // Price, name, and open/closed changes apply immediately without touching remaining dolls.
  if (collectionChanged) {
    await refillCabinet(db, cabinetId, new Date(), Math.random);
  }

  return updated;
}

export async function archiveCabinet(db: AdminDb, cabinetId: string) {
  const cabinet = await db.clawCabinet.findUnique({
    where: { id: cabinetId },
    include: { _count: { select: { plays: true } } },
  });
  if (!cabinet || cabinet.archived) throw new Error('Cabinet not found');

  if (cabinet._count.plays === 0 && cabinet.id !== 'family') {
    await db.clawCabinetSlot.deleteMany({ where: { cabinetId } });
    await db.clawCabinet.delete({ where: { id: cabinetId } });
    return { archived: false, deleted: true };
  }

  await db.clawCabinet.update({
    where: { id: cabinetId },
    data: { archived: true, isOpen: false },
  });
  return { archived: true, deleted: false };
}

export function builtinTeddyColliderJson(): string {
  return JSON.stringify(TEDDY_COLLIDER);
}
