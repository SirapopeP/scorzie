import { Box3, Euler, Vector3, type Object3D } from 'three';
import { colliderFromOrientedBounds, TEDDY_COLLIDER, type DollCollider } from '@/lib/claw/collider';
import { autoFitScale, orientationEuler, type DollFit } from '@/lib/claw/fit';

export function measureAndNormalize(
  root: Object3D,
  builtinTeddy: boolean,
  stored?: DollCollider,
  fit?: DollFit,
): { scale: number; offset: [number, number, number]; collider: DollCollider } {
  if (builtinTeddy) {
    return {
      scale: TEDDY_COLLIDER.visualScale,
      offset: TEDDY_COLLIDER.visualOffset,
      collider: TEDDY_COLLIDER,
    };
  }

  // Measure a detached clone so a parent group already in the scene cannot shift the bounds.
  const probe = root.clone(true);
  probe.scale.set(1, 1, 1);
  probe.position.set(0, 0, 0);
  if (fit) {
    const [x, y, z] = orientationEuler(fit);
    probe.rotation.copy(new Euler(x, y, z));
  } else {
    probe.rotation.set(0, 0, 0);
  }
  probe.updateMatrixWorld(true);

  const box = new Box3().setFromObject(probe);
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  const scale = autoFitScale(size, fit?.sizeScale ?? 1);
  const collider = colliderFromOrientedBounds(size, fit?.sizeScale ?? 1);
  const halfHeight = collider.shape === 'box' ? (collider.args[1] ?? 0.8) / 2 : (collider.args[0] ?? 0.4);
  const offset: [number, number, number] = [
    -center.x * scale,
    -box.min.y * scale - halfHeight,
    -center.z * scale,
  ];

  return {
    scale,
    offset,
    collider: fit ? collider : (stored ?? collider),
  };
}
