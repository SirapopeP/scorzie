'use client';

import { useBox } from '@react-three/cannon';
import type { DollDefinition } from '@/lib/claw/dolls';
import type { ClawCollectionModel } from '@/lib/claw/types';
import { COLLISION_GROUP } from '../game/config';
import DollModel from './DollModel';

const TOY_PHYSICS = {
  mass: 1,
  material: { friction: 10, restitution: 0 },
  linearDamping: 0.6,
  angularDamping: 0.8,
};

export default function ToyDoll({
  id,
  position,
  rotation = [0, 0, 0],
  doll,
  collection,
}: {
  id: number;
  position: [number, number, number];
  rotation?: [number, number, number];
  doll: DollDefinition;
  collection: ClawCollectionModel;
}) {
  const colliderArgs =
    collection.collider.shape === 'box'
      ? (collection.collider.args as [number, number, number])
      : ([0.8, 0.8, 0.8] as [number, number, number]);

  const [ref] = useBox(() => ({
    ...TOY_PHYSICS,
    args: colliderArgs,
    position,
    rotation,
    collisionFilterGroup: COLLISION_GROUP.TOY,
    userData: { id },
  }));

  return (
    <group ref={ref}>
      <mesh visible={false}>
        <boxGeometry args={colliderArgs} />
        <meshBasicMaterial wireframe color="green" />
      </mesh>
      <DollModel collection={collection} doll={doll} />
    </group>
  );
}
