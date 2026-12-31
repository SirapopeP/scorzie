'use client';

import { Canvas } from '@react-three/fiber';
import { OrbitControls, useFBX, useGLTF } from '@react-three/drei';
import { Suspense, useEffect, useMemo } from 'react';
import { Box3, Vector3 } from 'three';
import { colliderFromBounds, type DollCollider } from '@/lib/claw/collider';
import type { DollDefinition } from '@/lib/claw/dolls';
import { applyDollMaterial } from '../toys/applyDollMaterial';
import { measureAndNormalize } from '../toys/normalizeModel';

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

function FittedModel({
  source,
  builtinTeddy,
  onCollider,
}: {
  source: { clone: () => import('three').Object3D };
  builtinTeddy: boolean;
  onCollider?: (collider: DollCollider) => void;
}) {
  const cloned = useMemo(() => {
    const copy = source.clone();
    applyDollMaterial(copy, PREVIEW_DOLL);
    return copy;
  }, [source]);

  const fitted = useMemo(() => measureAndNormalize(cloned, builtinTeddy), [cloned, builtinTeddy]);

  useEffect(() => {
    if (!onCollider) return;
    const box = new Box3().setFromObject(cloned);
    onCollider(colliderFromBounds(box.getSize(new Vector3())));
  }, [cloned, onCollider]);

  return <primitive object={cloned} scale={fitted.scale} position={fitted.offset} />;
}

function FbxPreview({ url, onCollider }: { url: string; onCollider?: (collider: DollCollider) => void }) {
  const model = useFBX(url);
  return <FittedModel source={model} builtinTeddy={false} onCollider={onCollider} />;
}

function GltfPreview({ url, onCollider }: { url: string; onCollider?: (collider: DollCollider) => void }) {
  const gltf = useGLTF(url);
  return <FittedModel source={gltf.scene} builtinTeddy={false} onCollider={onCollider} />;
}

export default function LocalModelPreview({
  url,
  ext,
  onCollider,
}: {
  url: string;
  ext: 'glb' | 'fbx';
  onCollider?: (collider: DollCollider) => void;
}) {
  return (
    <Canvas
      className="minigame-preview-canvas"
      camera={{ position: [0, 0.4, 2.2], fov: 40 }}
      dpr={[1, 1.5]}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
    >
      <color attach="background" args={['#15202b']} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[2, 3, 2]} intensity={1.2} />
      <Suspense fallback={null}>
        <group rotation={ext === 'fbx' ? [-Math.PI / 2, 0, 0] : [0, 0, 0]}>
          {ext === 'glb' ? <GltfPreview url={url} onCollider={onCollider} /> : <FbxPreview url={url} onCollider={onCollider} />}
        </group>
      </Suspense>
      <OrbitControls enablePan={false} autoRotate autoRotateSpeed={1.2} />
    </Canvas>
  );
}
