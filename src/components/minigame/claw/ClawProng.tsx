'use client';

import { useCompoundBody, useHingeConstraint, useSpring } from '@react-three/cannon';
import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { Group, Object3D } from 'three';



import ClawLeg from './ClawLeg';
import { PRONG_BODY, PRONG_HOOK, PRONG_MUSCLE, type PRONGS } from './prongs';

type MuscleApi = {
  setRestLength: (value: number) => void;
  setStiffness: (value: number) => void;
  setDamping: (value: number) => void;
};

export default function ClawProng({
  spec,
  baseRef,
  muscleRef,
}: {
  spec: (typeof PRONGS)[number];
  baseRef: RefObject<Object3D | null>;
  muscleRef: RefObject<MuscleApi | null>;
}) {
  const bodyRef = useRef<Group>(null);
  const [prongRef] = useCompoundBody(() => ({
    ...PRONG_BODY,
    position: spec.position,
    rotation: spec.rotation,
  }), bodyRef);

  useHingeConstraint(baseRef, prongRef, {
    pivotA: spec.pivotA,
    pivotB: [0, 0.5, 0],
    axisA: spec.axisA,
    axisB: [1, 0, 0],
    collideConnected: false,
  });

  const [, , muscleApi] = useSpring(baseRef, prongRef, {
    ...PRONG_MUSCLE,
    localAnchorA: spec.localAnchorA,
  });

  useLayoutEffect(() => {
    muscleRef.current = muscleApi;
    return () => {
      muscleRef.current = null;
    };
  }, [muscleApi, muscleRef]);

  return (
    <group ref={prongRef}>
      <mesh position={PRONG_HOOK.shaftPosition} visible={false}>
        <boxGeometry args={PRONG_HOOK.shaftArgs} />
        <meshStandardMaterial wireframe color="red" />
      </mesh>
      <mesh position={PRONG_HOOK.hookPosition} rotation={[PRONG_HOOK.angle, 0, 0]} visible={false}>
        <boxGeometry args={PRONG_HOOK.hookArgs} />
        <meshStandardMaterial wireframe color="red" />
      </mesh>
      <ClawLeg />
    </group>
  );
}
