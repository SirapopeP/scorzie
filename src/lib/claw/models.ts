import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import {
  CLAW_MODEL_KIND_BUILTIN,
  CLAW_MODEL_MAX_BYTES,
  TEDDY_COLLECTION_ID,
  TEDDY_MODEL_URL,
} from './constants';

export type DetectedModel = {
  ext: 'glb' | 'fbx';
  contentType: string;
};

function sqlitePathFromUrl(connectionString: string): string {
  return connectionString.replace(/^file:/, '');
}

export function getPersistentDataDir(): string {
  if (process.env.DATA_DIR) {
    return resolve(process.env.DATA_DIR);
  }

  const databaseUrl = process.env.DATABASE_URL || 'file:./dev.db';
  const dbPath = resolve(sqlitePathFromUrl(databaseUrl));
  const dbDir = dirname(dbPath);

  if (dbDir === '/app/data' || dbPath.startsWith('/app/data/')) {
    return '/app/data';
  }

  return resolve(process.cwd(), 'data');
}

export function getModelsDir(): string {
  return join(getPersistentDataDir(), 'models');
}

export function uploadedModelPath(collectionId: string, ext: string): string {
  return join(getModelsDir(), `${collectionId}.${ext}`);
}

export function collectionModelUrl(collection: {
  id: string;
  modelKind: string;
  modelExt: string | null;
  updatedAt: Date;
}): string {
  if (collection.modelKind === CLAW_MODEL_KIND_BUILTIN || collection.id === TEDDY_COLLECTION_ID) {
    return TEDDY_MODEL_URL;
  }
  const version = collection.updatedAt.getTime();
  return `/api/minigame/models/${collection.id}?v=${version}`;
}

function startsWithBytes(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false;
  return bytes.every((value, index) => buffer[index] === value);
}

function looksLikeAsciiFbx(buffer: Buffer): boolean {
  const head = buffer.subarray(0, Math.min(buffer.length, 256)).toString('utf8');
  return head.includes('FBX') || head.startsWith('; FBX') || head.startsWith(';');
}

export function detectModelFile(filename: string, bytes: Buffer): DetectedModel {
  if (bytes.length === 0) {
    throw new Error('Model file is empty');
  }
  if (bytes.length > CLAW_MODEL_MAX_BYTES) {
    throw new Error('Model file must be 5 MB or smaller');
  }

  const ext = extname(filename).toLowerCase();
  const isGlbMagic = startsWithBytes(bytes, [0x67, 0x6c, 0x54, 0x46]); // glTF
  const isFbxBinary = bytes.subarray(0, 18).toString('utf8') === 'Kaydara FBX Binary';
  const isFbxAscii = looksLikeAsciiFbx(bytes);

  if (ext === '.glb' || isGlbMagic) {
    if (!isGlbMagic) {
      throw new Error('File is not a valid GLB model');
    }
    return { ext: 'glb', contentType: 'model/gltf-binary' };
  }

  if (ext === '.fbx' || isFbxBinary || isFbxAscii) {
    if (!isFbxBinary && !isFbxAscii) {
      throw new Error('File is not a valid FBX model');
    }
    return { ext: 'fbx', contentType: 'application/octet-stream' };
  }

  throw new Error('Model must be a .glb or .fbx file');
}

export function saveUploadedModel(collectionId: string, ext: 'glb' | 'fbx', bytes: Buffer): string {
  mkdirSync(getModelsDir(), { recursive: true });
  const filePath = uploadedModelPath(collectionId, ext);
  writeFileSync(filePath, bytes);
  return filePath;
}

export function readUploadedModel(collectionId: string, ext: string): { bytes: Buffer; size: number } | null {
  const filePath = uploadedModelPath(collectionId, ext);
  if (!existsSync(filePath)) return null;
  const stats = statSync(filePath);
  return { bytes: readFileSync(filePath), size: stats.size };
}

export function uploadedModelExists(collectionId: string, ext: string | null): boolean {
  if (!ext) return false;
  return existsSync(uploadedModelPath(collectionId, ext));
}
