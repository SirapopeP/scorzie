'use client';

import { useBox, useSpring } from '@react-three/cannon';
import { useRef } from 'react';
import type { Mesh } from 'three';
import { CLAW_ANCHOR_Y, COLLISION_GROUP, STRING_MIN_LENGTH } from '../game/config';
import ClawProng from './ClawProng';
import { PRONGS } from './prongs';
import { useClawRig } from './useClawRig';

type MuscleApi = {
  setRestLength: (value: number) => void;
  setStiffness: (value: number) => void;
  setDamping: (value: number) => void;
};

export default function Claw() {
  const [anchorRef, anchorApi] = useBox(() => ({
    type: 'Kinematic',
    mass: 0,
    position: [0, CLAW_ANCHOR_Y, 0],
    args: [0.2, 0.2, 0.2],
    collisionFilterGroup: COLLISION_GROUP.NONE,
  }));

  const [baseRef, baseApi] = useBox(() => ({
    mass: 5,
    position: [0, 8.5, 0],
    args: [0.6, 0.4, 0.6],
    collisionFilterGroup: COLLISION_GROUP.CLAW_BASE,
    collisionFilterMask: COLLISION_GROUP.TOY,
    linearDamping: 0.9,
    angularDamping: 0.9,
    fixedRotation: true,
  }));

  const [, , springApi] = useSpring(anchorRef, baseRef, {
    restLength: STRING_MIN_LENGTH,
    stiffness: 150,
    damping: 5,
    localAnchorA: [0, 0, 0],
    localAnchorB: [0, 0.2, 0],
  });

  const stringRef = useRef<Mesh>(null);
  const southMuscle = useRef<MuscleApi | null>(null);
  const northwestMuscle = useRef<MuscleApi | null>(null);
  const northeastMuscle = useRef<MuscleApi | null>(null);
  const muscleRefs = [southMuscle, northwestMuscle, northeastMuscle];

  useClawRig({ anchorApi, baseApi, springApi, muscleRefs, stringRef });

  return (
    <group>
      <mesh ref={anchorRef} visible={false}>
        <boxGeometry args={[0.2, 0.2, 0.2]} />
        <meshBasicMaterial color="red" />
      </mesh>

      <mesh ref={stringRef} scale={[1, STRING_MIN_LENGTH, 1]}>
        <cylinderGeometry args={[0.02, 0.02, 1]} />
        <meshStandardMaterial color="#fff" />
      </mesh>

      <mesh ref={baseRef} castShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.4, 16]} />
        <meshStandardMaterial color="#4f46e5" metalness={0.8} roughness={0.2} />
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.31, 0.31, 0.05, 16]} />
          <meshBasicMaterial color="#00ffff" />
        </mesh>
      </mesh>

      {PRONGS.map((spec, index) => (
        <ClawProng
          key={spec.id}
          spec={spec}
          baseRef={baseRef}
          muscleRef={muscleRefs[index]!}
        />
      ))}
    </group>
  );
}
