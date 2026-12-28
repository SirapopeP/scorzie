'use client';

import { usePlane } from '@react-three/cannon';
import Claw from '../claw/Claw';
import Machine from '../machine/Machine';
import Toys from '../toys/Toys';

export default function GameScene() {
  usePlane(() => ({
    rotation: [-Math.PI / 2, 0, 0],
    position: [0, 0, 0],
    type: 'Static',
    material: { friction: 0.5, restitution: 0.5 },
  }));

  return (
    <>
      <Machine />
      <Toys />
      <Claw />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[50, 50]} />
        <meshStandardMaterial color="#1b2430" roughness={0.8} />
      </mesh>
    </>
  );
}
