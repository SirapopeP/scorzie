'use client';

import { useBox } from '@react-three/cannon';
import { playfieldColorFromBody } from '@/lib/claw/theme';
import { CABINET, COLLISION_GROUP } from '../game/config';
import { useClawStore } from '../game/store';
import { cabinetFloorColliders, type FloorCollider } from './floorColliders';
import PrizeChute from './PrizeChute';

const WHITE = '#ffffff';

const PILLARS: Array<[number, number]> = [
  [-CABINET.pillarOffset, CABINET.pillarOffset],
  [CABINET.pillarOffset, CABINET.pillarOffset],
  [-CABINET.pillarOffset, -CABINET.pillarOffset],
  [CABINET.pillarOffset, -CABINET.pillarOffset],
];

function Wall({
  position,
  args,
}: {
  position: [number, number, number];
  args: [number, number, number];
}) {
  useBox(() => ({
    type: 'Static',
    position,
    args,
    collisionFilterGroup: COLLISION_GROUP.WALL,
  }));
  return null;
}

function FloorCollider({ collider }: { collider: FloorCollider }) {
  useBox(() => ({
    type: 'Static',
    position: collider.position,
    args: collider.args,
    material: { friction: 0.5, restitution: 0.1 },
  }));
  return null;
}

export default function Machine() {
  const bodyColor = useClawStore((state) => state.cabinetTheme.bodyColor);
  const accentColor = useClawStore((state) => state.cabinetTheme.accentColor);
  const playfieldColor = playfieldColorFromBody(bodyColor);
  const baseArgs: [number, number, number] = [CABINET.width, CABINET.baseHeight, CABINET.depth];
  const floorColliders = cabinetFloorColliders();

  const walls: Array<{ id: string; position: [number, number, number]; args: [number, number, number] }> = [
    { id: 'west', position: [-CABINET.wallCenter, CABINET.wallCenterY, 0], args: [CABINET.wallThickness, CABINET.wallHeight, CABINET.depth] },
    { id: 'east', position: [CABINET.wallCenter, CABINET.wallCenterY, 0], args: [CABINET.wallThickness, CABINET.wallHeight, CABINET.depth] },
    { id: 'north', position: [0, CABINET.wallCenterY, -CABINET.wallCenter], args: [CABINET.width, CABINET.wallHeight, CABINET.wallThickness] },
    { id: 'south', position: [0, CABINET.wallCenterY, CABINET.wallCenter], args: [CABINET.width, CABINET.wallHeight, CABINET.wallThickness] },
  ];

  return (
    <group>
      {walls.map((wall) => (
        <Wall key={wall.id} position={wall.position} args={wall.args} />
      ))}

      {floorColliders.map((collider) => (
        <FloorCollider key={collider.id} collider={collider} />
      ))}

      <mesh position={[0, CABINET.baseCenterY, 0]} castShadow receiveShadow>
        <boxGeometry args={baseArgs} />
        <meshStandardMaterial color={bodyColor} roughness={0.7} />
      </mesh>

      <mesh position={[0, CABINET.playfieldY, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[CABINET.playfieldSize, CABINET.playfieldSize]} />
        <meshStandardMaterial color={playfieldColor} roughness={1} />
      </mesh>

      <PrizeChute />

      {PILLARS.map((position) => (
        <mesh key={`${position[0]}-${position[1]}`} position={[position[0], CABINET.wallCenterY, position[1]]} castShadow>
          <boxGeometry args={[CABINET.pillarSize, CABINET.wallHeight, CABINET.pillarSize]} />
          <meshStandardMaterial color={WHITE} roughness={0.3} metalness={0.1} />
        </mesh>
      ))}

      <mesh position={[0, CABINET.wallCenterY, 0]}>
        <boxGeometry args={[CABINET.playfieldSize, CABINET.wallHeight, CABINET.playfieldSize]} />
        <meshPhysicalMaterial
          color={WHITE}
          transparent
          opacity={0.15}
          roughness={0}
          transmission={0.9}
          thickness={0.2}
          clearcoat={1}
        />
      </mesh>

      <group position={[0, 3, 3.7]} rotation={[-0.2, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4, 1.5, 1]} />
          <meshStandardMaterial color={bodyColor} roughness={0.6} />
        </mesh>
        <mesh position={[-1, 0.76, 0]}>
          <cylinderGeometry args={[0.3, 0.4, 0.2]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
        <mesh position={[-1, 1, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.5]} />
          <meshStandardMaterial color="#666" metalness={0.8} />
        </mesh>
        <mesh position={[-1, 1.3, 0]}>
          <sphereGeometry args={[0.15]} />
          <meshStandardMaterial color="#ff0a54" />
        </mesh>
        <mesh position={[1, 0.76, 0]}>
          <cylinderGeometry args={[0.4, 0.4, 0.1]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
        <mesh position={[1, 0.8, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.1]} />
          <meshStandardMaterial color="#ff0a54" />
        </mesh>
        <mesh position={[1, 0.8, 0.2]}>
          <cylinderGeometry args={[0.05, 0.05, 0.05]} />
          <meshBasicMaterial color="#fff" />
        </mesh>
      </group>

      <mesh position={[0, 9, 0]} castShadow>
        <boxGeometry args={[7.4, 1.2, 7.4]} />
        <meshStandardMaterial color={bodyColor} roughness={0.5} />
      </mesh>
      <mesh position={[0, 9, 3.72]}>
        <boxGeometry args={[5, 0.8, 0.1]} />
        <meshStandardMaterial color={WHITE} emissive={WHITE} emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0, 9, 3.78]}>
        <planeGeometry args={[4.8, 0.6]} />
        <meshBasicMaterial color={accentColor} />
      </mesh>
      <mesh position={[0, 9.6, 0]} castShadow>
        <cylinderGeometry args={[3, 3.5, 0.5, 32]} />
        <meshStandardMaterial color={WHITE} roughness={0.3} />
      </mesh>
    </group>
  );
}
