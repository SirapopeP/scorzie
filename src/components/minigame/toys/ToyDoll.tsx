'use client';

import { useBox } from '@react-three/cannon';
import { useCallback, useState } from 'react';
import type { DollCollider } from '@/lib/claw/collider';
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

function colliderArgsFor(collection: ClawCollectionModel, measured?: DollCollider | null): [number, number, number] {
  if (collection.builtin) return [0.8, 0.8, 0.8];
  const collider = measured ?? collection.collider;
  if (collider.shape === 'box') {
    return [collider.args[0] ?? 0.8, collider.args[1] ?? 0.8, collider.args[2] ?? 0.8];
  }
  const diameter = (collider.args[0] ?? 0.4) * 2;
  return [diameter, diameter, diameter];
}

function sameArgs(left: [number, number, number], right: [number, number, number]): boolean {
  return left[0] === right[0] && left[1] === right[1] && left[2] === right[2];
}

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
  const [measured, setMeasured] = useState<DollCollider | null>(null);
  const colliderArgs = colliderArgsFor(collection, measured);

  const onCollider = useCallback((collider: DollCollider) => {
    setMeasured((current) => {
      const nextArgs = colliderArgsFor(collection, collider);
      const currentArgs = colliderArgsFor(collection, current);
      return sameArgs(nextArgs, currentArgs) ? current : collider;
    });
  }, [collection]);

  return (
    <ToyBody
      key={colliderArgs.join('x')}
      id={id}
      position={position}
      rotation={rotation}
      doll={doll}
      collection={collection}
      colliderArgs={colliderArgs}
      onCollider={onCollider}
    />
  );
}

function ToyBody({
  id,
  position,
  rotation,
  doll,
  collection,
  colliderArgs,
  onCollider,
}: {
  id: number;
  position: [number, number, number];
  rotation: [number, number, number];
  doll: DollDefinition;
  collection: ClawCollectionModel;
  colliderArgs: [number, number, number];
  onCollider: (collider: DollCollider) => void;
}) {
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
      <DollModel collection={collection} doll={doll} onCollider={onCollider} />
    </group>
  );
}
