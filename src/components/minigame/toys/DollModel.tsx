'use client';

import { useFBX, useGLTF } from '@react-three/drei';
import { useMemo } from 'react';
import type { DollDefinition } from '@/lib/claw/dolls';
import type { ClawCollectionModel } from '@/lib/claw/types';
import { applyDollMaterial } from './applyDollMaterial';
import { measureAndNormalize } from './normalizeModel';

function PreparedModel({
  source,
  doll,
  collection,
  silhouette,
}: {
  source: { clone: () => import('three').Object3D };
  doll: DollDefinition;
  collection: ClawCollectionModel;
  silhouette?: boolean;
}) {
  const cloned = useMemo(() => {
    const copy = source.clone();
    applyDollMaterial(copy, doll, silhouette);
    return copy;
  }, [source, doll, silhouette]);

  const fitted = useMemo(
    () => measureAndNormalize(cloned, collection.builtin, collection.collider),
    [cloned, collection.builtin, collection.collider],
  );

  return <primitive object={cloned} scale={fitted.scale} position={fitted.offset} />;
}

function FbxDollModel(props: {
  url: string;
  doll: DollDefinition;
  collection: ClawCollectionModel;
  silhouette?: boolean;
}) {
  const model = useFBX(props.url);
  return <PreparedModel source={model} doll={props.doll} collection={props.collection} silhouette={props.silhouette} />;
}

function GltfDollModel(props: {
  url: string;
  doll: DollDefinition;
  collection: ClawCollectionModel;
  silhouette?: boolean;
}) {
  const gltf = useGLTF(props.url);
  return <PreparedModel source={gltf.scene} doll={props.doll} collection={props.collection} silhouette={props.silhouette} />;
}

export default function DollModel({
  collection,
  doll,
  silhouette = false,
}: {
  collection: ClawCollectionModel;
  doll: DollDefinition;
  silhouette?: boolean;
}) {
  if (collection.modelExt === 'glb') {
    return <GltfDollModel url={collection.modelUrl} doll={doll} collection={collection} silhouette={silhouette} />;
  }
  return <FbxDollModel url={collection.modelUrl} doll={doll} collection={collection} silhouette={silhouette} />;
}
