import { TOY_LAYOUT } from '../../../lib/claw/constants';
import { CABINET, CHUTE_TARGET } from '../game/config';

export type FloorCollider = {
  id: string;
  position: [number, number, number];
  args: [number, number, number];
};

export function chuteHoleBounds() {
  const half = CABINET.holeSize / 2;
  return {
    minX: CHUTE_TARGET.x - half,
    maxX: CHUTE_TARGET.x + half,
    minZ: CHUTE_TARGET.z - half,
    maxZ: CHUTE_TARGET.z + half,
  };
}

export function isInsideChuteHole(x: number, z: number): boolean {
  const hole = chuteHoleBounds();
  return x > hole.minX && x < hole.maxX && z > hole.minZ && z < hole.maxZ;
}

function floorPiece(
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): FloorCollider | null {
  const width = maxX - minX;
  const depth = maxZ - minZ;
  if (width <= 0.01 || depth <= 0.01) return null;

  return {
    id,
    position: [(minX + maxX) / 2, CABINET.baseCenterY, (minZ + maxZ) / 2],
    args: [width, CABINET.baseHeight, depth],
  };
}

export function cabinetFloorColliders(): FloorCollider[] {
  const halfWidth = CABINET.width / 2;
  const halfDepth = CABINET.depth / 2;
  const hole = chuteHoleBounds();

  return [
    floorPiece('back', -halfWidth, halfWidth, -halfDepth, hole.minZ),
    floorPiece('front', -halfWidth, halfWidth, hole.maxZ, halfDepth),
    floorPiece('left', -halfWidth, hole.minX, hole.minZ, hole.maxZ),
    floorPiece('right', hole.maxX, halfWidth, hole.minZ, hole.maxZ),
  ].filter((piece): piece is FloorCollider => piece != null);
}

export function toyStartsOutsideChuteHole(): boolean {
  return TOY_LAYOUT.every(([x, , z]) => !isInsideChuteHole(x, z));
}
