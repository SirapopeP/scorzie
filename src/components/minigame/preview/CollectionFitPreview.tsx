'use client';

import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import { TEDDY_MODEL_URL } from '@/lib/claw/constants';
import type { DollDefinition } from '@/lib/claw/dolls';
import type { DollFit } from '@/lib/claw/fit';
import type { ClawCollectionModel } from '@/lib/claw/types';
import DollModel from '../toys/DollModel';

const TEDDY_PREVIEW: ClawCollectionModel = {
  id: 'teddy-bear',
  nameEn: 'Teddy Bear',
  nameTh: 'หมีเท็ดดี้',
  modelUrl: TEDDY_MODEL_URL,
  modelExt: 'fbx',
  builtin: true,
  collider: {
    shape: 'box',
    args: [0.8, 0.8, 0.8],
    visualScale: 0.035,
    visualOffset: [0, -0.4, 0],
    builtinTeddy: true,
  },
  fit: { sizeScale: 1, rotX: 0, rotY: 0, rotZ: 0 },
};

const TEDDY_DOLL: DollDefinition = {
  id: 'preview-teddy',
  nameEn: 'Teddy',
  nameTh: 'หมี',
  rarity: 'COMMON',
  spawnWeight: 1,
  color: '#ffb3c6',
  metalness: 0.05,
  roughness: 0.72,
};

export default function CollectionFitPreview({
  collection,
  doll,
  fit,
}: {
  collection: ClawCollectionModel;
  doll: DollDefinition;
  fit: DollFit;
}) {
  const fittedCollection = { ...collection, fit };
  return (
    <Canvas
      className="minigame-preview-canvas"
      camera={{ position: [0, 0.55, 6.2], fov: 38 }}
      dpr={[1, 1.5]}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
    >
      <color attach="background" args={['#15202b']} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[2, 3, 2]} intensity={1.2} />
      <Suspense fallback={null}>
        <group position={[-1.05, 0, 0]}>
          <DollModel collection={TEDDY_PREVIEW} doll={TEDDY_DOLL} />
        </group>
        <group position={[1.05, 0, 0]}>
          <DollModel collection={fittedCollection} doll={doll} />
        </group>
      </Suspense>
    </Canvas>
  );
}
