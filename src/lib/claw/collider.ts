export type DollCollider = {
  shape: 'box' | 'sphere';
  args: [number, number, number] | [number];
  visualScale: number;
  visualOffset: [number, number, number];
  builtinTeddy?: boolean;
};

export const TEDDY_COLLIDER: DollCollider = {
  shape: 'box',
  args: [0.8, 0.8, 0.8],
  visualScale: 0.035,
  visualOffset: [0, -0.4, 0],
  builtinTeddy: true,
};

export const DEFAULT_UPLOAD_COLLIDER: DollCollider = {
  shape: 'box',
  args: [0.8, 0.8, 0.8],
  visualScale: 1,
  visualOffset: [0, -0.4, 0],
};

const MIN_COLLIDER = 0.35;
const MAX_COLLIDER = 1.2;
const TARGET_DOLL_SIZE = 0.85;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function parseColliderJson(raw: string | null | undefined, builtinTeddy: boolean): DollCollider {
  if (builtinTeddy) return TEDDY_COLLIDER;
  if (!raw) return DEFAULT_UPLOAD_COLLIDER;

  try {
    const parsed = JSON.parse(raw) as Partial<DollCollider>;
    return normalizeCollider(parsed, false);
  } catch {
    return DEFAULT_UPLOAD_COLLIDER;
  }
}

export function normalizeCollider(
  input: Partial<DollCollider> | null | undefined,
  builtinTeddy: boolean,
): DollCollider {
  if (builtinTeddy) return TEDDY_COLLIDER;

  const visualScale = clamp(asFiniteNumber(input?.visualScale, 1), 0.0001, 100);
  const offset = Array.isArray(input?.visualOffset) ? input.visualOffset : DEFAULT_UPLOAD_COLLIDER.visualOffset;
  const visualOffset: [number, number, number] = [
    asFiniteNumber(offset[0], 0),
    asFiniteNumber(offset[1], -0.4),
    asFiniteNumber(offset[2], 0),
  ];

  if (input?.shape === 'sphere') {
    const radius = clamp(asFiniteNumber(Array.isArray(input.args) ? input.args[0] : 0.4, 0.4), MIN_COLLIDER / 2, MAX_COLLIDER / 2);
    return { shape: 'sphere', args: [radius], visualScale, visualOffset };
  }

  const args = Array.isArray(input?.args) ? input.args : DEFAULT_UPLOAD_COLLIDER.args;
  return {
    shape: 'box',
    args: [
      clamp(asFiniteNumber(args[0], 0.8), MIN_COLLIDER, MAX_COLLIDER),
      clamp(asFiniteNumber(args[1], 0.8), MIN_COLLIDER, MAX_COLLIDER),
      clamp(asFiniteNumber(args[2], 0.8), MIN_COLLIDER, MAX_COLLIDER),
    ],
    visualScale,
    visualOffset,
  };
}

export function colliderFromBounds(size: { x: number; y: number; z: number }): DollCollider {
  const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
  const visualScale = TARGET_DOLL_SIZE / maxDim;
  return normalizeCollider(
    {
      shape: 'box',
      args: [
        clamp(size.x * visualScale, MIN_COLLIDER, MAX_COLLIDER),
        clamp(size.y * visualScale, MIN_COLLIDER, MAX_COLLIDER),
        clamp(size.z * visualScale, MIN_COLLIDER, MAX_COLLIDER),
      ],
      visualScale,
      visualOffset: [0, -0.4, 0],
    },
    false,
  );
}
