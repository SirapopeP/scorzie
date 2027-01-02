export const DOLL_SIZE_SCALE_MIN = 0.5;
export const DOLL_SIZE_SCALE_MAX = 1.5;
export const DOLL_SIZE_SCALE_DEFAULT = 1;

/** World-space teddy size after TEDDY visualScale 0.035, Y-up, face toward +Z. */
export const TEDDY_WORLD_SIZE = {
  x: 1.3672051280736925,
  y: 1.46786475061856,
  z: 1.1816665537473734,
} as const;

export const TEDDY_WORLD_GEOM_MEAN = Math.cbrt(
  TEDDY_WORLD_SIZE.x * TEDDY_WORLD_SIZE.y * TEDDY_WORLD_SIZE.z,
);

export const TEDDY_WORLD_MAX = Math.max(TEDDY_WORLD_SIZE.x, TEDDY_WORLD_SIZE.y, TEDDY_WORLD_SIZE.z);

export type DollOrientation = {
  rotX: number;
  rotY: number;
  rotZ: number;
};

export type DollFit = DollOrientation & {
  sizeScale: number;
};

export const DEFAULT_DOLL_FIT: DollFit = {
  sizeScale: DOLL_SIZE_SCALE_DEFAULT,
  rotX: 0,
  rotY: 0,
  rotZ: 0,
};

export function clampSizeScale(value: unknown): number {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : DOLL_SIZE_SCALE_DEFAULT;
  return Math.min(DOLL_SIZE_SCALE_MAX, Math.max(DOLL_SIZE_SCALE_MIN, numeric));
}

export function snapQuarterTurn(value: unknown): number {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  const wrapped = ((Math.round(numeric / 90) * 90) % 360 + 360) % 360;
  return wrapped;
}

export function normalizeDollFit(input?: Partial<DollFit> | null): DollFit {
  return {
    sizeScale: clampSizeScale(input?.sizeScale),
    rotX: snapQuarterTurn(input?.rotX),
    rotY: snapQuarterTurn(input?.rotY),
    rotZ: snapQuarterTurn(input?.rotZ),
  };
}

export function degreesToRadians(degrees: number): number {
  return (snapQuarterTurn(degrees) * Math.PI) / 180;
}

export function orientationEuler(fit: DollOrientation): [number, number, number] {
  return [degreesToRadians(fit.rotX), degreesToRadians(fit.rotY), degreesToRadians(fit.rotZ)];
}

export function geomMeanSize(size: { x: number; y: number; z: number }): number {
  return Math.cbrt(Math.max(size.x, 1e-6) * Math.max(size.y, 1e-6) * Math.max(size.z, 1e-6));
}

export function autoFitScale(orientedSize: { x: number; y: number; z: number }, sizeScale = 1): number {
  const geomScale = TEDDY_WORLD_GEOM_MEAN / geomMeanSize(orientedSize);
  const maxDim = Math.max(orientedSize.x, orientedSize.y, orientedSize.z, 1e-6);
  const cabinetCap = TEDDY_WORLD_MAX / maxDim;
  return Math.min(geomScale, cabinetCap) * clampSizeScale(sizeScale);
}

export function nextQuarterTurn(current: number, delta: 90 | -90): number {
  return snapQuarterTurn(current + delta);
}
