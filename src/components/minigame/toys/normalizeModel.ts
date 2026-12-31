import { Box3, Vector3, type Object3D } from 'three';
import { colliderFromBounds, TEDDY_COLLIDER, type DollCollider } from '@/lib/claw/collider';

const TARGET_DOLL_SIZE = 0.85;

export function measureAndNormalize(
  root: Object3D,
  builtinTeddy: boolean,
  stored?: DollCollider,
): { scale: number; offset: [number, number, number]; collider: DollCollider } {
  if (builtinTeddy) {
    return {
      scale: TEDDY_COLLIDER.visualScale,
      offset: TEDDY_COLLIDER.visualOffset,
      collider: TEDDY_COLLIDER,
    };
  }

  const box = new Box3().setFromObject(root);
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
  const scale = stored?.visualScale && stored.visualScale !== 1 ? stored.visualScale : TARGET_DOLL_SIZE / maxDim;
  const offset: [number, number, number] = [
    -center.x * scale,
    -center.y * scale - size.y * scale * 0.15,
    -center.z * scale,
  ];

  return {
    scale,
    offset,
    collider: stored ?? colliderFromBounds(size),
  };
}
