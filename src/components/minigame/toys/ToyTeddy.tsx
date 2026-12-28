'use client';

import { useBox } from '@react-three/cannon';
import { useFBX } from '@react-three/drei';
import { useMemo } from 'react';
import type { Mesh, MeshStandardMaterial, Object3D } from 'three';
import type { DollDefinition } from '@/lib/claw/dolls';
import { COLLISION_GROUP, TEDDY_MODEL_URL } from '../game/config';

useFBX.preload(TEDDY_MODEL_URL);

const TEDDY_BODY = {
  mass: 1,
  args: [0.8, 0.8, 0.8] as [number, number, number],
  material: { friction: 10, restitution: 0 },
  linearDamping: 0.6,
  angularDamping: 0.8,
};

function applyDollMaterial(root: Object3D, doll: DollDefinition) {
  root.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const material = (mesh.material as MeshStandardMaterial).clone();
    material.color.set(doll.color);
    material.metalness = doll.metalness;
    material.roughness = doll.roughness;
    if (doll.emissive) {
      material.emissive.set(doll.emissive);
      material.emissiveIntensity = doll.emissiveIntensity ?? 0.2;
    }
    mesh.material = material;
  });
}

export default function ToyTeddy({
  id,
  position,
  rotation = [0, 0, 0],
  doll,
}: {
  id: number;
  position: [number, number, number];
  rotation?: [number, number, number];
  doll: DollDefinition;
}) {
  const model = useFBX(TEDDY_MODEL_URL);
  const cloned = useMemo(() => {
    const copy = model.clone();
    applyDollMaterial(copy, doll);
    return copy;
  }, [model, doll]);

  const [ref] = useBox(() => ({
    ...TEDDY_BODY,
    position,
    rotation,
    collisionFilterGroup: COLLISION_GROUP.TOY,
    userData: { id },
  }));

  return (
    <group ref={ref}>
      <mesh visible={false}>
        <boxGeometry args={TEDDY_BODY.args} />
        <meshBasicMaterial wireframe color="green" />
      </mesh>
      <primitive object={cloned} scale={[0.035, 0.035, 0.035]} position={[0, -0.4, 0]} />
    </group>
  );
}
