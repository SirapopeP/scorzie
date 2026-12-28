'use client';

import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Physics } from '@react-three/cannon';
import GameScene from './scene/GameScene';

export default function ClawCanvas() {
  return (
    <Canvas shadows camera={{ position: [0, 8, 12], fov: 45 }} dpr={[1, 1.75]}>
      <color attach="background" args={['#15202b']} />
      <hemisphereLight args={['#f4f7fb', '#3a2a28', 0.7]} />
      <ambientLight intensity={0.45} />
      <directionalLight
        position={[5, 10, 5]}
        castShadow
        intensity={1.45}
        shadow-mapSize={1024}
      />
      <pointLight position={[-5, 5, -5]} intensity={0.85} color="#ffd6e8" />
      <pointLight position={[5, 5, 5]} intensity={0.85} color="#c9f3ff" />
      <Physics gravity={[0, -9.81, 0]}>
        <GameScene />
      </Physics>
      <OrbitControls
        target={[0, 4, 0]}
        maxPolarAngle={Math.PI / 2 - 0.1}
        minDistance={5}
        maxDistance={20}
      />
    </Canvas>
  );
}
