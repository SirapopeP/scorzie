'use client';

import { Canvas } from '@react-three/fiber';
import { useFBX, useGLTF } from '@react-three/drei';
import { Suspense, useEffect, useMemo } from 'react';
import type { DollCollider } from '@/lib/claw/collider';
import type { DollDefinition } from '@/lib/claw/dolls';
import { orientationEuler, type DollFit } from '@/lib/claw/fit';
import { TEDDY_MODEL_URL } from '@/lib/claw/constants';
import type { ClawCollectionModel } from '@/lib/claw/types';
import { applyDollMaterial } from '../toys/applyDollMaterial';
import { measureAndNormalize } from '../toys/normalizeModel';
import DollModel from '../toys/DollModel';

const PREVIEW_DOLL: DollDefinition = {
  id: 'preview',
  nameEn: 'Preview',
  nameTh: 'ตัวอย่าง',
  rarity: 'COMMON',
  spawnWeight: 1,
  color: '#ffb3c6',
  metalness: 0.05,
  roughness: 0.72,
};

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

function FittedModel({
  source,
  fit,
  onCollider,
}: {
  source: { clone: () => import('three').Object3D };
  fit: DollFit;
  onCollider?: (collider: DollCollider) => void;
}) {
  const cloned = useMemo(() => {
    const copy = source.clone();
    applyDollMaterial(copy, PREVIEW_DOLL);
    return copy;
  }, [source]);

  const fitted = useMemo(() => measureAndNormalize(cloned, false, undefined, fit), [cloned, fit]);
  const rotation = orientationEuler(fit);

  useEffect(() => {
    onCollider?.(fitted.collider);
  }, [fitted.collider, onCollider]);

  return (
    <group rotation={rotation}>
      <primitive object={cloned} scale={fitted.scale} position={fitted.offset} />
    </group>
  );
}

function FbxPreview({ url, fit, onCollider }: { url: string; fit: DollFit; onCollider?: (collider: DollCollider) => void }) {
  const model = useFBX(url);
  return <FittedModel source={model} fit={fit} onCollider={onCollider} />;
}

function GltfPreview({ url, fit, onCollider }: { url: string; fit: DollFit; onCollider?: (collider: DollCollider) => void }) {
  const gltf = useGLTF(url);
  return <FittedModel source={gltf.scene} fit={fit} onCollider={onCollider} />;
}

export default function LocalModelPreview({
  url,
  ext,
  fit,
  onCollider,
  compareTeddy = true,
}: {
  url: string;
  ext: 'glb' | 'fbx';
  fit: DollFit;
  onCollider?: (collider: DollCollider) => void;
  compareTeddy?: boolean;
}) {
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
        {compareTeddy ? (
          <group position={[-1.05, 0, 0]}>
            <DollModel collection={TEDDY_PREVIEW} doll={PREVIEW_DOLL} />
          </group>
        ) : null}
        <group position={compareTeddy ? [1.05, 0, 0] : [0, 0, 0]}>
          {ext === 'glb' ? (
            <GltfPreview url={url} fit={fit} onCollider={onCollider} />
          ) : (
            <FbxPreview url={url} fit={fit} onCollider={onCollider} />
          )}
        </group>
      </Suspense>
    </Canvas>
  );
}
