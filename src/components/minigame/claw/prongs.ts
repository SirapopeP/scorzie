import { COLLISION_GROUP } from '../game/config';

const HOOK_ANGLE = -Math.PI / 4;

export const PRONG_BODY = {
  mass: 0.5,
  shapes: [
    { type: 'Box' as const, position: [0, -0.1, 0] as [number, number, number], args: [0.15, 1.2, 0.15] as [number, number, number] },
    {
      type: 'Box' as const,
      position: [0, -0.65, -0.15] as [number, number, number],
      rotation: [HOOK_ANGLE, 0, 0] as [number, number, number],
      args: [0.15, 0.5, 0.15] as [number, number, number],
    },
  ],
  material: { friction: 5, restitution: 0.1 },
  collisionFilterGroup: COLLISION_GROUP.PRONG,
  collisionFilterMask: COLLISION_GROUP.TOY | COLLISION_GROUP.PRONG,
  linearDamping: 0.5,
  angularDamping: 0.5,
};

export const PRONG_MUSCLE = {
  localAnchorB: [0, -0.6, 0] as [number, number, number],
  restLength: 1.2,
  stiffness: 20,
  damping: 5,
};

export const PRONG_HOOK = {
  angle: HOOK_ANGLE,
  shaftPosition: [0, -0.1, 0] as [number, number, number],
  shaftArgs: [0.15, 1.2, 0.15] as [number, number, number],
  hookPosition: [0, -0.65, -0.15] as [number, number, number],
  hookArgs: [0.15, 0.5, 0.15] as [number, number, number],
};

export const PRONGS = [
  {
    id: 'south',
    position: [0, 7.8, 0.3] as [number, number, number],
    rotation: [0, 0, 0] as [number, number, number],
    pivotA: [0, -0.2, 0.3] as [number, number, number],
    axisA: [1, 0, 0] as [number, number, number],
    localAnchorA: [0, -0.2, -0.3] as [number, number, number],
  },
  {
    id: 'northwest',
    position: [0.26, 7.8, -0.15] as [number, number, number],
    rotation: [0, 2.094, 0] as [number, number, number],
    pivotA: [0.26, -0.2, -0.15] as [number, number, number],
    axisA: [-0.5, 0, -0.866] as [number, number, number],
    localAnchorA: [-0.26, -0.2, 0.15] as [number, number, number],
  },
  {
    id: 'northeast',
    position: [-0.26, 7.8, -0.15] as [number, number, number],
    rotation: [0, 4.188, 0] as [number, number, number],
    pivotA: [-0.26, -0.2, -0.15] as [number, number, number],
    axisA: [-0.5, 0, 0.866] as [number, number, number],
    localAnchorA: [0.26, -0.2, 0.15] as [number, number, number],
  },
];
