'use client';

import { useLoader } from '@react-three/fiber';
import { useMemo } from 'react';
import { ThreeMFLoader } from 'three/examples/jsm/loaders/3MFLoader.js';
import { CLAW_LEG_MODEL_URL } from '../game/config';

useLoader.preload(ThreeMFLoader, CLAW_LEG_MODEL_URL);

export default function ClawLeg() {
  const model = useLoader(ThreeMFLoader, CLAW_LEG_MODEL_URL);
  const cloned = useMemo(() => model.clone(), [model]);

  return (
    <primitive
      object={cloned}
      scale={[0.1, 0.1, 0.1]}
      position={[0, 0.5, 0]}
      rotation={[Math.PI, Math.PI / 2, 0]}
    />
  );
}
