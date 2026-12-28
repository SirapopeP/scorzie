'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import type { PerspectiveCamera as PerspectiveCameraImpl } from 'three';
import { getClawCameraFraming } from './cameraFraming';

export default function ClawCameraRig() {
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const framing = useMemo(() => getClawCameraFraming(width, height), [width, height]);
  const cameraRef = useRef<PerspectiveCameraImpl>(null);

  useLayoutEffect(() => {
    const camera = cameraRef.current;
    if (!camera) return;
    camera.lookAt(framing.target[0], framing.target[1], framing.target[2]);
    camera.updateProjectionMatrix();
  }, [framing]);

  return (
    <>
      <PerspectiveCamera
        ref={cameraRef}
        makeDefault
        fov={framing.fov}
        position={framing.position}
        near={0.1}
        far={80}
      />
      <OrbitControls
        makeDefault
        target={framing.target}
        maxPolarAngle={Math.PI / 2 - 0.1}
        minDistance={framing.minDistance}
        maxDistance={framing.maxDistance}
      />
    </>
  );
}
