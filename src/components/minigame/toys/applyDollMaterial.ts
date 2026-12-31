import type { Mesh, MeshStandardMaterial, Object3D } from 'three';
import type { DollDefinition } from '@/lib/claw/dolls';

export function applyDollMaterial(root: Object3D, doll: DollDefinition, silhouette = false) {
  root.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const material = (source as MeshStandardMaterial).clone();
    if (silhouette) {
      material.color.set('#111827');
      material.metalness = 0.1;
      material.roughness = 0.9;
      material.emissive.set('#000000');
      material.emissiveIntensity = 0;
    } else {
      material.color.set(doll.color);
      material.metalness = doll.metalness;
      material.roughness = doll.roughness;
      if (doll.emissive) {
        material.emissive.set(doll.emissive);
        material.emissiveIntensity = doll.emissiveIntensity ?? 0.2;
      } else {
        material.emissive.set('#000000');
        material.emissiveIntensity = 0;
      }
    }
    material.map = null;
    material.needsUpdate = true;
    mesh.material = material;
  });
}
