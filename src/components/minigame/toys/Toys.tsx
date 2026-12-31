'use client';

import { useClawStore } from '../game/store';
import ToyDoll from './ToyDoll';

export default function Toys() {
  const toys = useClawStore((state) => state.toys);
  const collection = useClawStore((state) => state.collection);

  if (!collection) return null;

  return toys.map((toy) => (
    <ToyDoll
      key={`${toy.id}-${toy.dollId}`}
      id={toy.id}
      position={toy.position}
      rotation={toy.rotation}
      doll={toy.doll}
      collection={collection}
    />
  ));
}
