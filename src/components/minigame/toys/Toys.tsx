'use client';

import { useClawStore } from '../game/store';
import ToyTeddy from './ToyTeddy';

export default function Toys() {
  const toys = useClawStore((state) => state.toys);

  return toys.map((toy) => (
    <ToyTeddy
      key={`${toy.id}-${toy.dollId}`}
      id={toy.id}
      position={toy.position}
      rotation={toy.rotation}
      doll={toy.doll}
    />
  ));
}
