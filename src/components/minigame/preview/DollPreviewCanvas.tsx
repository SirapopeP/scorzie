'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Suspense, useRef } from 'react';
import type { Group } from 'three';
import type { DollDefinition } from '@/lib/claw/dolls';
import type { ClawCollectionModel } from '@/lib/claw/types';
import DollModel from '../toys/DollModel';

function RotatingDoll({
  collection,
  doll,
  silhouette,
  autoRotate,
}: {
  collection: ClawCollectionModel;
  doll: DollDefinition;
  silhouette: boolean;
  autoRotate: boolean;
}) {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!autoRotate || !group.current) return;
    group.current.rotation.y += delta * 0.6;
  });

  return (
    <group ref={group} rotation={collection.builtin || collection.modelExt === 'fbx' ? [-Math.PI / 2, 0, 0] : [0, 0, 0]}>
      <DollModel collection={collection} doll={doll} silhouette={silhouette} />
    </group>
  );
}

export default function DollPreviewCanvas({
  collection,
  doll,
  silhouette = false,
  interactive = false,
  autoRotate = true,
}: {
  collection: ClawCollectionModel;
  doll: DollDefinition;
  silhouette?: boolean;
  interactive?: boolean;
  autoRotate?: boolean;
}) {
  return (
    <Canvas
      className="minigame-preview-canvas"
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.35, 2.1], fov: 40 }}
      frameloop="always"
      gl={{ preserveDrawingBuffer: true, antialias: true }}
    >
      <color attach="background" args={[silhouette ? '#1f2937' : '#15202b']} />
      <ambientLight intensity={silhouette ? 0.2 : 0.7} />
      <directionalLight position={[2, 3, 2]} intensity={silhouette ? 0.15 : 1.2} />
      <Suspense fallback={null}>
        <RotatingDoll
          collection={collection}
          doll={doll}
          silhouette={silhouette}
          autoRotate={autoRotate && !interactive}
        />
      </Suspense>
      {interactive ? <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={1.4} /> : null}
    </Canvas>
  );
}
