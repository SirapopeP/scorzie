'use client';

import { useFBX, useGLTF } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import type { DollDefinition } from '@/lib/claw/dolls';
import { orientationEuler } from '@/lib/claw/fit';
import type { DollCollider } from '@/lib/claw/collider';
import type { ClawCollectionModel } from '@/lib/claw/types';
import { applyDollMaterial } from './applyDollMaterial';
import { measureAndNormalize } from './normalizeModel';

function PreparedModel({
  source,
  doll,
  collection,
  silhouette,
  onCollider,
}: {
  source: { clone: () => import('three').Object3D };
  doll: DollDefinition;
  collection: ClawCollectionModel;
  silhouette?: boolean;
  onCollider?: (collider: DollCollider) => void;
}) {
  const cloned = useMemo(() => {
    const copy = source.clone();
    applyDollMaterial(copy, doll, silhouette);
    return copy;
  }, [source, doll, silhouette]);

  const fitted = useMemo(
    () => measureAndNormalize(cloned, collection.builtin, collection.collider, collection.fit),
    [cloned, collection.builtin, collection.collider, collection.fit],
  );

  const rotation = collection.builtin ? ([0, 0, 0] as [number, number, number]) : orientationEuler(collection.fit);

  useEffect(() => {
    onCollider?.(fitted.collider);
  }, [fitted.collider, onCollider]);

  return (
    <group rotation={rotation}>
      <primitive object={cloned} scale={fitted.scale} position={fitted.offset} />
    </group>
  );
}

function FbxDollModel(props: {
  url: string;
  doll: DollDefinition;
  collection: ClawCollectionModel;
  silhouette?: boolean;
  onCollider?: (collider: DollCollider) => void;
}) {
  const model = useFBX(props.url);
  return (
    <PreparedModel
      source={model}
      doll={props.doll}
      collection={props.collection}
      silhouette={props.silhouette}
      onCollider={props.onCollider}
    />
  );
}

function GltfDollModel(props: {
  url: string;
  doll: DollDefinition;
  collection: ClawCollectionModel;
  silhouette?: boolean;
  onCollider?: (collider: DollCollider) => void;
}) {
  const gltf = useGLTF(props.url);
  return (
    <PreparedModel
      source={gltf.scene}
      doll={props.doll}
      collection={props.collection}
      silhouette={props.silhouette}
      onCollider={props.onCollider}
    />
  );
}

export default function DollModel({
  collection,
  doll,
  silhouette = false,
  onCollider,
}: {
  collection: ClawCollectionModel;
  doll: DollDefinition;
  silhouette?: boolean;
  onCollider?: (collider: DollCollider) => void;
}) {
  if (collection.modelExt === 'glb') {
    return (
      <GltfDollModel
        url={collection.modelUrl}
        doll={doll}
        collection={collection}
        silhouette={silhouette}
        onCollider={onCollider}
      />
    );
  }
  return (
    <FbxDollModel
      url={collection.modelUrl}
      doll={doll}
      collection={collection}
      silhouette={silhouette}
      onCollider={onCollider}
    />
  );
}
